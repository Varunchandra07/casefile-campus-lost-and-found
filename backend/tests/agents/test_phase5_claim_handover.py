"""Tests for phase5 claim handover."""
from datetime import UTC, datetime

import pytest

from app.agents.coordinator import CoordinatorAgent, HandoverError
from app.agents.verifier import VerifierAgent
from app.config import Settings
from app.schemas.agents import LeadBreakdownSchema
from app.schemas.items import ItemAttributes, ItemCreate, ItemKind
from app.schemas.workflow import AnswerSubmission
from app.services.claim_service import ClaimService, ClaimServiceOptions
from app.services.intelligence_store import AnalyzedItem, IntelligenceStore, IntakeWorkItem
from app.services.mock_ai import MockAIClient
from app.services.notifier import NotificationService
from app.services.repository import ItemRepository
from app.services.workflow_store import WorkflowStore

EXPECTED_QUESTIONS = 3
FINDER_KARMA_REWARD = 10


def _report(repository: ItemRepository, kind: ItemKind, uid: str, private_detail: str = "") -> tuple[IntakeWorkItem, AnalyzedItem]:
    payload = ItemCreate(
        kind=kind,
        title="Black Sony headphones",
        user_description="Black Sony headphones with padded ear cups and a silver hinge.",
        category="Electronics",
        zone_id="main-library",
        private_details=private_detail or None,
        attributes=ItemAttributes(brand="Sony", colors=["black"]),
    )
    item = repository.create(payload, uid)
    work_item = IntakeWorkItem.from_report(item, payload, uid, [], None)
    analysis = MockAIClient().analyze_item(item.title, item.user_description, item.category, kind == ItemKind.CASE)
    return work_item, AnalyzedItem(work_item, analysis, [1.0, 0.0], ())


def test_private_interrogation_pass_creates_hashed_code_and_closes_case() -> None:
    """Test private interrogation pass creates hashed code and closes case."""
    items = ItemRepository()
    leads = IntelligenceStore()
    records = WorkflowStore()
    notifications = NotificationService(use_mock_ai=True)
    settings = Settings(use_mock_ai=True)
    lost_work, lost = _report(items, ItemKind.CASE, "claim-owner", "tiny star sticker under the left cushion")
    found_work, found = _report(items, ItemKind.EVIDENCE, "claim-finder")
    for work_item, analyzed in ((lost_work, lost), (found_work, found)):
        leads.register(work_item)
        leads.complete_intake(work_item.item_id, analyzed.intake, analyzed.embedding, [])
    lead, created = leads.add_lead(
        lost,
        found,
        0.92,
        LeadBreakdownSchema(semantic=0.92, visual=None, attributes=0.9, location=None, time=None),
        ["Both reports describe black Sony headphones.", "The Case clue fits the reported item."],
    )
    assert created
    coordinator = CoordinatorAgent(settings, leads, records, items, notifications)
    service = ClaimService(
        leads,
        records,
        VerifierAgent(True, ""),
        coordinator,
        ClaimServiceOptions(items=items),
    )

    started = service.start(lead.id, "claim-owner")
    assert started.status == "pending"
    assert len(started.questions) == EXPECTED_QUESTIONS
    assert "tiny star" not in str(started.model_dump()).casefold()
    assert "grades" not in started.model_dump()
    answers = {question.id: "A tiny star sticker is under the left cushion" for question in started.questions}
    outcome = service.answer(started.id, "claim-owner", AnswerSubmission(answers=answers))

    assert outcome.status == "passed"
    assert outcome.handover is not None
    assert outcome.handover.expires_at > datetime.now(UTC)
    stored = records.handover(outcome.handover.id)
    assert stored is not None
    assert not hasattr(stored, "pickup_code")
    wrong_code = "000000" if outcome.handover.pickup_code != "000000" else "000001"
    with pytest.raises(HandoverError):
        coordinator.confirm_handover(stored.id, wrong_code, "desk-officer")
    confirmed_at = coordinator.confirm_handover(stored.id, outcome.handover.pickup_code, "desk-officer")
    assert confirmed_at.tzinfo is not None
    assert items.karma_for_user("claim-finder") == FINDER_KARMA_REWARD
    assert items.get(lost_work.item_id).status.value == "closed"
    assert items.get(found_work.item_id).status.value == "closed"


def test_finder_cannot_start_interrogation() -> None:
    """Test finder cannot start interrogation."""
    items = ItemRepository()
    leads = IntelligenceStore()
    records = WorkflowStore()
    lost_work, lost = _report(items, ItemKind.CASE, "another-owner", "a private scratch beneath the strap")
    found_work, found = _report(items, ItemKind.EVIDENCE, "finder-user")
    for work_item, analyzed in ((lost_work, lost), (found_work, found)):
        leads.register(work_item)
        leads.complete_intake(work_item.item_id, analyzed.intake, analyzed.embedding, [])
    lead, _ = leads.add_lead(
        lost, found, 0.8,
        LeadBreakdownSchema(semantic=0.8),
        ["Compatible category and item traits.", "The reports are temporally compatible."],
    )
    coordinator = CoordinatorAgent(Settings(use_mock_ai=True), leads, records, items, NotificationService(True))
    service = ClaimService(
        leads,
        records,
        VerifierAgent(True, ""),
        coordinator,
        ClaimServiceOptions(items=items),
    )

    with pytest.raises(ValueError, match="Only the Case owner"):
        service.start(lead.id, "finder-user")
