"""Desk-only staff dashboard statistics, queues, and claim flags."""

from fastapi import APIRouter, Depends

from app.dependencies import CurrentUser, get_desk_user
from app.schemas.items import ItemKind, ItemStatus
from app.schemas.workflow import DeskQueueItem, DeskStats, FlaggedClaimSummary
from app.services.claims import claim_service, workflow_store
from app.services.repository import repository

router = APIRouter(tags=["desk operations"])


@router.get("/admin/stats", response_model=DeskStats)
def desk_stats(user: CurrentUser = Depends(get_desk_user)) -> DeskStats:
    """Return aggregate campus counts without exposing claimant details."""
    del user
    items = repository.all_items()
    return DeskStats(
        items_in_care=sum(item.kind == ItemKind.EVIDENCE and item.status != ItemStatus.CLOSED for item in items),
        awaiting_pickup=len(workflow_store.pending_handovers()),
        claims_needing_review=len(workflow_store.flagged_claims()),
        returns_completed=sum(item.kind == ItemKind.EVIDENCE and item.status == ItemStatus.CLOSED for item in items),
    )


@router.get("/admin/flags", response_model=list[FlaggedClaimSummary])
def desk_flags(user: CurrentUser = Depends(get_desk_user)) -> list[FlaggedClaimSummary]:
    """List claims requiring staff review without returning grades or answers."""
    del user
    return claim_service.flagged()


@router.get("/desk/queue", response_model=list[DeskQueueItem])
def desk_queue(user: CurrentUser = Depends(get_desk_user)) -> list[DeskQueueItem]:
    """Return recent Cases and Evidence to the authenticated desk officer."""
    del user
    items = sorted(repository.all_items(), key=lambda item: item.created_at, reverse=True)
    return [
        DeskQueueItem(
            id=item.id,
            case_number=item.case_number,
            title=item.title,
            kind=item.kind.value,
            status=item.status.value,
            created_at=item.created_at,
        )
        for item in items[:100]
    ]
