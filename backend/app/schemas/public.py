"""Privacy-limited data shown on the public campus board."""

from datetime import datetime

from pydantic import BaseModel

from app.schemas.items import ItemKind, ItemStatus


class PublicItemSummary(BaseModel):
    """Only the fields needed to help a campus member recognize an item."""

    id: str
    kind: ItemKind
    case_number: str
    title: str
    category: str
    zone_id: str
    status: ItemStatus
    created_at: datetime
    held_at_desk: bool


class PublicCampusStats(BaseModel):
    """Campus-wide totals with no member or claim data."""

    total_cases: int
    total_evidence: int
    cases_closed: int
    active_leads: int
    avg_hours_to_return: float
