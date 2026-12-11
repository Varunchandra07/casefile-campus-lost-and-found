"""Schemas for campus Cases and Evidence."""

from datetime import datetime
from enum import StrEnum

from pydantic import BaseModel, Field


class ItemKind(StrEnum):
    """The reporter's relationship to an item."""

    CASE = "lost"
    EVIDENCE = "found"


class ItemStatus(StrEnum):
    """Public workflow state for an item report."""

    OPEN = "open"
    MATCHED = "matched"
    CLAIMED = "claimed"
    RETURNED = "returned"
    CLOSED = "closed"


class ItemAttributes(BaseModel):
    """Safe-to-store structured item traits."""

    brand: str | None = None
    model: str | None = None
    colors: list[str] = Field(default_factory=list)
    material: str | None = None
    size: str | None = None
    visible_text: str | None = None
    distinctive_features: list[str] = Field(default_factory=list)


class ItemCreate(BaseModel):
    """Input fields for a lost or found report."""

    kind: ItemKind
    title: str = Field(min_length=3, max_length=100)
    user_description: str = Field(min_length=10, max_length=2000)
    category: str = Field(min_length=2, max_length=50)
    zone_id: str = Field(min_length=2, max_length=80)
    location_note: str | None = Field(default=None, max_length=300)
    attributes: ItemAttributes = Field(default_factory=ItemAttributes)
    private_details: str | None = Field(default=None, max_length=1000)
    lost_from: datetime | None = None
    lost_to: datetime | None = None
    found_at: datetime | None = None
    held_at_desk: bool = False


class ReportFormFields(BaseModel):
    """Fields accepted by the multipart report endpoints."""

    title: str = Field(min_length=3, max_length=100)
    user_description: str = Field(min_length=10, max_length=2000)
    category: str = Field(min_length=2, max_length=50)
    zone_id: str = Field(min_length=2, max_length=80)
    location_note: str | None = Field(default=None, max_length=300)
    private_details: str | None = Field(default=None, max_length=1000)
    lost_from: datetime | None = None
    lost_to: datetime | None = None
    found_at: datetime | None = None
    held_at_desk: bool = False


class ItemResponse(BaseModel):
    """A safe item representation for its reporter."""

    id: str
    kind: ItemKind
    case_number: str
    title: str
    user_description: str
    category: str
    zone_id: str
    location_note: str | None
    attributes: ItemAttributes
    status: ItemStatus
    created_at: datetime
    held_at_desk: bool = False
