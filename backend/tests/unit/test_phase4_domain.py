"""Tests for phase4 domain."""
from datetime import UTC, datetime, timedelta
import pytest

from app.domain.geo import haversine_km, location_score
from app.domain.scoring import MatchSignals, ScoreWeights, attribute_similarity, score_match
from app.domain.time_window import is_time_compatible, time_proximity_score
from app.schemas.items import ItemAttributes
from app.services.events import AgentEventPublisher

MAX_NEARBY_DISTANCE_KM = 0.1
MIN_NEARBY_LOCATION_SCORE = 0.9
MIN_ATTRIBUTE_SCORE = 0.7
EXPECTED_CASE_EVENTS = 2


def test_location_score_prefers_same_and_nearby_zones() -> None:
    """Test location score prefers same and nearby zones."""
    campus = (37.4219, -122.0840)
    nearby = (37.4224, -122.0840)

    assert location_score("library", None, "library", None) == 1.0
    assert haversine_km(*campus, *nearby) < MAX_NEARBY_DISTANCE_KM
    assert MIN_NEARBY_LOCATION_SCORE < location_score("library", campus, "quad", nearby) <= 1.0
    assert location_score("library", None, "quad", None) is None


def test_time_window_accepts_reasonable_delay_and_scores_midpoint() -> None:
    """Test time window accepts reasonable delay and scores midpoint."""
    start = datetime(2026, 12, 1, tzinfo=UTC)
    end = start + timedelta(hours=4)

    assert is_time_compatible(start, end, start + timedelta(days=2))
    assert not is_time_compatible(start, end, start + timedelta(days=31))
    assert time_proximity_score(start, end, start + timedelta(hours=2)) == 1.0
    assert time_proximity_score(None, end, start) is None


def test_scoring_renormalizes_missing_signals_and_compares_attributes() -> None:
    """Test scoring renormalizes missing signals and compares attributes."""
    attributes = attribute_similarity(
        ItemAttributes(brand="Sony", colors=["black", "silver"]),
        ItemAttributes(brand="sony", colors=["black"]),
    )
    assert attributes is not None and MIN_ATTRIBUTE_SCORE < attributes < 1.0

    result = score_match(
        MatchSignals(semantic=0.8, visual=None, attributes=1.0, location=None, time=None),
        ScoreWeights(),
    )
    assert result.score == pytest.approx((0.8 * 0.4 + 1.0 * 0.2) / 0.6)
    assert result.visual is None


def test_agent_events_are_scoped_to_reporter_and_case() -> None:
    """Test agent events are scoped to reporter and case."""
    events = AgentEventPublisher(use_mock_ai=True)
    events.publish("owner", "case-a", "intake", "completed", "Report prepared.")
    events.publish("other", "case-a", "detective", "completed", "Search complete.")
    events.publish("owner", "case-b", "detective", "completed", "No match yet.")

    assert len(events.list_for_user("owner")) == EXPECTED_CASE_EVENTS
    scoped = events.list_for_user("owner", "case-a")
    assert len(scoped) == 1
    assert scoped[0].detail == "Report prepared."
