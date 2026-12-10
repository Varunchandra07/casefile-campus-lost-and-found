"""Authenticated owner-only Interrogation endpoints."""

from fastapi import APIRouter, Depends, HTTPException

from app.dependencies import CurrentUser, get_current_user
from app.schemas.workflow import AnswerResultResponse, AnswerSubmission, ClaimStartResponse
from app.services.claim_service import ClaimWorkflowError
from app.services.claims import claim_service

router = APIRouter(tags=["claims"])


def _translate_error(error: ClaimWorkflowError) -> HTTPException:
    """Map expected claim workflow failures to a safe HTTP response."""
    return HTTPException(status_code=error.status_code, detail=str(error))


@router.post("/leads/{lead_id}/claims", response_model=ClaimStartResponse, status_code=201)
def start_claim(
    lead_id: str,
    user: CurrentUser = Depends(get_current_user),
) -> ClaimStartResponse:
    """Start the private ownership Interrogation for the Lead's owner."""
    try:
        return claim_service.start(lead_id, user.uid)
    except ClaimWorkflowError as error:
        raise _translate_error(error) from error


@router.post("/claims/{claim_id}/answers", response_model=AnswerResultResponse)
def submit_answers(
    claim_id: str,
    submission: AnswerSubmission,
    user: CurrentUser = Depends(get_current_user),
) -> AnswerResultResponse:
    """Submit private answers and return only a pass/fail outcome."""
    try:
        return claim_service.answer(claim_id, user.uid, submission)
    except ClaimWorkflowError as error:
        raise _translate_error(error) from error
