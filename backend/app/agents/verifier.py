"""Verifier Agent for private-clue questions and answer grading."""

import json
from collections.abc import Sequence

from pydantic import BaseModel, Field
from google.genai import types

from app.agents.prompts import VERIFIER_GRADE_PROMPT, VERIFIER_QUESTIONS_PROMPT
from app.domain.verification import claim_passes, grade_private_answer
from app.schemas.workflow import ClaimGrade, ClaimQuestion
from app.services.gemini_client import GeminiStructuredClient


class QuestionSet(BaseModel):
    """Structured response for the member-facing Interrogation questions."""

    questions: list[str] = Field(min_length=3, max_length=3)


class GradeSet(BaseModel):
    """Structured, private answer grades returned by Gemini."""

    grades: list[ClaimGrade] = Field(min_length=3, max_length=3)


class VerifierAgent:
    """Build questions and grade answers without returning expected clues."""

    def __init__(
        self,
        use_mock_ai: bool,
        model: str,
        threshold: float = 0.7,
        structured_client: GeminiStructuredClient | None = None,
    ) -> None:
        """Initialize VerifierAgent state."""
        self.use_mock_ai = use_mock_ai
        self.model = model
        self.threshold = threshold
        self.structured_client = structured_client

    def questions(
        self,
        item_title: str,
        private_detail: str,
        private_images: Sequence[bytes] = (),
    ) -> list[ClaimQuestion]:
        """Generate three prompts grounded in details known only to the owner."""
        if self.use_mock_ai:
            texts = [
                "What private clue did you record to identify this item?",
                "Describe the mark, contents, or condition that only you would know.",
                "Which specific detail would you share with the desk officer to prove ownership?",
            ]
        else:
            result = self._client().generate(
                f"{VERIFIER_QUESTIONS_PROMPT}\n<private_case_data>"
                f"{json.dumps({'item_title': item_title, 'owner_clues': private_detail})}"
                "</private_case_data>",
                QuestionSet,
                self._image_parts(private_images),
            )
            texts = result.questions
        return [ClaimQuestion(id=f"q{index + 1}", text=text) for index, text in enumerate(texts)]

    def grade(
        self,
        private_detail: str,
        answers: dict[str, str],
        private_images: Sequence[bytes] = (),
    ) -> list[ClaimGrade]:
        """Grade all submitted answers using private details in backend memory."""
        if not self.use_mock_ai:
            content = {"owner_clues": private_detail, "answers": answers}
            result = self._client().generate(
                f"{VERIFIER_GRADE_PROMPT}\n<private_grading_data>"
                f"{json.dumps(content)}"
                "</private_grading_data>",
                GradeSet,
                self._image_parts(private_images),
            )
            return result.grades
        return [
            ClaimGrade(
                question_id=question_id,
                score=grade.score,
                rationale=grade.rationale,
            )
            for question_id, answer in answers.items()
            for grade in [grade_private_answer(answer, private_detail)]
        ]

    def passed(self, grades: list[ClaimGrade]) -> bool:
        """Apply the configured mean threshold and zero-answer guard."""
        return claim_passes([grade.score for grade in grades], self.threshold)

    def _client(self) -> GeminiStructuredClient:
        """Initialize Gemini lazily outside mock mode."""
        if self.structured_client is None:
            self.structured_client = GeminiStructuredClient(self.model)
        return self.structured_client

    @staticmethod
    def _image_parts(images: Sequence[bytes]) -> list[object]:
        """Pass original owner photos only to the backend verifier model."""
        if not images:
            return []
        return [types.Part.from_bytes(data=image, mime_type="image/jpeg") for image in images[:3]]
