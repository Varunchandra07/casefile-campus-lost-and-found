"""Authenticated user notification listing and acknowledgement routes."""

from fastapi import APIRouter, Depends, HTTPException

from app.dependencies import CurrentUser, get_current_user
from app.schemas.workflow import NotificationReadRequest, NotificationResponse
from app.services.notifier import notification_service

router = APIRouter(tags=["notifications"])


def _response(record: object) -> NotificationResponse:
    """Strip notification ownership metadata from client responses."""
    return NotificationResponse.model_validate(record, from_attributes=True)


@router.get("/notifications", response_model=list[NotificationResponse])
def list_notifications(
    user: CurrentUser = Depends(get_current_user),
) -> list[NotificationResponse]:
    """List only the current user's notifications."""
    return [_response(row) for row in notification_service.list_for_user(user.uid)]


@router.patch("/notifications/{notification_id}", response_model=NotificationResponse)
def mark_notification_read(
    notification_id: str,
    request: NotificationReadRequest,
    user: CurrentUser = Depends(get_current_user),
) -> NotificationResponse:
    """Mark a notification read only for its owner."""
    record = notification_service.mark_read(notification_id, user.uid, request.read)
    if record is None:
        raise HTTPException(status_code=404, detail="Notification not found")
    return _response(record)
