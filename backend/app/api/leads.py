"""Authenticated, participant-scoped Lead endpoint."""

from fastapi import APIRouter, Depends, HTTPException

from app.dependencies import CurrentUser, get_current_user
from app.schemas.agents import LeadRecord, LeadResponse
from app.services.orchestrator import orchestrator

router = APIRouter(tags=["leads"])


def _safe_lead(lead: LeadRecord) -> LeadResponse:
    """Remove reporter identifiers from the public match projection."""
    return LeadResponse(
        id=lead.id,
        lost_item_id=lead.lost_item_id,
        found_item_id=lead.found_item_id,
        score=lead.score,
        breakdown=lead.breakdown,
        reasons=lead.reasons,
        status=lead.status,
        created_at=lead.created_at,
    )


@router.get("/items/{item_id}/leads", response_model=list[LeadResponse])
def list_item_leads(
    item_id: str,
    user: CurrentUser = Depends(get_current_user),
) -> list[LeadResponse]:
    """Return match suggestions only to the reporter who owns the item."""
    leads = orchestrator.store.leads_for_item(item_id, user.uid)
    if leads is None:
        raise HTTPException(status_code=404, detail="Item not found")
    return [_safe_lead(lead) for lead in leads]
