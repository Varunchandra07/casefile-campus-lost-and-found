"""Configured claim services shared by the FastAPI request handlers."""

from app.agents.coordinator import CoordinatorAgent
from app.agents.orchestrator import orchestrator
from app.agents.verifier import VerifierAgent
from app.config import get_settings
from app.services.claim_service import ClaimService, ClaimServiceOptions
from app.services.intelligence_store import IntelligenceStore
from app.services.notifier import notification_service
from app.services.repository import ItemRepository, repository
from app.services.workflow_store import WorkflowStore

settings = get_settings()
workflow_store = WorkflowStore()


def create_claim_service(
    leads: IntelligenceStore,
    records: WorkflowStore,
    items: ItemRepository = repository,
) -> ClaimService:
    """Build a workflow service with shared mock or Gemini agent adapters."""
    coordinator = CoordinatorAgent(settings, leads, records, items, notification_service)
    verifier = VerifierAgent(
        settings.use_mock_ai,
        settings.gemini_model,
        settings.verification_threshold,
    )
    return ClaimService(
        leads,
        records,
        verifier,
        coordinator,
        ClaimServiceOptions(items=items, max_attempts=settings.max_claim_attempts),
    )


claim_service = create_claim_service(orchestrator.store, workflow_store)
