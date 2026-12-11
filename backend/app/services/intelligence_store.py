"""Thread-safe transient store for mock agent analysis and Leads."""

from dataclasses import dataclass, replace
from datetime import UTC, datetime
from threading import RLock
from uuid import uuid4

from app.schemas.agents import IntakeResult, LeadBreakdownSchema, LeadRecord, LeadStatus
from app.schemas.items import ItemAttributes, ItemCreate, ItemResponse


@dataclass(frozen=True)
class IntakeWorkItem:
    """Public report data and short-lived private image bytes for processing."""

    item_id: str
    case_number: str
    reporter_uid: str
    kind: str
    title: str
    user_description: str
    category: str
    zone_id: str
    zone_point: tuple[float, float] | None
    attributes: ItemAttributes
    lost_from: datetime | None
    lost_to: datetime | None
    found_at: datetime | None
    created_at: datetime
    images: tuple[bytes, ...]

    @classmethod
    def from_report(
        cls,
        item: ItemResponse,
        report: ItemCreate,
        reporter_uid: str,
        images: list[bytes],
        zone_point: tuple[float, float] | None,
    ) -> "IntakeWorkItem":
        """Copy safe report fields, deliberately omitting private details."""
        return cls(
            item_id=item.id,
            case_number=item.case_number,
            reporter_uid=reporter_uid,
            kind=report.kind.value,
            title=report.title,
            user_description=report.user_description,
            category=report.category,
            zone_id=report.zone_id,
            zone_point=zone_point,
            attributes=report.attributes,
            lost_from=report.lost_from,
            lost_to=report.lost_to,
            found_at=report.found_at,
            created_at=item.created_at,
            images=tuple(images),
        )


@dataclass(frozen=True)
class AnalyzedItem:
    """Public analysis and vector associated with a report."""

    work_item: IntakeWorkItem
    intake: IntakeResult
    embedding: list[float]
    redacted_images: tuple[bytes, ...]


class IntelligenceStore:
    """Keep mock-mode agent data isolated from public API projections."""

    def __init__(self) -> None:
        """Initialize IntelligenceStore state."""
        self._pending: dict[str, IntakeWorkItem] = {}
        self._analyzed: dict[str, AnalyzedItem] = {}
        self._leads: dict[str, LeadRecord] = {}
        self._intake_done: set[str] = set()
        self._detective_done: set[str] = set()
        self._lock = RLock()

    def register(self, item: IntakeWorkItem) -> None:
        """Register an item for asynchronous analysis."""
        with self._lock:
            self._pending[item.item_id] = item

    def pending_item(self, item_id: str) -> IntakeWorkItem | None:
        """Return a pending work item without exposing it through the API."""
        with self._lock:
            return self._pending.get(item_id)

    def all_analyzed(self) -> list[AnalyzedItem]:
        """Return snapshots for the deterministic candidate search."""
        with self._lock:
            return list(self._analyzed.values())

    def complete_intake(
        self,
        item_id: str,
        result: IntakeResult,
        embedding: list[float],
        redacted_images: list[bytes],
    ) -> None:
        """Save only public analysis, vectors, and redacted image derivatives."""
        with self._lock:
            work_item = self._pending[item_id]
            self._analyzed[item_id] = AnalyzedItem(
                work_item=work_item,
                intake=result,
                embedding=embedding,
                redacted_images=tuple(redacted_images),
            )
            self._intake_done.add(item_id)

    def add_lead(
        self,
        lost: AnalyzedItem,
        found: AnalyzedItem,
        score: float,
        breakdown: LeadBreakdownSchema,
        reasons: list[str],
    ) -> tuple[LeadRecord, bool]:
        """Upsert one suggested Lead and report whether it was newly created."""
        pair = f"{lost.work_item.item_id}:{found.work_item.item_id}"
        with self._lock:
            existing = next(
                (lead for lead in self._leads.values() if f"{lead.lost_item_id}:{lead.found_item_id}" == pair),
                None,
            )
            if existing:
                return existing, False
            lead = LeadRecord(
                id=str(uuid4()),
                lost_item_id=lost.work_item.item_id,
                found_item_id=found.work_item.item_id,
                owner_uid=lost.work_item.reporter_uid,
                finder_uid=found.work_item.reporter_uid,
                score=score,
                breakdown=breakdown,
                reasons=reasons,
                created_at=datetime.now(UTC),
            )
            self._leads[lead.id] = lead
            return lead, True

    def leads_for_item(self, item_id: str, requester_uid: str) -> list[LeadRecord] | None:
        """Return Leads only to a reporter who participates in the requested item."""
        with self._lock:
            work_item = self._pending.get(item_id)
            if work_item is None or work_item.reporter_uid != requester_uid:
                return None
            return [
                lead for lead in self._leads.values()
                if item_id in {lead.lost_item_id, lead.found_item_id}
            ]

    def lead(self, lead_id: str) -> LeadRecord | None:
        """Return an internal Lead record for authorized workflow services."""
        with self._lock:
            return self._leads.get(lead_id)

    def all_leads(self) -> list[LeadRecord]:
        """Return internal Lead records for staff aggregate counts."""
        with self._lock:
            return list(self._leads.values())

    def update_lead_status(self, lead_id: str, status: LeadStatus) -> LeadRecord | None:
        """Change a Lead's internal workflow state."""
        with self._lock:
            lead = self._leads.get(lead_id)
            if lead is None:
                return None
            updated = lead.model_copy(update={"status": status})
            self._leads[lead_id] = updated
            return updated

    def intake_complete(self, item_id: str) -> bool:
        """Report whether intake has saved its safe analysis."""
        with self._lock:
            return item_id in self._intake_done

    def mark_detective_complete(self, item_id: str) -> None:
        """Mark matching attempted even when no Lead crossed the threshold."""
        with self._lock:
            self._detective_done.add(item_id)

    def detective_complete(self, item_id: str) -> bool:
        """Report whether the matching stage has finished for this item."""
        with self._lock:
            return item_id in self._detective_done

    def replace_public_attributes(self, item_id: str, attributes: ItemAttributes) -> None:
        """Update a report's safe item traits after Intake extraction."""
        with self._lock:
            work_item = self._pending[item_id]
            self._pending[item_id] = replace(work_item, attributes=attributes)
            analyzed = self._analyzed.get(item_id)
            if analyzed:
                updated_work = replace(analyzed.work_item, attributes=attributes)
                self._analyzed[item_id] = replace(analyzed, work_item=updated_work)
