"""Validated input and output contracts for Phase 4 agents."""

from datetime import datetime
from typing import Literal

from pydantic import BaseModel, Field, field_validator

NORMALIZED_BOX_COORDINATE_MAX = 1000

from app.schemas.items import ItemAttributes

LeadStatus = Literal["suggested", "dismissed", "verifying", "verified", "rejected"]


class RedactionBox(BaseModel):
    """Normalized [ymin, xmin, ymax, xmax] box in 0-to-1000 coordinates."""

    box_2d: list[int] = Field(min_length=4, max_length=4)
    label: Literal["face", "id_card", "card_number", "name", "screen"]
    image_index: int = Field(default=0, ge=0, le=2)

    @field_validator("box_2d")
    @classmethod
    def validate_bounds(cls, value: list[int]) -> list[int]:
        """Reject malformed boxes before they reach image processing."""
        ymin, xmin, ymax, xmax = value
        if not (
            0 <= ymin < ymax <= NORMALIZED_BOX_COORDINATE_MAX
            and 0 <= xmin < xmax <= NORMALIZED_BOX_COORDINATE_MAX
        ):
            raise ValueError("box coordinates must be ordered in the 0-to-1000 range")
        return value


class IntakeResult(BaseModel):
    """Safe public analysis returned by the Intake Agent."""

    attributes: ItemAttributes
    public_description: str = Field(min_length=5, max_length=500)
    redaction_boxes: list[RedactionBox] = Field(default_factory=list, max_length=40)
    follow_up_questions: list[str] = Field(default_factory=list, max_length=2)


class LeadBreakdownSchema(BaseModel):
    """Comparable signal values attached to a suggested Lead."""

    semantic: float = Field(ge=0, le=1)
    visual: float | None = Field(default=None, ge=0, le=1)
    attributes: float | None = Field(default=None, ge=0, le=1)
    location: float | None = Field(default=None, ge=0, le=1)
    time: float | None = Field(default=None, ge=0, le=1)


class LeadRecord(BaseModel):
    """Stored, privacy-safe match suggestion between a Case and Evidence."""

    id: str
    lost_item_id: str
    found_item_id: str
    owner_uid: str
    finder_uid: str
    score: float = Field(ge=0, le=1)
    breakdown: LeadBreakdownSchema
    reasons: list[str] = Field(min_length=2, max_length=4)
    status: LeadStatus = "suggested"
    created_at: datetime


class LeadResponse(BaseModel):
    """Safe lead projection exposed to a report participant."""

    id: str
    lost_item_id: str
    found_item_id: str
    score: float = Field(ge=0, le=1)
    breakdown: LeadBreakdownSchema
    reasons: list[str] = Field(min_length=2, max_length=4)
    status: LeadStatus
    created_at: datetime


class AgentEvent(BaseModel):
    """Safe, user-scoped journal entry for the Detective's Notebook."""

    id: str
    uid: str
    case_id: str
    agent: Literal["intake", "detective", "verifier", "coordinator"]
    action: str = Field(min_length=2, max_length=80)
    detail: str = Field(min_length=2, max_length=300)
    created_at: datetime


class AgentEventResponse(BaseModel):
    """Safe event projection returned only to its authenticated reporter."""

    id: str
    case_id: str
    agent: Literal["intake", "detective", "verifier", "coordinator"]
    action: str
    detail: str
    created_at: datetime
