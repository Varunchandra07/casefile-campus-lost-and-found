"""Authenticated Detective's Notebook event endpoint."""

from typing import Annotated

from fastapi import APIRouter, Query

from app.dependencies import AuthenticatedUser
from app.schemas.agents import AgentEventResponse
from app.services.events import agent_events

router = APIRouter(tags=["agent events"])


@router.get("/agent-events", response_model=list[AgentEventResponse])
def list_agent_events(
    user: AuthenticatedUser,
    case_id: Annotated[str | None, Query(max_length=100)] = None,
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
