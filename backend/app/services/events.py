"""User-scoped agent event publishing for mock and Firestore modes."""

import logging
from datetime import UTC, datetime
from threading import RLock
from typing import Literal
from collections.abc import Callable
from uuid import uuid4

from firebase_admin import firestore, get_app, initialize_app

from app.config import get_settings
from app.schemas.agents import AgentEvent

logger = logging.getLogger(__name__)
EventWriter = Callable[[AgentEvent], None]
AgentName = Literal["intake", "detective", "verifier", "coordinator"]


def _write_firestore(event: AgentEvent) -> None:
    """Write one safe event using the Firebase Admin application's identity."""
    try:
        get_app()
    except ValueError:
        initialize_app()
    client = firestore.client()
    client.collection("agent_events").document(event.id).set(
        {
            "uid": event.uid,
            "case_id": event.case_id,
            "agent": event.agent,
            "action": event.action,
            "detail": event.detail,
            "created_at": event.created_at,
        }
    )


class AgentEventPublisher:
    """Keep an API-local event feed and optionally mirror it into Firestore."""

    def __init__(self, use_mock_ai: bool, writer: EventWriter | None = None) -> None:
        """Initialize AgentEventPublisher state."""
        self._use_mock_ai = use_mock_ai
        self._writer = writer or _write_firestore
        self._events: list[AgentEvent] = []
        self._lock = RLock()

    def publish(
        self,
        uid: str,
        case_id: str,
        agent: AgentName,
        action: str,
        detail: str,
    ) -> AgentEvent:
        """Record an event and mirror it to Firestore outside mock mode."""
        event = AgentEvent(
            id=str(uuid4()),
            uid=uid,
            case_id=case_id,
            agent=agent,
            action=action,
            detail=detail,
            created_at=datetime.now(UTC),
        )
        with self._lock:
            self._events.append(event)
        if not self._use_mock_ai:
            try:
                self._writer(event)
            except Exception:
                logger.exception("Could not mirror agent event to Firestore.")
        return event

    def list_for_user(self, uid: str, case_id: str | None = None) -> list[AgentEvent]:
        """Return most recent events owned by the authenticated user."""
        with self._lock:
            matches = [
                event
                for event in self._events
                if event.uid == uid and (case_id is None or event.case_id == case_id)
            ]
        return sorted(matches, key=lambda event: event.created_at, reverse=True)[:50]


agent_events = AgentEventPublisher(use_mock_ai=get_settings().use_mock_ai)


def publish_event(
    uid: str,
    case_id: str,
    agent: AgentName,
    action: str,
    detail: str,
) -> AgentEvent:
    """Publish through the configured shared Phase 4 event service."""
    return agent_events.publish(uid, case_id, agent, action, detail)
