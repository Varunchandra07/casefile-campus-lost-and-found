"""Plausibility and proximity rules for reported times."""

from datetime import UTC, datetime, timedelta

EARLY_TOLERANCE = timedelta(hours=2)
MAXIMUM_DELAY = timedelta(days=30)
SCORE_WINDOW = timedelta(days=30)


def _as_utc(value: datetime) -> datetime:
    """Normalize legacy naive datetimes as UTC for deterministic comparisons."""
    return value.replace(tzinfo=UTC) if value.tzinfo is None else value.astimezone(UTC)


def is_time_compatible(
    lost_from: datetime | None,
    lost_to: datetime | None,
    found_at: datetime | None,
) -> bool:
    """Return whether a found report falls inside the allowed loss window."""
    if lost_from is None or lost_to is None or found_at is None:
        return True
    earliest = _as_utc(lost_from) - EARLY_TOLERANCE
    latest = _as_utc(lost_to) + MAXIMUM_DELAY
    found = _as_utc(found_at)
    return earliest <= found <= latest


def time_proximity_score(
    lost_from: datetime | None,
    lost_to: datetime | None,
    found_at: datetime | None,
) -> float | None:
    """Score temporal proximity to the loss-window midpoint over thirty days."""
    if lost_from is None or lost_to is None or found_at is None:
        return None
    midpoint = _as_utc(lost_from) + (_as_utc(lost_to) - _as_utc(lost_from)) / 2
    elapsed = abs((_as_utc(found_at) - midpoint).total_seconds())
    window = SCORE_WINDOW.total_seconds()
    return max(0.0, min(1.0, 1 - elapsed / window))
