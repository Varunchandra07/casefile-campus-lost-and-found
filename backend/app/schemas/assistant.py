"""Contracts for the read-only, grounded CaseFile assistant."""

from datetime import datetime
from typing import Literal

from pydantic import AnyHttpUrl, BaseModel, Field


class AssistantTurn(BaseModel):
    """A bounded prior conversation turn supplied as untrusted context."""

    role: Literal["user", "assistant"]
    content: str = Field(min_length=1, max_length=1000)


class AssistantRequest(BaseModel):
    """A question and a short in-memory conversation window."""

    question: str = Field(min_length=2, max_length=600)
    history: list[AssistantTurn] = Field(default_factory=list, max_length=8)


class AssistantSource(BaseModel):
    """A web citation returned by Gemini grounding."""

    title: str = Field(min_length=1, max_length=160)
    url: AnyHttpUrl


class AssistantResponse(BaseModel):
    """A current response with explicit grounding and freshness metadata."""

    answer: str = Field(min_length=1, max_length=4000)
    sources: list[AssistantSource] = Field(default_factory=list, max_length=6)
    data_as_of: datetime
    mode: Literal["gemini", "demo"]

