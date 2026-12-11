"""Tests for phase4 mock pipeline."""
from datetime import UTC, datetime, timedelta

from app.agents.detective import DetectiveAgent
from app.agents.intake import IntakeAgent
from app.config import Settings
from app.schemas.items import ItemAttributes, ItemCreate, ItemKind, ItemResponse, ItemStatus
from app.services.events import agent_events
from app.services.intelligence_store import IntelligenceStore, IntakeWorkItem
from app.services.zone_registry import ZoneRegistry

EXPECTED_ITEM_EVENTS = 2


def _work_item(item_id: str, kind: ItemKind, uid: str) -> IntakeWorkItem:
    now = datetime.now(UTC)
    lost = kind == ItemKind.CASE
    report = ItemCreate(
        kind=kind,
        title="Sony black headphones",
        user_description="Sony black headphones with a silver hinge and soft ear pads.",
        category="Electronics",
        zone_id="main-library",
        attributes=ItemAttributes(brand="Sony", colors=["black"]),
        lost_from=now if lost else None,
        lost_to=now + timedelta(hours=1) if lost else None,
        found_at=now + timedelta(minutes=30) if not lost else None,
    )
    item = ItemResponse(
        id=item_id,
        kind=kind,
        case_number=item_id.upper(),
        title=report.title,
        user_description=report.user_description,
        category=report.category,
        zone_id=report.zone_id,
        location_note=None,
        attributes=report.attributes,
        status=ItemStatus.OPEN,
        created_at=now,
    )
    return IntakeWorkItem.from_report(item, report, uid, [], (37.4219, -122.0840))


def test_mock_agents_create_one_private_lead_for_compatible_reports() -> None:
    """Test mock agents create one private lead for compatible reports."""
    store = IntelligenceStore()
    settings = Settings(use_mock_ai=True, lead_threshold=0.55, strong_lead_threshold=0.7)
    intake = IntakeAgent(True, "", "", 64)
    lost = _work_item("phase4-lost", ItemKind.CASE, "phase4-owner")
    found = _work_item("phase4-found", ItemKind.EVIDENCE, "phase4-finder")

    for work_item in (lost, found):
        store.register(work_item)
        output = intake.run(work_item)
        store.complete_intake(work_item.item_id, output.result, output.embedding, output.redacted_images)
        store.replace_public_attributes(work_item.item_id, output.result.attributes)

    registry = ZoneRegistry([{"id": "main-library", "lat": 37.4219, "lng": -122.0840}])
    assert registry.coordinates("Main Library") == (37.4219, -122.084)
    detective = DetectiveAgent(store, settings, use_mock_ai=True)
    leads = detective.run(lost.item_id)

    assert len(leads) == 1
    assert leads[0].lost_item_id == lost.item_id
    assert leads[0].found_item_id == found.item_id
    assert store.leads_for_item(lost.item_id, "phase4-owner") == leads
    assert store.leads_for_item(lost.item_id, "someone-else") is None
    assert detective.run(found.item_id) == leads
    assert store.detective_complete(found.item_id)
    assert len(agent_events.list_for_user("phase4-owner", lost.item_id)) == EXPECTED_ITEM_EVENTS
