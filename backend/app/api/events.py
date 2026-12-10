"""Authenticated Detective's Notebook event endpoint."""

from fastapi import APIRouter, Depends, Query

from app.dependencies import CurrentUser, get_current_user
from app.schemas.agents import AgentEventResponse
from app.services.events import agent_events

router = APIRouter(tags=["agent events"])


@router.get("/agent-events", response_model=list[AgentEventResponse])
def list_agent_events(
    case_id: str | None = Query(default=None, max_length=100),
    user: CurrentUser = Depends(get_current_user),
) -> list[AgentEventResponse]:
    """Return recent Notebook entries scoped to the authenticated user."""
    events = agent_events.list_for_user(user.uid, case_id)
    return [
        AgentEventResponse(
            id=event.id,
            case_id=event.case_id,
            agent=event.agent,
            action=event.action,
            detail=event.detail,
            created_at=event.created_at,
        )
        for event in events
    ]
