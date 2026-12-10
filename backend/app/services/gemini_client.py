"""Validated structured Gemini responses with one repair retry."""

import logging
import os
from typing import Sequence, TypeVar

from pydantic import BaseModel

from app.agents.prompts import STRUCTURED_RETRY_PROMPT

logger = logging.getLogger(__name__)
ResponseModel = TypeVar("ResponseModel", bound=BaseModel)


class GeminiStructuredClient:
    """Generate Pydantic-validated JSON through the Google Gen AI SDK."""

    def __init__(self, model: str, client: object | None = None) -> None:
        self.model = model
        self._client = client

    def _client_instance(self) -> object:
        """Initialize the SDK lazily so deterministic mock mode needs no key."""
        if not os.getenv("GOOGLE_API_KEY") and os.getenv("GEMINI_API_KEY"):
            os.environ["GOOGLE_API_KEY"] = os.environ["GEMINI_API_KEY"]
        if self._client is None:
            from google import genai

            self._client = genai.Client()
        return self._client

    def generate(
        self,
        prompt: str,
        schema: type[ResponseModel],
        parts: Sequence[object] = (),
    ) -> ResponseModel:
        """Request JSON output, validate it, and retry once when it is invalid."""
        from google.genai import types

        client = self._client_instance()
        models = getattr(client, "models")
        for attempt in range(2):
            retry = STRUCTURED_RETRY_PROMPT if attempt else ""
            contents = [prompt, *parts]
            if retry:
                contents.append(retry)
            try:
                response = models.generate_content(
                    model=self.model,
                    contents=contents,
                    config=types.GenerateContentConfig(
                        response_mime_type="application/json",
                        response_schema=schema,
                        temperature=0.1,
                    ),
                )
                response_text = getattr(response, "text", None)
                if not response_text:
                    raise ValueError("Gemini returned an empty structured response.")
                return schema.model_validate_json(response_text)
            except Exception as error:
                if attempt == 1:
                    logger.warning("Gemini structured output failed schema validation.")
                    raise ValueError("Gemini could not return a valid structured result.") from error
        raise ValueError("Gemini structured output could not be validated.")
