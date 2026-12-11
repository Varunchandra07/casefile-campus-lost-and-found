"""Gemini Search grounding and citation parsing for Ask AI."""

import logging
from typing import Protocol, cast

from google import genai
from google.genai import types
from pydantic import AnyHttpUrl, TypeAdapter

from app.agents.prompts import ASK_AI_SYSTEM_PROMPT
from app.schemas.assistant import AssistantSource

logger = logging.getLogger(__name__)
MAX_GROUNDING_SOURCES = 6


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


class AssistantUnavailableError(RuntimeError):
    """Raised when Gemini cannot produce a grounded response."""


class GeminiAskClient:
    """Call Gemini with Google Search grounding and collect source citations."""

    def __init__(self, model: str, search_enabled: bool, client: object | None = None) -> None:
        """Initialize GeminiAskClient state."""
        self.model = model
        self.search_enabled = search_enabled
        self._client = client

    def answer(self, prompt: str) -> tuple[str, list[AssistantSource]]:
        """Return grounded answer text and deduplicated public source links."""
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
    def _source_from_chunk(
        chunk: _GroundingChunk,
        seen: set[str],
        url_adapter: TypeAdapter[AnyHttpUrl],
    ) -> AssistantSource | None:
        """Validate one grounded web citation and remember its unique URL."""
        web = chunk.web
        url = web.uri if web else None
        if not url or not url.startswith(("https://", "http://")) or url in seen:
            return None
        seen.add(url)
        title = (web.title if web else None) or url
        return AssistantSource(title=title[:160], url=url_adapter.validate_python(url))

    @staticmethod
    def _sources(response: _GeminiResponse) -> list[AssistantSource]:
        """Extract only valid HTTPS/HTTP source URLs from grounding metadata."""
        sources: list[AssistantSource] = []
        seen: set[str] = set()
        url_adapter = TypeAdapter(AnyHttpUrl)
        for candidate in response.candidates or []:
            metadata = candidate.grounding_metadata
            for chunk in (metadata.grounding_chunks or []) if metadata else []:
                source = GeminiAskClient._source_from_chunk(chunk, seen, url_adapter)
                if source is not None:
                    sources.append(source)
                if len(sources) == MAX_GROUNDING_SOURCES:
                    return sources
        return sources
