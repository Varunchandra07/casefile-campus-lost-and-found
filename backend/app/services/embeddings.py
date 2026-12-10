"""Multimodal Gemini embeddings and deterministic mock vectors."""

import hashlib
import logging
import re
from math import sqrt
from typing import Sequence

logger = logging.getLogger(__name__)


def _unit_vector(values: Sequence[float], dimension: int) -> list[float]:
    """Validate dimension and normalize model output for cosine comparison."""
    if len(values) != dimension:
        raise ValueError("Embedding output has an unexpected dimension.")
    magnitude = sqrt(sum(value * value for value in values))
    if magnitude == 0:
        raise ValueError("Embedding output cannot be a zero vector.")
    return [value / magnitude for value in values]


class MockEmbeddingClient:
    """Create stable feature-hash vectors without calling a cloud service."""

    def __init__(self, dimension: int = 768) -> None:
        self.dimension = dimension

    def embed(self, text: str, image_bytes: bytes | None = None) -> list[float]:
        """Hash words and short phrases into a normalized vector."""
        vector = [0.0] * self.dimension
        tokens = re.findall(r"[a-z0-9]+", text.casefold())
        tokens.extend(f"{left}_{right}" for left, right in zip(tokens, tokens[1:]))
        if image_bytes:
            digest = hashlib.sha256(image_bytes).hexdigest()
            tokens.extend(digest[index : index + 8] for index in range(0, 64, 8))
        for token in tokens:
            digest = hashlib.blake2s(token.encode(), digest_size=8).digest()
            slot = int.from_bytes(digest[:4], "big") % self.dimension
            sign = 1.0 if digest[4] % 2 else -1.0
            vector[slot] += sign
        magnitude = sqrt(sum(value * value for value in vector)) or 1.0
        return [value / magnitude for value in vector]


class GeminiEmbeddingClient:
    """Generate text-plus-image embeddings and fall back to text-only Gemini."""

    def __init__(
        self,
        model: str,
        dimension: int = 768,
        client: object | None = None,
    ) -> None:
        self.model = model
        self.dimension = dimension
        self._client = client

    def _client_instance(self) -> object:
        """Create the SDK client lazily so mock mode needs no API key."""
        if self._client is None:
            from google import genai

            self._client = genai.Client()
        return self._client

    @staticmethod
    def _read_values(response: object) -> list[float]:
        """Extract a single embedding vector from the SDK response object."""
        embeddings = getattr(response, "embeddings", None)
        values = getattr(embeddings[0], "values", None) if embeddings else None
        if not isinstance(values, Sequence):
            raise ValueError("Gemini returned no embedding vector.")
        return [float(value) for value in values]

    def embed(self, text: str, image_bytes: bytes | None = None) -> list[float]:
        """Return a normalized embedding, falling back to text-only when needed."""
        try:
            return self._embed_with_model(self.model, text, image_bytes)
        except Exception:
            fallback_model = "gemini-embedding-001"
            if self.model == fallback_model and not image_bytes:
                raise
            logger.warning("Embedding failed; retrying the Gemini text-only fallback.")
            try:
                return self._embed_with_model(fallback_model, text, None)
            except Exception as fallback_error:
                raise RuntimeError("Gemini embedding failed after its fallback.") from fallback_error

    def _embed_with_model(
        self,
        model: str,
        text: str,
        image_bytes: bytes | None,
    ) -> list[float]:
        """Call the Gen AI SDK with text and optional normalized JPEG bytes."""
        from google.genai import types

        parts: list[object] = [text]
        if image_bytes:
            parts.append(types.Part.from_bytes(data=image_bytes, mime_type="image/jpeg"))
        client = self._client_instance()
        models = getattr(client, "models")
        response = models.embed_content(
            model=model,
            contents=parts,
            config=types.EmbedContentConfig(output_dimensionality=self.dimension),
        )
        return _unit_vector(self._read_values(response), self.dimension)
