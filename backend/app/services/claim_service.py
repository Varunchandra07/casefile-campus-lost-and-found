"""Application service for owner-only Interrogations and claim grading."""

from dataclasses import dataclass
from datetime import UTC, datetime, timedelta
from uuid import uuid4

from app.agents.coordinator import CoordinatorAgent
from app.agents.verifier import VerifierAgent
from app.schemas.agents import LeadRecord
from app.schemas.workflow import (
    AnswerResultResponse,
    AnswerSubmission,
    ClaimGrade,
    ClaimQuestion,
    ClaimRecord,
    ClaimStartResponse,
    FlaggedClaimSummary,
    HandoverResponse,
)
from app.services.events import publish_event
from app.services.intelligence_store import IntelligenceStore
from app.services.repository import ItemRepository, repository
from app.services.workflow_store import WorkflowStore

CLAIM_REVIEW_WINDOW_HOURS = 24
CLAIMS_BEFORE_DESK_REVIEW = 5
FAILED_CLAIMS_BEFORE_FLAG = 2


class ClaimWorkflowError(ValueError):
    """Expected claim validation or authorization failure."""

    def __init__(self, message: str, status_code: int = 400) -> None:
        """Initialize ClaimWorkflowError state."""
        super().__init__(message)
        self.status_code = status_code


@dataclass(frozen=True)
class ClaimServiceOptions:
    """Inject the item store and attempt policy used by a claim workflow."""

    items: ItemRepository | None = None
    max_attempts: int = 3


class ClaimService:
    """Coordinate private clue access, verification attempts and handover."""

    def __init__(
        self,
        leads: IntelligenceStore,
        records: WorkflowStore,
        verifier: VerifierAgent,
        coordinator: CoordinatorAgent,
        options: ClaimServiceOptions | None = None,
    ) -> None:
        """Initialize owner verification against the selected stores and policy."""
        options = options or ClaimServiceOptions()
        self.leads = leads
        self.records = records
        self.verifier = verifier
        self.coordinator = coordinator
        self.items = options.items or repository
        self.max_attempts = options.max_attempts

    def start(self, lead_id: str, uid: str) -> ClaimStartResponse:
        """Create or resume an owner-only claim without exposing private clues."""
        lead = self._owner_lead(lead_id, uid)
        existing = self.records.claim_for_lead(lead_id, uid)
        if existing:
            handover = None
            if existing.status == "passed":
                prior = self.records.handover_for_lead(lead_id)
                if prior is None or prior.confirmed_at is None:
                    handover = self.coordinator.create_handover(lead)
            return self._start_response(existing, handover)
        detail = self.items.get_private_details(lead.lost_item_id, lead.owner_uid)
        private_images = self._private_images(lead.lost_item_id)
        if not detail and (self.verifier.use_mock_ai or not private_images):
            raise ClaimWorkflowError("This Case needs a private verification clue before an Interrogation can start.", 409)
        now = datetime.now(UTC)
        if self.records.claim_count_since(
            uid, now - timedelta(hours=CLAIM_REVIEW_WINDOW_HOURS)
        ) >= CLAIMS_BEFORE_DESK_REVIEW:
            record = self._new_claim(lead, uid, [], now, "Repeated claims need desk review.")
            publish_event(uid, lead.lost_item_id, "verifier", "flagged", "This claim was sent to the desk for an additional review.")
            return self._start_response(record)
        case = self.items.get(lead.lost_item_id)
        if case is None:
            raise ClaimWorkflowError("The Case could not be found.", 404)
        questions = self.verifier.questions(case.title, detail or "", private_images)
        record = self._new_claim(lead, uid, questions, now)
        self.leads.update_lead_status(lead_id, "verifying")
        publish_event(uid, lead.lost_item_id, "verifier", "started", "Your private Interrogation questions are ready.")
        return self._start_response(record)

    def answer(self, claim_id: str, uid: str, submission: AnswerSubmission) -> AnswerResultResponse:
        """Grade one complete answer set and issue handover details on a pass."""
        claim = self.records.claim(claim_id)
        if claim is None or claim.claimant_uid != uid:
            raise ClaimWorkflowError("Claim not found.", 404)
        if claim.status in {"passed", "locked", "flagged"}:
            raise ClaimWorkflowError("This Interrogation can no longer accept answers.", 409)
        expected_ids = {question.id for question in claim.questions}
        if set(submission.answers) != expected_ids or any(not answer.strip() for answer in submission.answers.values()):
            raise ClaimWorkflowError("Answer every question before submitting.", 422)
        lead = self.leads.lead(claim.lead_id)
        if lead is None:
            raise ClaimWorkflowError("Lead not found.", 404)
        detail = self.items.get_private_details(lead.lost_item_id, lead.owner_uid)
        private_images = self._private_images(lead.lost_item_id)
        if not detail and (self.verifier.use_mock_ai or not private_images):
            raise ClaimWorkflowError("The private Case clue is unavailable.", 409)
        grades = self.verifier.grade(detail or "", submission.answers, private_images)
        if {grade.question_id for grade in grades} != expected_ids:
            raise ClaimWorkflowError("The Verifier could not grade every answer. Please retry.", 503)
        return self._save_result(claim, lead, grades)

    def flagged(self) -> list[FlaggedClaimSummary]:
        """Create a desk-safe queue view without private answers or grades."""
        return [
            FlaggedClaimSummary(
                id=record.id, lead_id=record.lead_id, claimant_uid=record.claimant_uid,
                attempts=record.attempts, flag_reason=record.flag_reason or "Needs review.",
                created_at=record.updated_at,
            )
            for record in self.records.flagged_claims()
        ]

    def _owner_lead(self, lead_id: str, uid: str) -> LeadRecord:
        lead = self.leads.lead(lead_id)
        if lead is None:
            raise ClaimWorkflowError("Lead not found.", 404)
        if lead.finder_uid == uid or lead.owner_uid != uid:
            raise ClaimWorkflowError("Only the Case owner can start this Interrogation.", 403)
        existing = self.records.claim_for_lead(lead_id, uid)
        if lead.status not in {"suggested", "verifying"} and not (
            lead.status == "verified" and existing is not None and existing.status == "passed"
        ):
            raise ClaimWorkflowError("This Lead is no longer available for verification.", 409)
        return lead

    def _new_claim(
        self,
        lead: LeadRecord,
        uid: str,
        questions: list[ClaimQuestion],
        now: datetime,
        flag: str | None = None,
    ) -> ClaimRecord:
        record = ClaimRecord(
            id=str(uuid4()), lead_id=lead.id, claimant_uid=uid,
            questions=questions, status="flagged" if flag else "pending",
            flag_reason=flag, created_at=now, updated_at=now,
        )
        self.records.add_claim(record)
        return record

    def _save_result(
        self,
        claim: ClaimRecord,
        lead: LeadRecord,
        grades: list[ClaimGrade],
    ) -> AnswerResultResponse:
        now = datetime.now(UTC)
        attempts = claim.attempts + 1
        mean = sum(grade.score for grade in grades) / len(grades)
        passed = self.verifier.passed(grades)
        status = "passed" if passed else "failed"
        flag_reason = None
        if not passed and attempts >= self.max_attempts:
            status = "locked"
            flag_reason = "Three unsuccessful Interrogation attempts."
        elif not passed and self.records.failed_claim_count(
            claim.claimant_uid
        ) >= FAILED_CLAIMS_BEFORE_FLAG:
            status = "flagged"
            flag_reason = "Repeated unsuccessful claims need desk review."
        updated = claim.model_copy(update={
            "grades": grades, "overall_score": mean, "attempts": attempts,
            "status": status, "flag_reason": flag_reason, "updated_at": now,
        })
        self.records.save_claim(updated)
        if passed:
            self.leads.update_lead_status(lead.id, "verified")
            handover = self.coordinator.create_handover(lead)
            publish_event(claim.claimant_uid, lead.lost_item_id, "verifier", "passed", "Your answers matched the private Case clues.")
            return AnswerResultResponse(
                claim_id=claim.id, status="passed", attempts_remaining=self.max_attempts - attempts,
                message="Ownership verified. Keep your pickup code private and bring it to the campus desk.",
                handover=handover,
            )
        publish_event(claim.claimant_uid, lead.lost_item_id, "verifier", status, "The Interrogation needs another attempt." if status == "failed" else "The claim was locked and sent to the desk for review.")
        return AnswerResultResponse(
            claim_id=claim.id, status=status, attempts_remaining=max(0, self.max_attempts - attempts),
            message="Your answers did not verify this Case. Review your details and try again." if status == "failed" else "This claim is locked and has been sent to the desk for review.",
        )

    def _start_response(
        self,
        record: ClaimRecord,
        handover: HandoverResponse | None = None,
    ) -> ClaimStartResponse:
        """Strip internal grade and claimant data from the question response."""
        return ClaimStartResponse(
            id=record.id, status=record.status, questions=record.questions,
            attempts_remaining=max(0, self.max_attempts - record.attempts),
            flag_reason=record.flag_reason,
            handover=handover,
        )

    def _private_images(self, item_id: str) -> tuple[bytes, ...]:
        """Read original photos from the private analysis record only."""
        item = next(
            (row for row in self.leads.all_analyzed() if row.work_item.item_id == item_id),
            None,
        )
        return item.work_item.images if item else ()
