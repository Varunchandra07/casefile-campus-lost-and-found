"""Desk-only handover queue and pickup-code confirmation endpoints."""

from fastapi import APIRouter, Depends, HTTPException

from app.agents.coordinator import HandoverError
from app.dependencies import CurrentUser, get_desk_user
from app.schemas.workflow import (
    DeskHandoverSummary,
    HandoverConfirmRequest,
    HandoverConfirmResponse,
)
from app.services.claims import claim_service, workflow_store
from app.services.repository import repository

router = APIRouter(tags=["handovers"])


@router.get("/handovers", response_model=list[DeskHandoverSummary])
def list_pending_handovers(
    user: CurrentUser = Depends(get_desk_user),
) -> list[DeskHandoverSummary]:
    """List active handovers for verified desk staff only."""
    del user
    rows: list[DeskHandoverSummary] = []
    for handover in workflow_store.pending_handovers():
        lead = claim_service.leads.lead(handover.lead_id)
        item = repository.get(lead.lost_item_id) if lead else None
        if lead and item:
            rows.append(DeskHandoverSummary(
                id=handover.id, lead_id=lead.id, case_number=item.case_number,
                item_title=item.title, expires_at=handover.expires_at,
            ))
    return rows


@router.post("/handovers/confirm", response_model=HandoverConfirmResponse)
def confirm_handover(
    request: HandoverConfirmRequest,
    user: CurrentUser = Depends(get_desk_user),
) -> HandoverConfirmResponse:
    """Validate a pickup code, close the Case and Evidence, and award karma."""
    try:
        confirmed_at = claim_service.coordinator.confirm_handover(
            request.handover_id, request.pickup_code, user.uid
        )
    except HandoverError as error:
        raise HTTPException(status_code=409, detail=str(error)) from error
    return HandoverConfirmResponse(
        handover_id=request.handover_id,
        status="confirmed",
        karma_awarded=10,
        confirmed_at=confirmed_at,
    )
