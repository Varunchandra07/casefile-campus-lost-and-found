"""Deterministic match scoring and attribute comparison."""

from dataclasses import dataclass
from math import sqrt

from app.schemas.items import ItemAttributes


@dataclass(frozen=True)
class ScoreWeights:
    """Configured contribution of each available match signal."""

    semantic: float = 0.40
    visual: float = 0.15
    attributes: float = 0.20
    location: float = 0.15
    time: float = 0.10


@dataclass(frozen=True)
class MatchSignals:
    """Normalized signal values; missing evidence is represented by None."""

    semantic: float
    visual: float | None
    attributes: float | None
    location: float | None
    time: float | None


@dataclass(frozen=True)
class ScoreBreakdown:
    """Final normalized score and the signals that contributed to it."""

    score: float
    semantic: float
    visual: float | None
    attributes: float | None
    location: float | None
    time: float | None


def _clamp(value: float) -> float:
    """Keep model and derived scores within the documented zero-to-one range."""
    return max(0.0, min(1.0, value))


def cosine_similarity(left: list[float], right: list[float]) -> float:
    """Return cosine similarity, mapped to zero-to-one for match scoring."""
    if len(left) != len(right) or not left:
        return 0.0
    dot = sum(first * second for first, second in zip(left, right, strict=True))
    norm_left = sqrt(sum(value * value for value in left))
    norm_right = sqrt(sum(value * value for value in right))
    if norm_left == 0 or norm_right == 0:
        return 0.0
    cosine = dot / (norm_left * norm_right)
    return _clamp((cosine + 1) / 2)


def _jaccard(left: set[str], right: set[str]) -> float:
    """Return set overlap, treating two empty sets as unavailable evidence."""
    if not left or not right:
        return 0.0
    return len(left & right) / len(left | right)


def _attribute_comparisons(
    left: ItemAttributes, right: ItemAttributes
) -> list[tuple[float, float]]:
    """Collect available weighted comparisons for public item attributes."""
    comparisons = [
        (float(first.casefold() == second.casefold()), weight)
        for first, second, weight in (
            (left.brand, right.brand, 0.35),
            (left.model, right.model, 0.25),
            (left.visible_text, right.visible_text, 0.10),
        )
        if first and second
    ]
    if left.colors and right.colors:
        colors_a = {color.casefold() for color in left.colors}
        colors_b = {color.casefold() for color in right.colors}
        comparisons.append((_jaccard(colors_a, colors_b), 0.30))
    return comparisons


def attribute_similarity(left: ItemAttributes, right: ItemAttributes) -> float | None:
    """Compare safe public brand, model, color, and visible-text attributes."""
    comparisons = _attribute_comparisons(left, right)
    if not comparisons:
        return None
    weighted = sum(value * weight for value, weight in comparisons)
    return _clamp(weighted / sum(weight for _, weight in comparisons))


def score_match(signals: MatchSignals, weights: ScoreWeights) -> ScoreBreakdown:
    """Combine available signals and renormalize around missing evidence."""
    weighted_values = [
        (signals.semantic, weights.semantic),
        (signals.visual, weights.visual),
        (signals.attributes, weights.attributes),
        (signals.location, weights.location),
        (signals.time, weights.time),
    ]
    available = [(value, weight) for value, weight in weighted_values if value is not None]
    total_weight = sum(weight for _, weight in available)
    score = (
        sum(_clamp(value) * weight for value, weight in available) / total_weight
        if total_weight > 0
        else 0.0
    )
    return ScoreBreakdown(
        score=_clamp(score),
        semantic=_clamp(signals.semantic),
        visual=None if signals.visual is None else _clamp(signals.visual),
        attributes=None if signals.attributes is None else _clamp(signals.attributes),
        location=None if signals.location is None else _clamp(signals.location),
        time=None if signals.time is None else _clamp(signals.time),
    )
