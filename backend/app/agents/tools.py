"""Typed ADK function tools for the deterministic report pipeline."""

from typing import TYPE_CHECKING

if TYPE_CHECKING:
    from app.agents.orchestrator import AgentOrchestrator


class CaseFileAgentTools:
    """Expose typed, documented report operations to ADK agents."""

    def __init__(self, orchestrator: "AgentOrchestrator") -> None:
        """Initialize CaseFileAgentTools state."""
        self.orchestrator = orchestrator

    async def process_intake(self, item_id: str) -> dict[str, str]:
        """Run the safe Intake pipeline for a registered CaseFile item id."""
        await self.orchestrator._run_intake(item_id)
        return {"item_id": item_id, "stage": "intake_complete"}

    async def process_detective(self, item_id: str) -> dict[str, str]:
        """Run deterministic candidate filtering and Lead scoring by item id."""
        await self.orchestrator._run_detective(item_id)
        return {"item_id": item_id, "stage": "detective_complete"}
