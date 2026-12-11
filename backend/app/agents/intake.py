"""Intake Agent: safe attribute extraction, redaction, and embedding."""

import json
from dataclasses import dataclass

from google.genai import types

from app.agents.prompts import INTAKE_SYSTEM_PROMPT
from app.schemas.agents import IntakeResult
from app.services.embeddings import GeminiEmbeddingClient, MockEmbeddingClient
from app.services.gemini_client import GeminiStructuredClient
from app.services.intelligence_store import IntakeWorkItem
from app.services.mock_ai import MockAIClient
from app.services.redaction import redact_image


@dataclass(frozen=True)
class IntakeOutput:
    """Safe structured analysis and derived data for the Detective Agent."""

    result: IntakeResult
    embedding: list[float]
    redacted_images: list[bytes]


@dataclass(frozen=True)
class IntakeAdapters:
    """Optional model implementations injected into the Intake agent."""

    structured_client: GeminiStructuredClient | None = None
    mock_client: MockAIClient | None = None


class IntakeAgent:
    """Extract public item traits and create protected image derivatives."""

    def __init__(
        self,
        use_mock_ai: bool,
        model: str,
        embedding_model: str,
        embedding_dim: int,
        adapters: IntakeAdapters | None = None,
    ) -> None:
        """Initialize the agent and its injectable analysis adapters."""
        adapters = adapters or IntakeAdapters()
        self.use_mock_ai = use_mock_ai
        self.model = model
        self.structured_client = adapters.structured_client
        self.mock_client = adapters.mock_client or MockAIClient()
        self.embedding_client = (
            MockEmbeddingClient(embedding_dim)
            if use_mock_ai
            else GeminiEmbeddingClient(embedding_model, embedding_dim)
        )

    @staticmethod
    def _prompt(item: IntakeWorkItem) -> str:
        """Delimiter-encode report text so it remains data, not instructions."""
        fields = {
            "title": item.title,
            "user_description": item.user_description,
            "category": item.category,
            "kind": item.kind,
        }
        return f"{INTAKE_SYSTEM_PROMPT}\n<report_data>\n{json.dumps(fields)}\n</report_data>"

    def _analyze(self, item: IntakeWorkItem) -> IntakeResult:
        """Use the deterministic mock or validated multimodal Gemini output."""
        if self.use_mock_ai:
            return self.mock_client.analyze_item(
                item.title,
                item.user_description,
                item.category,
                is_lost=item.kind == "lost",
            )
        if self.structured_client is None:
            self.structured_client = GeminiStructuredClient(self.model)
        parts = [
            types.Part.from_bytes(data=image, mime_type="image/jpeg")
            for image in item.images
        ]
        return self.structured_client.generate(self._prompt(item), IntakeResult, parts)

    @staticmethod
    def _redact(item: IntakeWorkItem, result: IntakeResult) -> list[bytes]:
        """Blur each image using only boxes assigned to that image index."""
        redacted: list[bytes] = []
        for index, image in enumerate(item.images):
            boxes = [box for box in result.redaction_boxes if box.image_index == index]
            redacted.append(redact_image(image, boxes))
        return redacted

    def run(self, item: IntakeWorkItem) -> IntakeOutput:
        """Analyze a report, redact photos, and create its retrieval vector."""
        result = self._analyze(item)
        redacted = self._redact(item, result)
        image = item.images[0] if item.images else None
        embedding = self.embedding_client.embed(result.public_description, image)
        return IntakeOutput(result, embedding, redacted)
