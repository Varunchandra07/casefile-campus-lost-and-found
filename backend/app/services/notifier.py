"""User-scoped notifications with an in-memory mock adapter."""

import logging
from datetime import UTC, datetime
from threading import RLock
from uuid import uuid4

from firebase_admin import firestore

from app.config import get_settings
from app.schemas.workflow import NotificationRecord

logger = logging.getLogger(__name__)

class NotificationService:
    """Persist and query notifications without crossing user boundaries."""

    def __init__(self, use_mock_ai: bool | None = None) -> None:
        """Initialize NotificationService state."""
        self.use_mock_ai = get_settings().use_mock_ai if use_mock_ai is None else use_mock_ai
        self._records: dict[str, NotificationRecord] = {}
        self._lock = RLock()

    def notify(self, uid: str, kind: str, title: str, body: str, link: str) -> NotificationRecord:
        """Create a user-owned notification; pickup codes are never included."""
        record = NotificationRecord(
            id=str(uuid4()), uid=uid, type=kind, title=title, body=body,
            link=link, created_at=datetime.now(UTC),
        )
        if self.use_mock_ai:
            with self._lock:
                self._records[record.id] = record
            return record
        try:
            self._write_firestore(record)
        except Exception:
            logger.exception("Could not persist a CaseFile notification.")
        return record

    def list_for_user(self, uid: str) -> list[NotificationRecord]:
        """Return the current user's newest notifications only."""
        if not self.use_mock_ai:
            return self._list_firestore(uid)
        with self._lock:
            rows = [record for record in self._records.values() if record.uid == uid]
        return sorted(rows, key=lambda record: record.created_at, reverse=True)[:30]

    def mark_read(self, notification_id: str, uid: str, read: bool) -> NotificationRecord | None:
        """Update a notification only when it belongs to the current user."""
        if not self.use_mock_ai:
            return self._mark_firestore(notification_id, uid, read)
        with self._lock:
            record = self._records.get(notification_id)
            if record is None or record.uid != uid:
                return None
            updated = record.model_copy(update={"read": read})
            self._records[notification_id] = updated
            return updated

    @staticmethod
    def _client() -> firestore.Client:
        """Create the Firebase Admin Firestore client lazily."""
        return firestore.client()

    def _write_firestore(self, record: NotificationRecord) -> None:
        """Write one safe notification via Firebase Admin."""
        client = self._client()
        collection = client.collection
        collection("notifications").document(record.id).set(record.model_dump(mode="python"))

    def _list_firestore(self, uid: str) -> list[NotificationRecord]:
        """Read only notifications owned by this authenticated UID."""
        client = self._client()
        collection = client.collection
        snapshots = collection("notifications").where("uid", "==", uid).order_by(
            "created_at", direction="DESCENDING"
        ).limit(30).stream()
        records = []
        for snapshot in snapshots:
            data = snapshot.to_dict()
            if data is not None:
                records.append(NotificationRecord.model_validate({"id": snapshot.id, **data}))
        return records

    def _mark_firestore(self, notification_id: str, uid: str, read: bool) -> NotificationRecord | None:
        """Check ownership before marking a Firestore notification read."""
        client = self._client()
        collection = client.collection
        reference = collection("notifications").document(notification_id)
        snapshot = reference.get()
        data = snapshot.to_dict() if snapshot.exists else None
        if data is None or data.get("uid") != uid:
            return None
        reference.update({"read": read})
        return NotificationRecord.model_validate({"id": notification_id, **data, "read": read})


notification_service = NotificationService()
