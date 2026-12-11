"""Deterministic analysis and visual-comparison clients for local demos."""

import re
from io import BytesIO
from collections.abc import Sequence

from PIL import Image
from pydantic import BaseModel, Field

from app.schemas.agents import IntakeResult
from app.schemas.items import ItemAttributes

MIN_LOST_DESCRIPTION_LENGTH = 24
MIN_MATCH_REASON_COUNT = 2


class VisualComparison(BaseModel):
    """Validated visual score and reasons for a pair of item images."""

    score: float = Field(ge=0, le=1)
    reasons: list[str] = Field(min_length=2, max_length=4)


class LeadReasonOutput(BaseModel):
    """Validated explanations for a deterministic match score."""

    reasons: list[str] = Field(min_length=2, max_length=4)


def _public_text(value: str) -> str:
    """Remove common contact details before demo text enters a public summary."""
    without_email = re.sub(r"[\w.+-]+@[\w.-]+\.[A-Za-z]{2,}", "private detail", value)
    return re.sub(r"\b(?:\+?\d[\d ()-]{7,}\d)\b", "private detail", without_email)


def _find_attributes(title: str, description: str) -> ItemAttributes:
    """Extract stable public traits from common item-report language."""
    text = f"{title} {description}".casefold()
    colors = [
        color for color in ("black", "white", "blue", "red", "green", "silver", "gray", "grey", "brown", "navy")
        if re.search(rf"\b{color}\b", text)
    ]
    brands = ("Sony", "JBL", "Apple", "Samsung", "Bose", "Nike", "Adidas")
    brand = next((name for name in brands if name.casefold() in text), None)
    return ItemAttributes(brand=brand, colors=colors)


class MockAIClient:
    """Implement safe, predictable agent responses without network access."""

    def analyze_item(
        self,
        title: str,
        description: str,
        category: str,
        is_lost: bool,
    ) -> IntakeResult:
        """Create public attributes and a neutral description for an item."""
        attributes = _find_attributes(title, description)
        parts = [title.strip(), category.strip()]
        if attributes.brand:
            parts.append(attributes.brand)
        parts.extend(attributes.colors)
        public_description = _public_text(" ".join(parts))[:500]
        follow_up = []
        if is_lost and len(description.strip()) < MIN_LOST_DESCRIPTION_LENGTH:
            follow_up.append("What small mark or feature would help distinguish it?")
        return IntakeResult(
            attributes=attributes,
            public_description=public_description,
            redaction_boxes=[],
            follow_up_questions=follow_up,
        )

    @staticmethod
    def _histogram(image_bytes: bytes) -> list[int]:
        """Read a normalized RGB image and return its color histogram."""
        with Image.open(BytesIO(image_bytes)) as source:
            return source.convert("RGB").histogram()

    def compare_images(self, first: bytes, second: bytes) -> VisualComparison:
        """Compare global color histograms for a deterministic visual demo score."""
        left, right = self._histogram(first), self._histogram(second)
        dot = sum(a * b for a, b in zip(left, right, strict=True))
        norm_left = sum(value * value for value in left) ** 0.5
        norm_right = sum(value * value for value in right) ** 0.5
        score = dot / (norm_left * norm_right) if norm_left and norm_right else 0.0
        return VisualComparison(
            score=max(0.0, min(1.0, score)),
            reasons=["The overall color palette is similar.", "The image regions show a comparable color distribution."],
        )

    @staticmethod
    def explain_match(
        shared_details: Sequence[str],
        same_zone: bool,
        time_compatible: bool,
    ) -> LeadReasonOutput:
        """Write concise evidence-based reasons without private details."""
        reasons = list(shared_details[:2])
        if same_zone:
            reasons.append("Both reports point to the same campus zone.")
        if time_compatible:
            reasons.append("The found time fits the reported loss window.")
        while len(reasons) < MIN_MATCH_REASON_COUNT:
            reasons.append("The two reports have a compatible item category.")
        return LeadReasonOutput(reasons=reasons[:4])
