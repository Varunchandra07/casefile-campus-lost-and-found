"""Pure grading rules for private ownership checks."""

import re
from dataclasses import dataclass

STOP_WORDS = {"a", "an", "and", "at", "for", "in", "of", "on", "the", "to", "with"}


@dataclass(frozen=True)
class AnswerGrade:
    """One answer's normalized confidence and short internal rationale."""

    score: float
    rationale: str


def _tokens(value: str) -> set[str]:
    return {token for token in re.findall(r"[a-z0-9]+", value.casefold()) if token not in STOP_WORDS}


def grade_private_answer(answer: str, expected_detail: str) -> AnswerGrade:
    """Grade a private clue leniently for wording while requiring clue overlap."""
    expected = _tokens(expected_detail)
    submitted = _tokens(answer)
    if not expected or not submitted:
        return AnswerGrade(0.0, "No verifiable clue was provided.")
    overlap = expected & submitted
    score = min(1.0, len(overlap) / max(1, len(expected) * 0.65))
    if not overlap:
        return AnswerGrade(0.0, "The response did not match a stored private clue.")
    return AnswerGrade(score, "The response shares distinctive terms with a stored clue.")


def claim_passes(scores: list[float], threshold: float = 0.7) -> bool:
    """Require sufficient mean confidence and no completely wrong answers."""
    return bool(scores) and all(score > 0 for score in scores) and sum(scores) / len(scores) >= threshold
