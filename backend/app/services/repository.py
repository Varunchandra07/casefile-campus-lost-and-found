"""In-memory repository used for Phase 2 mock-mode development."""

from datetime import UTC, datetime
from threading import Lock
from uuid import uuid4

from app.schemas.items import ItemCreate, ItemResponse, ItemStatus


class ItemRepository:
    """Thread-safe item store with a simple interface for API routes."""

    def __init__(self) -> None:
        """Initialize ItemRepository state."""
        self._items: dict[str, ItemResponse] = {}
        self._owners: dict[str, str] = {}
        self._private_details: dict[str, str] = {}
        self._karma: dict[str, int] = {}
        self._lock = Lock()

    def create(self, payload: ItemCreate, reporter_uid: str) -> ItemResponse:
        """Create an item with a sequential, human-readable file number."""
        with self._lock:
            sequence = len(self._items) + 1
            item_id = str(uuid4())
            prefix = "CASE" if payload.kind.value == "lost" else "EVD"
            item = ItemResponse(
                id=item_id,
                kind=payload.kind,
                case_number=f"{prefix}-{sequence:04d}",
                title=payload.title,
                user_description=payload.user_description,
                category=payload.category,
                zone_id=payload.zone_id,
                location_note=payload.location_note,
                attributes=payload.attributes,
                status=ItemStatus.OPEN,
                created_at=datetime.now(UTC),
                held_at_desk=payload.held_at_desk,
            )
            self._items[item_id] = item
            self._owners[item_id] = reporter_uid
            if payload.private_details:
                self._private_details[item_id] = payload.private_details
            return item

    def list_for_reporter(self, reporter_uid: str) -> list[ItemResponse]:
        """Return items associated with a reporter in demo mode."""
        with self._lock:
            owned = [
                item
                for item_id, item in self._items.items()
                if self._owners[item_id] == reporter_uid
            ]
            return sorted(owned, key=lambda item: item.created_at, reverse=True)

    def get_private_details(self, item_id: str, reporter_uid: str) -> str | None:
        """Return private verification detail only to its reporter."""
        with self._lock:
            if self._owners.get(item_id) != reporter_uid:
                return None
            return self._private_details.get(item_id)

    def get(self, item_id: str) -> ItemResponse | None:
        """Return a safe item representation by identifier."""
        with self._lock:
            return self._items.get(item_id)

    def all_items(self) -> list[ItemResponse]:
        """Return safe item projections for staff aggregate views."""
        with self._lock:
            return list(self._items.values())

    def update_status(self, item_id: str, status: ItemStatus) -> ItemResponse | None:
        """Update one item's workflow state without exposing private fields."""
        with self._lock:
            item = self._items.get(item_id)
            if item is None:
                return None
            updated = item.model_copy(update={"status": status})
            self._items[item_id] = updated
            return updated

    def award_karma(self, reporter_uid: str, amount: int) -> int:
        """Credit a reporter for an item confirmed as returned."""
        with self._lock:
            self._karma[reporter_uid] = self._karma.get(reporter_uid, 0) + amount
            return self._karma[reporter_uid]

    def karma_for_user(self, reporter_uid: str) -> int:
        """Return a reporter's earned campus karma total."""
        with self._lock:
            return self._karma.get(reporter_uid, 0)


repository = ItemRepository()
