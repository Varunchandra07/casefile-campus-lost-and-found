"""Background orchestration for Intake and Detective agent steps."""

import asyncio
import logging
import os
from collections.abc import Callable
from dataclasses import dataclass
from typing import cast

from fastapi import BackgroundTasks
from google.adk.runners import Runner
from google.adk.sessions import BaseSessionService, InMemorySessionService
from google.genai import types

from app.agents.adk_workflow import create_intake_detective_workflow
from app.agents.detective import DetectiveAdapters, DetectiveAgent
from app.agents.intake import IntakeAgent, IntakeOutput
from app.agents.tools import CaseFileAgentTools
from app.config import Settings, get_settings
from app.schemas.items import ItemCreate, ItemResponse
from app.services.events import publish_event
from app.services.intelligence_store import IntakeWorkItem, IntelligenceStore
from app.services.redacted_storage import RedactedPhotoStore
from app.services.vector_index import FirestoreVectorIndex
from app.services.zone_registry import ZoneRegistry

logger = logging.getLogger(__name__)


@dataclass(frozen=True)
class OrchestratorAdapters:
    """Optional stores and agent implementations for the report pipeline."""

    store: IntelligenceStore | None = None
    intake_agent: IntakeAgent | None = None
    detective_agent: DetectiveAgent | None = None
    zone_registry: ZoneRegistry | None = None
    photo_store: RedactedPhotoStore | None = None
    vector_index: FirestoreVectorIndex | None = None


class AgentOrchestrator:
    """Queue reports and run privacy-safe Intake then Detective processing."""

    def __init__(
        self,
        settings: Settings,
        adapters: OrchestratorAdapters | None = None,
    ) -> None:
        """Build the report pipeline from settings and optional adapters."""
        adapters = adapters or OrchestratorAdapters()
        self.settings = settings
        self.store = adapters.store or IntelligenceStore()
        self.zone_registry = adapters.zone_registry or ZoneRegistry.from_project_config()
        self.vector_index = adapters.vector_index
        if not settings.use_mock_ai and self.vector_index is None:
            project_id = settings.google_cloud_project or settings.firebase_project_id
            self.vector_index = FirestoreVectorIndex(project_id)
        self.intake_agent = adapters.intake_agent or IntakeAgent(
            use_mock_ai=settings.use_mock_ai,
            model=settings.gemini_model,
            embedding_model=settings.embedding_model,
            embedding_dim=settings.embedding_dim,
        )
        self.detective_agent = adapters.detective_agent or DetectiveAgent(
            self.store,
            settings,
            use_mock_ai=settings.use_mock_ai,
            adapters=DetectiveAdapters(vector_index=self.vector_index),
        )
        self.photo_store = adapters.photo_store or RedactedPhotoStore(settings, settings.use_mock_ai)

    def schedule(
        self,
        background_tasks: BackgroundTasks,
        item: ItemResponse,
        report: ItemCreate,
        reporter_uid: str,
        normalized_images: list[bytes],
    ) -> None:
        """Register safe work data and queue agent processing after the response."""
        work_item = IntakeWorkItem.from_report(
            item,
            report,
            reporter_uid,
            normalized_images,
            self.zone_registry.coordinates(report.zone_id),
        )
        self.store.register(work_item)
        background_tasks.add_task(self.process_report, work_item.item_id)

    async def _run_intake(self, item_id: str) -> None:
        """Execute Intake and save safe analysis before the Detective stage."""
        item = self.store.pending_item(item_id)
        if item is None or self.store.intake_complete(item_id):
            return
        publish_event(item.reporter_uid, item_id, "intake", "started", "The Intake Agent is reviewing the report.")
        try:
            output = await asyncio.to_thread(self.intake_agent.run, item)
            await self._store_intake_output(item_id, output)
            follow_up = " Follow-up questions are ready." if output.result.follow_up_questions else ""
            publish_event(
                item.reporter_uid,
                item_id,
                "intake",
                "completed",
                f"The report is prepared for matching.{follow_up}",
            )
        except Exception:
            logger.exception("Intake processing failed.", extra={"item_id": item_id})
            publish_event(
                item.reporter_uid,
                item_id,
                "intake",
                "failed",
                "The Intake Agent could not finish this report. It remains open for review.",
            )

    async def _store_intake_output(self, item_id: str, output: IntakeOutput) -> None:
        """Persist sanitized Intake data and update optional vector search."""
        for redacted in output.redacted_images:
            self.photo_store.save(redacted)
        self.store.complete_intake(
            item_id,
            output.result,
            output.embedding,
            output.redacted_images,
        )
        self.store.replace_public_attributes(item_id, output.result.attributes)
        if self.vector_index is None:
            return
        analyzed = next(
            record
            for record in self.store.all_analyzed()
            if record.work_item.item_id == item_id
        )
        await asyncio.to_thread(self.vector_index.upsert, analyzed)

    async def _run_detective(self, item_id: str) -> None:
        """Execute matching and save candidate Leads above the configured threshold."""
        item = self.store.pending_item(item_id)
        if item is None or not self.store.intake_complete(item_id):
            return
        if self.store.detective_complete(item_id):
            return
        publish_event(item.reporter_uid, item_id, "detective", "started", "The Detective Agent is checking for compatible Evidence.")
        try:
            leads = await asyncio.to_thread(self.detective_agent.run, item_id)
            publish_event(
                item.reporter_uid,
                item_id,
                "detective",
                "completed",
                f"The search is complete. {len(leads)} possible Lead(s) found.",
            )
        except Exception:
            logger.exception("Detective processing failed.", extra={"item_id": item_id})
            publish_event(
                item.reporter_uid,
                item_id,
                "detective",
                "failed",
                "The Detective Agent could not complete matching. The report remains open.",
            )

    async def _run_adk(self, item_id: str) -> None:
        """Run the ADK dispatch sequence; domain work stays in typed tools."""
        if not os.getenv("GOOGLE_API_KEY") and os.getenv("GEMINI_API_KEY"):
            os.environ["GOOGLE_API_KEY"] = os.environ["GEMINI_API_KEY"]

        tools = CaseFileAgentTools(self)
        workflow = create_intake_detective_workflow(
            self.settings.gemini_model,
            tools.process_intake,
            tools.process_detective,
        )
        create_session_service = cast(Callable[[], BaseSessionService], InMemorySessionService)
        sessions = create_session_service()
        session = await sessions.create_session(
            app_name="casefile",
            user_id=item_id,
        )
        runner = Runner(agent=workflow, app_name="casefile", session_service=sessions)
        message = types.Content(role="user", parts=[types.Part(text=f"item_id={item_id}")])
        async for _ in runner.run_async(
            user_id=item_id,
            session_id=session.id,
            new_message=message,
        ):
            pass

    async def process_report(self, item_id: str) -> None:
        """Process a report through the configured mock or ADK workflow."""
        if self.settings.use_mock_ai:
            await self._run_intake(item_id)
            await self._run_detective(item_id)
            return
        try:
            await self._run_adk(item_id)
        except Exception:
            logger.exception("ADK dispatch failed; completing stages directly.", extra={"item_id": item_id})
            await self._run_intake(item_id)
            await self._run_detective(item_id)


orchestrator = AgentOrchestrator(get_settings())
