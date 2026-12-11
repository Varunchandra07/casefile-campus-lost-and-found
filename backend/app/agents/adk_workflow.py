"""Google ADK SequentialAgent workflow for Intake then Detective."""

from collections.abc import Awaitable, Callable
from google.adk.agents import LlmAgent, SequentialAgent

from app.agents.prompts import ADK_DETECTIVE_DISPATCH_PROMPT, ADK_INTAKE_DISPATCH_PROMPT


def create_intake_detective_workflow(
    model: str,
    intake_tool: Callable[[str], Awaitable[dict[str, str]]],
    detective_tool: Callable[[str], Awaitable[dict[str, str]]],
) -> SequentialAgent:
    """Create the ADK dispatch pipeline for a new item report."""
    intake = LlmAgent(
        name="intake_agent",
        model=model,
        instruction=ADK_INTAKE_DISPATCH_PROMPT,
        tools=[intake_tool],
    )
    detective = LlmAgent(
        name="detective_agent",
        model=model,
        instruction=ADK_DETECTIVE_DISPATCH_PROMPT,
        tools=[detective_tool],
    )
    return SequentialAgent(
        name="casefile_intake_detective",
        sub_agents=[intake, detective],
    )
