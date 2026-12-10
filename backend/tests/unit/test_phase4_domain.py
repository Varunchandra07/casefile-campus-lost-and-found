from datetime import UTC, datetime, timedelta

from app.domain.geo import haversine_km, location_score
from app.domain.scoring import MatchSignals, ScoreWeights, attribute_similarity, score_match
from app.domain.time_window import is_time_compatible, time_proximity_score
from app.schemas.items import ItemAttributes
from app.services.events import AgentEventPublisher


def test_location_score_prefers_same_and_nearby_zones() -> None:
    campus = (37.4219, -122.0840)
    nearby = (37.4224, -122.0840)

    assert location_score("library", None, "library", None) == 1.0
    assert haversine_km(*campus, *nearby) < 0.1
    assert 0.9 < location_score("library", campus, "quad", nearby) <= 1.0
    assert location_score("library", None, "quad", None) is None


def test_time_window_accepts_reasonable_delay_and_scores_midpoint() -> None:
    start = datetime(2026, 12, 1, tzinfo=UTC)
    end = start + timedelta(hours=4)

    assert is_time_compatible(start, end, start + timedelta(days=2))
    assert not is_time_compatible(start, end, start + timedelta(days=31))
    assert time_proximity_score(start, end, start + timedelta(hours=2)) == 1.0
    assert time_proximity_score(None, end, start) is None


def test_scoring_renormalizes_missing_signals_and_compares_attributes() -> None:
    attributes = attribute_similarity(
        ItemAttributes(brand="Sony", colors=["black", "silver"]),
        ItemAttributes(brand="sony", colors=["black"]),
    )
    assert attributes is not None and 0.7 < attributes < 1.0

    result = score_match(
        MatchSignals(semantic=0.8, visual=None, attributes=1.0, location=None, time=None),
        ScoreWeights(),
    )
    assert result.score == (0.8 * 0.4 + 1.0 * 0.2) / 0.6
    assert result.visual is None


def test_agent_events_are_scoped_to_reporter_and_case() -> None:
    events = AgentEventPublisher(use_mock_ai=True)
    events.publish("owner", "case-a", "intake", "completed", "Report prepared.")
    events.publish("other", "case-a", "detective", "completed", "Search complete.")
    events.publish("owner", "case-b", "detective", "completed", "No match yet.")

    assert len(events.list_for_user("owner")) == 2
    scoped = events.list_for_user("owner", "case-a")
    assert len(scoped) == 1
    assert scoped[0].detail == "Report prepared."
