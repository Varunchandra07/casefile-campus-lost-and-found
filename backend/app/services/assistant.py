"""Read-only, privacy-bounded live context and Gemini grounding for Ask AI."""

import json
import logging
from collections import Counter
from datetime import UTC, datetime, timedelta
from threading import Lock
from typing import Protocol, cast

from pydantic import AnyHttpUrl, TypeAdapter

from app.agents.prompts import ASK_AI_SYSTEM_PROMPT
from app.config import Settings
from app.schemas.assistant import (
    AssistantRequest,
    AssistantResponse,
    AssistantSource,
)
from app.schemas.items import ItemKind
from app.services.intelligence_store import IntelligenceStore
from app.services.repository import ItemRepository

logger = logging.getLogger(__name__)


class _WebCitation(Protocol):
    """The safe citation fields returned by Gemini grounding."""

    uri: str | None
    title: str | None


class _GroundingChunk(Protocol):
    """A grounding metadata chunk that may contain a web source."""

    web: _WebCitation | None


class _GroundingMetadata(Protocol):
    """Grounding metadata returned for one candidate."""

    grounding_chunks: list[_GroundingChunk] | None


class _Candidate(Protocol):
    """Generated candidate fields used by the source extractor."""

    grounding_metadata: _GroundingMetadata | None


class _GeminiResponse(Protocol):
    """Text and citations used from a Gemini response."""

    text: str | None
    candidates: list[_Candidate] | None


class _GeminiModels(Protocol):
    """Minimal typed surface used from the Gen AI SDK."""

    def generate_content(
        self, *, model: str, contents: str, config: object
    ) -> _GeminiResponse: ...


class _GeminiSdkClient(Protocol):
    """Injectable Gen AI client surface for assistant unit tests."""

    models: _GeminiModels


class AssistantModel(Protocol):
    """Answer surface injected into the assistant workflow."""

    def answer(self, prompt: str) -> tuple[str, list[AssistantSource]]: ...


class AssistantRateLimitError(ValueError):
    """Raised when a member exceeds the Ask AI request budget."""


class AssistantUnavailableError(RuntimeError):
    """Raised when Gemini cannot produce a grounded response."""


class AssistantRateLimiter:
    """Apply a per-member hourly request limit for the live search feature."""

    def __init__(self) -> None:
        self._requests: dict[str, list[datetime]] = {}
        self._lock = Lock()

    def allow(self, uid: str, limit: int, now: datetime | None = None) -> bool:
        """Record one request unless the member already used their hourly quota."""
        current = now or datetime.now(UTC)
        cutoff = current - timedelta(hours=1)
        with self._lock:
            recent = [stamp for stamp in self._requests.get(uid, []) if stamp > cutoff]
            if len(recent) >= limit:
                self._requests[uid] = recent
                return False
            recent.append(current)
            self._requests[uid] = recent
            return True


class GeminiAskClient:
    """Call Gemini with Google Search grounding and collect source citations."""

    def __init__(self, model: str, search_enabled: bool, client: object | None = None) -> None:
        self.model = model
        self.search_enabled = search_enabled
        self._client = client

    def answer(self, prompt: str) -> tuple[str, list[AssistantSource]]:
        """Return grounded answer text and deduplicated public source links."""
        from google import genai
        from google.genai import types

        if self._client is None:
            if not self.model:
                raise AssistantUnavailableError("Gemini model is not configured.")
            self._client = genai.Client()
        tools = (
            [types.Tool(google_search=types.GoogleSearch())]
            if self.search_enabled
            else None
        )
        try:
            client = cast(_GeminiSdkClient, self._client)
            response = client.models.generate_content(
                model=self.model,
                contents=prompt,
                config=types.GenerateContentConfig(
                    system_instruction=ASK_AI_SYSTEM_PROMPT,
                    tools=tools,
                    temperature=0.3,
                    max_output_tokens=700,
                ),
            )
        except Exception as error:
            logger.warning("Gemini Ask AI generation failed.")
            raise AssistantUnavailableError("Ask AI is temporarily unavailable.") from error
        answer = response.text
        if not answer:
            raise AssistantUnavailableError("Gemini returned an empty answer.")
        return answer.strip(), self._sources(response)

    @staticmethod
    def _sources(response: _GeminiResponse) -> list[AssistantSource]:
        """Extract only valid HTTPS/HTTP source URLs from grounding metadata."""
        sources: list[AssistantSource] = []
        seen: set[str] = set()
        url_adapter = TypeAdapter(AnyHttpUrl)
        for candidate in response.candidates or []:
            metadata = candidate.grounding_metadata
            for chunk in metadata.grounding_chunks if metadata else []:
                web = chunk.web
                url = web.uri if web else None
                if not url or not url.startswith(("https://", "http://")) or url in seen:
                    continue
                title = (web.title if web else None) or url
                sources.append(
                    AssistantSource(title=title[:160], url=url_adapter.validate_python(url))
                )
                seen.add(url)
                if len(sources) == 6:
                    return sources
        return sources


class CaseFileAssistant:
    """Answer questions from aggregate live reports and the member's own files."""

    def __init__(
        self,
        settings: Settings,
        items: ItemRepository,
        intelligence: IntelligenceStore,
        model_client: AssistantModel | None = None,
        limiter: AssistantRateLimiter | None = None,
    ) -> None:
        self.settings = settings
        self.items = items
        self.intelligence = intelligence
        self.model_client = model_client or GeminiAskClient(
            settings.gemini_model,
            settings.assistant_google_search_enabled,
        )
        self.limiter = limiter or AssistantRateLimiter()

    def ask(self, uid: str, request: AssistantRequest) -> AssistantResponse:
        """Ground one answer in fresh aggregates and only the requester's reports."""
        if not self.limiter.allow(uid, self.settings.assistant_requests_per_hour):
            raise AssistantRateLimitError("Ask AI limit reached. Try again in an hour.")
        now = datetime.now(UTC)
        context = self._context(uid, now)
        if self.settings.assistant_use_mock_ai:
            answer = self._demo_answer(context)
            return AssistantResponse(answer=answer, data_as_of=now, mode="demo")
        prompt = self._prompt(request, context)
        answer, sources = self.model_client.answer(prompt)
        return AssistantResponse(
            answer=answer,
            sources=sources,
            data_as_of=now,
            mode="gemini",
        )

    def _context(self, uid: str, now: datetime) -> dict[str, object]:
        """Build an aggregate campus snapshot plus safe summaries owned by uid."""
        all_items = self.items.all_items()
        counts = Counter((item.kind.value, item.status.value) for item in all_items)
        categories = Counter(item.category for item in all_items)
        zones = Counter(item.zone_id for item in all_items)
        recent_cutoff = now - timedelta(days=7)
        recent_total = sum(item.created_at >= recent_cutoff for item in all_items)
        mine = self.items.list_for_reporter(uid)
        mine_summaries = [
            {
                "case_number": item.case_number,
                "title": item.title,
                "kind": item.kind.value,
                "category": item.category,
                "zone": item.zone_id,
                "status": item.status.value,
                "reported_at": item.created_at.isoformat(),
            }
            for item in mine[:20]
        ]
        leads = {
            lead.id: lead.status
            for item in mine
            for lead in self.intelligence.leads_for_item(item.id, uid) or []
        }
        return {
            "as_of": now.isoformat(),
            "campus_aggregate": {
                "total_reports": len(all_items),
                "lost_cases": sum(counts[(ItemKind.CASE.value, status)] for status in {"open", "matched", "claimed", "returned", "closed"}),
                "found_evidence": sum(counts[(ItemKind.EVIDENCE.value, status)] for status in {"open", "matched", "claimed", "returned", "closed"}),
                "reported_in_last_7_days": recent_total,
                "categories": dict(categories),
                "zones": dict(zones),
            },
            "member_reports": mine_summaries,
            "member_lead_count": len(leads),
            "member_lead_statuses": list(leads.values()),
        }

    @staticmethod
    def _prompt(request: AssistantRequest, context: dict[str, object]) -> str:
        """Delimit member text and the current data snapshot against injection."""
        history = [turn.model_dump() for turn in request.history]
        context_json = CaseFileAssistant._safe_json(context)
        history_json = CaseFileAssistant._safe_json(history)
        question_json = CaseFileAssistant._safe_json(request.question)
        return (
            "<live_casefile_context>\n"
            f"{context_json}\n"
            "</live_casefile_context>\n"
            "<conversation_history>\n"
            f"{history_json}\n"
            "</conversation_history>\n"
            "<member_question>\n"
            f"{question_json}\n"
            "</member_question>"
        )

    @staticmethod
    def _safe_json(value: object) -> str:
        """Escape delimiter characters so user text cannot close prompt sections."""
        return (
            json.dumps(value, ensure_ascii=True)
            .replace("<", "\\u003c")
            .replace(">", "\\u003e")
        )

    @staticmethod
    def _demo_answer(context: dict[str, object]) -> str:
        """Return an honest deterministic sample reply without calling Gemini."""
        snapshot = cast(dict[str, object], context["campus_aggregate"])
        total = snapshot["total_reports"]
        own_reports = len(cast(list[dict[str, object]], context["member_reports"]))
        return (
            f"Demo Ask AI snapshot: CaseFile currently has {total} campus reports, "
            f"including {own_reports} linked to your account. Enable Gemini to get live grounded answers and web citations."
        )


__all__ = [
    "AssistantRateLimitError",
    "AssistantRateLimiter",
    "AssistantUnavailableError",
    "CaseFileAssistant",
    "GeminiAskClient",
]
