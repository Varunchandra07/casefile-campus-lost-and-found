"""Authenticated, rate-limited Ask AI endpoint."""

from fastapi import APIRouter, Depends, HTTPException

from app.agents.orchestrator import orchestrator
from app.config import get_settings
from app.dependencies import CurrentUser, get_current_user
from app.schemas.assistant import AssistantRequest, AssistantResponse
from app.services.assistant import (
    AssistantRateLimitError,
    AssistantUnavailableError,
    CaseFileAssistant,
)
from app.services.repository import repository

router = APIRouter(tags=["assistant"])
assistant_service = CaseFileAssistant(
    get_settings(), repository, orchestrator.store
)


@router.post("/assistant/ask", response_model=AssistantResponse)
def ask_ai(
    request: AssistantRequest,
    user: CurrentUser = Depends(get_current_user),
) -> AssistantResponse:
    """Answer with aggregate live records and optional web-grounded sources."""
    try:
        return assistant_service.ask(user.uid, request)
    except AssistantRateLimitError as error:
        raise HTTPException(status_code=429, detail=str(error)) from error
    except AssistantUnavailableError as error:
        raise HTTPException(status_code=503, detail=str(error)) from error
