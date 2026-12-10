"""API and internal data contracts for Interrogations and handovers."""

from __future__ import annotations

from datetime import datetime
from typing import Literal

from pydantic import BaseModel, Field

ClaimStatus = Literal["pending", "passed", "failed", "locked", "flagged"]


class ClaimQuestion(BaseModel):
    """A user-facing question that contains no expected answer."""

    id: str
    text: str = Field(min_length=8, max_length=240)


class ClaimGrade(BaseModel):
    """Internal score and rationale; never included in member responses."""

    question_id: str
    score: float = Field(ge=0, le=1)
    rationale: str = Field(min_length=3, max_length=240)


class ClaimRecord(BaseModel):
    """Backend-only claim state, including grades and security flags."""

    id: str
    lead_id: str
    claimant_uid: str
    questions: list[ClaimQuestion]
    grades: list[ClaimGrade] = Field(default_factory=list)
    overall_score: float | None = Field(default=None, ge=0, le=1)
    attempts: int = Field(default=0, ge=0, le=3)
    status: ClaimStatus = "pending"
    flag_reason: str | None = None
    created_at: datetime
    updated_at: datetime


class HandoverResponse(BaseModel):
    """One-time owner response containing the pickup code and QR payload."""

    id: str
    pickup_code: str = Field(pattern=r"^\d{6}$")
    qr_code_base64: str
    expires_at: datetime


class ClaimStartResponse(BaseModel):
    """Safe response containing questions, never answers or grades."""

    id: str
    status: ClaimStatus
    questions: list[ClaimQuestion]
    attempts_remaining: int
    flag_reason: str | None = None
    handover: HandoverResponse | None = None


class AnswerSubmission(BaseModel):
    """Answers for all currently issued questions."""

    answers: dict[str, str] = Field(min_length=3, max_length=3)


class AnswerResultResponse(BaseModel):
    """Member-safe grading result with optional one-time pickup details."""

    claim_id: str
    status: ClaimStatus
    attempts_remaining: int
    message: str
    handover: HandoverResponse | None = None


class HandoverConfirmRequest(BaseModel):
    """Desk-officer input used to confirm a physical return."""

    handover_id: str = Field(min_length=1, max_length=80)
    pickup_code: str = Field(pattern=r"^\d{6}$")


class HandoverConfirmResponse(BaseModel):
    """Safe confirmation result for the desk and both reporters."""

    handover_id: str
    status: Literal["confirmed"]
    karma_awarded: int
    confirmed_at: datetime


class HandoverRecord(BaseModel):
    """Backend-only salted code and participant metadata."""

    id: str
    lead_id: str
    owner_uid: str
    finder_uid: str
    pickup_code_salt: str
    pickup_code_hash: str
    expires_at: datetime
    confirmed_by: str | None = None
    confirmed_at: datetime | None = None


class DeskHandoverSummary(BaseModel):
    """Minimal queue row for authorized desk officers."""

    id: str
    lead_id: str
    case_number: str
    item_title: str
    expires_at: datetime


class FlaggedClaimSummary(BaseModel):
    """Flag queue projection that excludes answers, private clues and grades."""

    id: str
    lead_id: str
    claimant_uid: str
    attempts: int
    flag_reason: str
    created_at: datetime


class DeskStats(BaseModel):
    """Aggregate counts shown to desk officers."""

    items_in_care: int
    awaiting_pickup: int
    claims_needing_review: int
    returns_completed: int


class NotificationRecord(BaseModel):
    """User-owned notification; body and link contain no private clue data."""

    id: str
    uid: str
    type: str
    title: str
    body: str
    link: str
    read: bool = False
    created_at: datetime


class NotificationResponse(BaseModel):
    """User-safe notification projection."""

    id: str
    type: str
    title: str
    body: str
    link: str
    read: bool
    created_at: datetime


class NotificationReadRequest(BaseModel):
    """Explicit acknowledgement for a user's own notification."""

    read: bool


class DeskQueueItem(BaseModel):
    """Safe Case/Evidence table row for desk work."""

    id: str
    case_number: str
    title: str
    kind: Literal["lost", "found"]
    status: str
    created_at: datetime
