"""Read-only, privacy-bounded live context and Gemini grounding for Ask AI."""

import json
from collections import Counter
from collections.abc import Sequence
from datetime import UTC, datetime, timedelta
from threading import Lock
from typing import Protocol, cast


from app.config import Settings
from app.schemas.assistant import (
    AssistantRequest,
    AssistantResponse,
    AssistantSource,
)
from app.schemas.items import ItemKind, ItemResponse
from app.services.intelligence_store import IntelligenceStore
from app.services.repository import ItemRepository
from app.services.assistant_client import AssistantUnavailableError, GeminiAskClient


class AssistantModel(Protocol):
    """Answer surface injected into the assistant workflow."""

    def answer(self, prompt: str) -> tuple[str, list[AssistantSource]]: ...


class AssistantRateLimitError(ValueError):
    """Raised when a member exceeds the Ask AI request budget."""


class AssistantRateLimiter:
    """Apply a per-member hourly request limit for the live search feature."""

    def __init__(self) -> None:
        """Initialize AssistantRateLimiter state."""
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
        """Initialize CaseFileAssistant state."""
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
        mine = self.items.list_for_reporter(uid)
        lead_statuses = self._member_lead_statuses(mine, uid)
        return {
            "as_of": now.isoformat(),
            "campus_aggregate": self._campus_aggregate(all_items, now),
            "member_reports": self._member_summaries(mine),
            "member_lead_count": len(lead_statuses),
            "member_lead_statuses": list(lead_statuses.values()),
        }

    @staticmethod
    def _campus_aggregate(all_items: Sequence[ItemResponse], now: datetime) -> dict[str, object]:
        """Summarize campus report totals without including private fields."""
        counts = Counter((item.kind.value, item.status.value) for item in all_items)
        categories = Counter(item.category for item in all_items)
        zones = Counter(item.zone_id for item in all_items)
        recent_cutoff = now - timedelta(days=7)
        recent_total = sum(item.created_at >= recent_cutoff for item in all_items)

        return {
            "total_reports": len(all_items),
            "lost_cases": sum(counts[(ItemKind.CASE.value, status)] for status in ("open", "matched", "claimed", "returned", "closed")),
            "found_evidence": sum(counts[(ItemKind.EVIDENCE.value, status)] for status in ("open", "matched", "claimed", "returned", "closed")),
            "reported_in_last_7_days": recent_total,
            "categories": dict(categories),
            "zones": dict(zones),
        }

    @staticmethod
    def _member_summaries(mine: Sequence[ItemResponse]) -> list[dict[str, object]]:
        """Return safe public fields for the member's latest reports."""
        return [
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

    def _member_lead_statuses(self, mine: Sequence[ItemResponse], uid: str) -> dict[str, str]:
        """Collect the current member's visible Lead states once per report."""
        return {
            lead.id: lead.status
            for item in mine
            for lead in self.intelligence.leads_for_item(item.id, uid) or []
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
