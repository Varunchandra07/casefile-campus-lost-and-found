"""Coordinator Agent for secure pickup and desk-confirmed closure."""

import base64
import json
import secrets
from datetime import UTC, datetime, timedelta
from io import BytesIO
from uuid import uuid4

import qrcode
from qrcode.image.svg import SvgPathImage

from app.config import Settings
from app.domain.pickup_code import generate_pickup_code, hash_pickup_code, verify_pickup_code
from app.schemas.agents import LeadRecord
from app.schemas.items import ItemStatus
from app.schemas.workflow import HandoverRecord, HandoverResponse
from app.services.events import publish_event
from app.services.intelligence_store import IntelligenceStore
from app.services.notifier import NotificationService, notification_service
from app.services.repository import ItemRepository, repository
from app.services.workflow_store import WorkflowStore


class HandoverError(ValueError):
    """Raised when pickup confirmation cannot safely complete."""


class CoordinatorAgent:
    """Coordinate the owner/finder notices and desk-controlled final handover."""

    def __init__(
        self,
        settings: Settings,
        leads: IntelligenceStore,
        records: WorkflowStore,
        items: ItemRepository = repository,
        notifications: NotificationService = notification_service,
    ) -> None:
        """Initialize CoordinatorAgent state."""
        self.settings = settings
        self.leads = leads
        self.records = records
        self.items = items
        self.notifications = notifications

    def create_handover(self, lead: LeadRecord) -> HandoverResponse:
        """Create a one-time code, 48-hour QR payload, and user notifications."""
        existing = self.records.handover_for_lead(lead.id)
        if existing:
            if existing.confirmed_at is not None:
                raise HandoverError("This handover is already complete.")
            self.records.save_handover(existing.model_copy(update={"expires_at": datetime.now(UTC)}))
        pickup_code = generate_pickup_code()
        salt = secrets.token_hex(16)
        expires_at = datetime.now(UTC) + timedelta(hours=self.settings.handover_valid_hours)
        handover = HandoverRecord(
            id=str(uuid4()), lead_id=lead.id, owner_uid=lead.owner_uid,
            finder_uid=lead.finder_uid, pickup_code_salt=salt,
            pickup_code_hash=hash_pickup_code(pickup_code, salt), expires_at=expires_at,
        )
        qr_code_base64 = self._qr_payload(handover.id, pickup_code)
        self.records.add_handover(handover)
        self.items.update_status(lead.lost_item_id, ItemStatus.CLAIMED)
        self.items.update_status(lead.found_item_id, ItemStatus.CLAIMED)
        self.notifications.notify(
            lead.owner_uid, "handover_ready", "Your Lead is verified",
            "Your secure pickup details are ready in this Interrogation.",
            f"/claims/{lead.id}",
        )
        self.notifications.notify(
            lead.finder_uid, "handover_ready", "Your find is going home",
            "The owner has verified this Lead; the campus desk will arrange the handover.",
            f"/cases/{lead.found_item_id}",
        )
        publish_event(lead.owner_uid, lead.lost_item_id, "coordinator", "handover_ready", "The desk handover is ready within the next 48 hours.")
        publish_event(lead.finder_uid, lead.found_item_id, "coordinator", "handover_ready", "The owner verified this Lead and the desk is arranging the return.")
        return HandoverResponse(
            id=handover.id, pickup_code=pickup_code,
            qr_code_base64=qr_code_base64,
            expires_at=expires_at,
        )

    def confirm_handover(self, handover_id: str, pickup_code: str, desk_uid: str) -> datetime:
        """Confirm a non-expired code, close both reports, and reward the finder."""
        handover = self.records.handover(handover_id)
        now = datetime.now(UTC)
        if handover is None or handover.confirmed_at is not None:
            raise HandoverError("This handover is unavailable or already complete.")
        if handover.expires_at <= now:
            raise HandoverError("This pickup code has expired.")
        if not verify_pickup_code(pickup_code, handover.pickup_code_salt, handover.pickup_code_hash):
            raise HandoverError("The pickup code is incorrect.")
        lead = self.leads.lead(handover.lead_id)
        if lead is None:
            raise HandoverError("The Lead could not be found.")
        self.records.save_handover(handover.model_copy(update={"confirmed_by": desk_uid, "confirmed_at": now}))
        self.items.update_status(lead.lost_item_id, ItemStatus.CLOSED)
        self.items.update_status(lead.found_item_id, ItemStatus.CLOSED)
        self.items.award_karma(lead.finder_uid, 10)
        self.notifications.notify(
            lead.owner_uid, "case_closed", "Case closed",
            "The desk confirmed your item was returned. Thank you for helping close the Case.",
            f"/cases/{lead.lost_item_id}",
        )
        self.notifications.notify(
            lead.finder_uid, "case_closed", "A good deed, returned",
            "The item was handed back safely. You earned 10 campus karma.",
            f"/cases/{lead.found_item_id}",
        )
        publish_event(lead.owner_uid, lead.lost_item_id, "coordinator", "case_closed", "The campus desk confirmed the item was returned.")
        publish_event(lead.finder_uid, lead.found_item_id, "coordinator", "case_closed", "The handover is complete and 10 campus karma were awarded.")
        return now

    @staticmethod
    def _qr_payload(handover_id: str, code: str) -> str:
        """Encode the one-time handover token as a compact SVG QR data URI."""
        qr = qrcode.QRCode(box_size=5, border=2, error_correction=qrcode.constants.ERROR_CORRECT_M)
        qr.add_data(json.dumps({"handover_id": handover_id, "pickup_code": code}))
        qr.make(fit=True)
        image = qr.make_image(image_factory=SvgPathImage)
        output = BytesIO()
        image.save(output)
        return base64.b64encode(output.getvalue()).decode("ascii")
