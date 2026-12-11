"""Thread-safe transient persistence for claims and handovers."""

from datetime import UTC, datetime
from threading import RLock

from app.schemas.workflow import ClaimRecord, HandoverRecord


class WorkflowStore:
    """Hold claim and handover records for local mock-mode workflows."""

    def __init__(self) -> None:
        """Initialize WorkflowStore state."""
        self._claims: dict[str, ClaimRecord] = {}
        self._handovers: dict[str, HandoverRecord] = {}
        self._lock = RLock()

    def add_claim(self, claim: ClaimRecord) -> None:
        """Persist a new backend-only claim record."""
        with self._lock:
            self._claims[claim.id] = claim

    def claim(self, claim_id: str) -> ClaimRecord | None:
        """Read a claim by opaque identifier for an authorized service."""
        with self._lock:
            return self._claims.get(claim_id)

    def save_claim(self, claim: ClaimRecord) -> None:
        """Replace claim state after grading or flagging."""
        with self._lock:
            self._claims[claim.id] = claim

    def claim_for_lead(self, lead_id: str, uid: str) -> ClaimRecord | None:
        """Return the latest claim owned by a reporter for idempotent starts."""
        with self._lock:
            rows = [claim for claim in self._claims.values() if claim.lead_id == lead_id and claim.claimant_uid == uid]
        return max(rows, key=lambda claim: claim.created_at, default=None)

    def claim_count_since(self, uid: str, since: datetime) -> int:
        """Count recent claims by one user for suspicious-activity checks."""
        with self._lock:
            return sum(claim.claimant_uid == uid and claim.created_at >= since for claim in self._claims.values())

    def failed_claim_count(self, uid: str) -> int:
        """Count previously failed or locked claims by one claimant."""
        with self._lock:
            return sum(claim.claimant_uid == uid and claim.status in {"failed", "locked"} for claim in self._claims.values())

    def flagged_claims(self) -> list[ClaimRecord]:
        """Return flagged records for a desk-only safe projection."""
        with self._lock:
            return sorted(
                (claim for claim in self._claims.values() if claim.status in {"flagged", "locked"}),
                key=lambda claim: claim.updated_at,
                reverse=True,
            )

    def add_handover(self, handover: HandoverRecord) -> None:
        """Persist a salted pickup-code digest without storing its raw value."""
        with self._lock:
            self._handovers[handover.id] = handover

    def handover(self, handover_id: str) -> HandoverRecord | None:
        """Read a handover by id for code validation."""
        with self._lock:
            return self._handovers.get(handover_id)

    def save_handover(self, handover: HandoverRecord) -> None:
        """Persist confirmation details after a successful desk check."""
        with self._lock:
            self._handovers[handover.id] = handover

    def pending_handovers(self, now: datetime | None = None) -> list[HandoverRecord]:
        """List active, unconfirmed handovers for the desk queue."""
        current = now or datetime.now(UTC)
        with self._lock:
            rows = [
                row for row in self._handovers.values()
                if row.confirmed_at is None and row.expires_at > current
            ]
        return sorted(rows, key=lambda row: row.expires_at)

    def handover_for_lead(self, lead_id: str) -> HandoverRecord | None:
        """Find the existing active handover for idempotent coordinator calls."""
        with self._lock:
            rows = [row for row in self._handovers.values() if row.lead_id == lead_id]
        return max(rows, key=lambda row: row.expires_at, default=None)
