"""Detective Agent: candidate retrieval, scoring, and Lead generation."""

import json
from dataclasses import dataclass

from google.genai import types

from app.agents.prompts import LEAD_REASON_PROMPT, VISUAL_MATCH_PROMPT
from app.config import Settings
from app.domain.geo import location_score
from app.domain.scoring import MatchSignals, ScoreWeights, attribute_similarity, cosine_similarity, score_match
from app.domain.time_window import is_time_compatible, time_proximity_score
from app.schemas.agents import LeadBreakdownSchema, LeadRecord
from app.services.events import publish_event
from app.services.gemini_client import GeminiStructuredClient
from app.services.intelligence_store import AnalyzedItem, IntelligenceStore
from app.services.mock_ai import LeadReasonOutput, MockAIClient, VisualComparison
from app.services.vector_index import FirestoreVectorIndex

VISUAL_CANDIDATE_LIMIT = 5


@dataclass(frozen=True)
class ScoredCandidate:
    """Candidate and first-pass semantic score used for top-five vision checks."""

    candidate: AnalyzedItem
    semantic: float


@dataclass(frozen=True)
class DetectiveAdapters:
    """Optional model and retrieval adapters injected into the Detective."""

    structured_client: GeminiStructuredClient | None = None
    mock_client: MockAIClient | None = None
    vector_index: FirestoreVectorIndex | None = None


class DetectiveAgent:
    """Retrieve and rank likely opposite-kind reports using deterministic rules."""

    def __init__(
        self,
        store: IntelligenceStore,
        settings: Settings,
        use_mock_ai: bool,
        adapters: DetectiveAdapters | None = None,
    ) -> None:
        """Initialize scoring and matching with the selected adapters."""
        adapters = adapters or DetectiveAdapters()
        self.store = store
        self.settings = settings
        self.use_mock_ai = use_mock_ai
        self.structured_client = adapters.structured_client
        self.mock_client = adapters.mock_client or MockAIClient()
        self.vector_index = adapters.vector_index
        self.weights = ScoreWeights(
            semantic=settings.semantic_weight,
            visual=settings.visual_weight,
            attributes=settings.attributes_weight,
            location=settings.location_weight,
            time=settings.time_weight,
        )

    @staticmethod
    def _opposite_kind(left: str, right: str) -> bool:
        """Keep candidate retrieval limited to a Case/Evidence pair."""
        return {left, right} == {"lost", "found"}

    @staticmethod
    def _category_compatible(left: str, right: str) -> bool:
        """Require compatible broad categories before expensive comparisons."""
        return left.casefold() == right.casefold() or "other" in {left.casefold(), right.casefold()}

    @staticmethod
    def _loss_and_find(
        current: AnalyzedItem,
        candidate: AnalyzedItem,
    ) -> tuple[AnalyzedItem, AnalyzedItem]:
        """Return a stable lost-first pair independent of the report direction."""
        return (current, candidate) if current.work_item.kind == "lost" else (candidate, current)

    def _compatible_candidates(self, current: AnalyzedItem) -> list[ScoredCandidate]:
        """Filter status, category, and timing before semantic ranking."""
        results: list[ScoredCandidate] = []
        candidates = self.store.all_analyzed()
        if self.vector_index is not None:
            nearest_ids = self.vector_index.nearest_item_ids(current.embedding, limit=50)
            candidates = [candidate for candidate in candidates if candidate.work_item.item_id in nearest_ids]
        for candidate in candidates:
            first, second = current.work_item, candidate.work_item
            if first.item_id == second.item_id or not self._opposite_kind(first.kind, second.kind):
                continue
            if not self._category_compatible(first.category, second.category):
                continue
            lost, found = self._loss_and_find(current, candidate)
            if not is_time_compatible(lost.work_item.lost_from, lost.work_item.lost_to, found.work_item.found_at):
                continue
            results.append(ScoredCandidate(candidate, cosine_similarity(current.embedding, candidate.embedding)))
        return sorted(results, key=lambda match: match.semantic, reverse=True)[:50]

    def _visual(self, current: AnalyzedItem, candidate: AnalyzedItem) -> VisualComparison | None:
        """Compare redacted photos only for the top candidates with images."""
        if not current.redacted_images or not candidate.redacted_images:
            return None
        if self.use_mock_ai:
            return self.mock_client.compare_images(current.redacted_images[0], candidate.redacted_images[0])
        if self.structured_client is None:
            self.structured_client = GeminiStructuredClient(self.settings.gemini_model)
        parts = [
            types.Part.from_bytes(data=current.redacted_images[0], mime_type="image/jpeg"),
            types.Part.from_bytes(data=candidate.redacted_images[0], mime_type="image/jpeg"),
        ]
        return self.structured_client.generate(VISUAL_MATCH_PROMPT, VisualComparison, parts)

    def _reasons(
        self,
        lost: AnalyzedItem,
        found: AnalyzedItem,
        breakdown: LeadBreakdownSchema,
        visual: VisualComparison | None,
    ) -> list[str]:
        """Generate evidence-based explanations from only public report data."""
        shared = self._shared_attribute_reasons(lost, found)
        same_zone = lost.work_item.zone_id == found.work_item.zone_id
        compatible_time = breakdown.time is not None and breakdown.time > 0
        if self.use_mock_ai:
            return self.mock_client.explain_match(shared, same_zone, compatible_time).reasons
        if self.structured_client is None:
            self.structured_client = GeminiStructuredClient(self.settings.gemini_model)
        content = {
            "lost_description": lost.intake.public_description,
            "found_description": found.intake.public_description,
            "score_breakdown": breakdown.model_dump(mode="json"),
            "visual_reasons": visual.reasons if visual else [],
        }
        result = self.structured_client.generate(
            f"{LEAD_REASON_PROMPT}\n<report_data>\n{json.dumps(content)}\n</report_data>",
            LeadReasonOutput,
        )
        return result.reasons

    @staticmethod
    def _shared_attribute_reasons(
        lost: AnalyzedItem, found: AnalyzedItem
    ) -> list[str]:
        """Describe public brand and color details shared by both reports."""
        lost_attrs, found_attrs = lost.intake.attributes, found.intake.attributes
        reasons = []
        if lost_attrs.brand and lost_attrs.brand.casefold() == (found_attrs.brand or "").casefold():
            reasons.append(f"Both descriptions name {lost_attrs.brand}.")
        common_colors = sorted(
            {value.casefold() for value in lost_attrs.colors}
            & {value.casefold() for value in found_attrs.colors}
        )
        if common_colors:
            reasons.append(f"Both items are described as {', '.join(common_colors[:2])}.")
        return reasons

    def _score(
        self,
        current: AnalyzedItem,
        candidate: AnalyzedItem,
        visual: VisualComparison | None,
    ) -> tuple[float, LeadBreakdownSchema]:
        """Compute a normalized score while omitting unavailable signals."""
        lost, found = self._loss_and_find(current, candidate)
        attributes = attribute_similarity(current.intake.attributes, candidate.intake.attributes)
        location = location_score(
            current.work_item.zone_id,
            current.work_item.zone_point,
            candidate.work_item.zone_id,
            candidate.work_item.zone_point,
        )
        time_score = time_proximity_score(
            lost.work_item.lost_from,
            lost.work_item.lost_to,
            found.work_item.found_at,
        )
        result = score_match(
            MatchSignals(
                semantic=cosine_similarity(current.embedding, candidate.embedding),
                visual=visual.score if visual else None,
                attributes=attributes,
                location=location,
                time=time_score,
            ),
            self.weights,
        )
        breakdown = LeadBreakdownSchema(
            semantic=result.semantic,
            visual=result.visual,
            attributes=result.attributes,
            location=result.location,
            time=result.time,
        )
        return result.score, breakdown

    def run(self, item_id: str) -> list[LeadRecord]:
        """Retrieve nearest candidates, score them, and persist threshold Leads."""
        current = next((item for item in self.store.all_analyzed() if item.work_item.item_id == item_id), None)
        if current is None:
            return []
        candidates = self._compatible_candidates(current)
        leads: list[LeadRecord] = []
        for index, match in enumerate(candidates):
            visual = (
                self._visual(current, match.candidate)
                if index < VISUAL_CANDIDATE_LIMIT
                else None
            )
            score, breakdown = self._score(current, match.candidate, visual)
            if score < self.settings.lead_threshold:
                continue
            lost, found = self._loss_and_find(current, match.candidate)
            reasons = self._reasons(lost, found, breakdown, visual)
            lead, created = self.store.add_lead(lost, found, score, breakdown, reasons)
            leads.append(lead)
            if created:
                self._publish_lead_events(lead)
        self.store.mark_detective_complete(item_id)
        return leads

    def _publish_lead_events(self, lead: LeadRecord) -> None:
        """Notify both participating reporters through their private notebooks."""
        detail = f"A possible match was found with {lead.score:.0%} confidence."
        publish_event(lead.owner_uid, lead.lost_item_id, "detective", "lead_created", detail)
        publish_event(lead.finder_uid, lead.found_item_id, "detective", "lead_created", detail)
        if lead.score >= self.settings.strong_lead_threshold:
            publish_event(lead.owner_uid, lead.lost_item_id, "detective", "strong_lead", detail)
