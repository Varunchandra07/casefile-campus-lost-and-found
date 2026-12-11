"""Report endpoint authorization and response privacy checks."""

from http import HTTPStatus

from fastapi.testclient import TestClient

from app.main import app
from app.schemas.workflow import AnswerResultResponse


def test_case_creation_never_returns_private_details() -> None:
    """Private ownership clues are accepted but excluded from API output."""
    client = TestClient(app)
    response = client.post(
        "/api/v1/cases",
        headers={"Authorization": "Bearer demo-member"},
        data={
            "title": "Black wireless headphones",
            "user_description": "Black over-ear headphones with a silver hinge.",
            "category": "Electronics",
            "zone_id": "main-library",
            "private_details": "A tiny star sticker under the left cushion.",
        },
    )

    assert response.status_code == HTTPStatus.CREATED
    assert "private_details" not in response.json()
    assert "star sticker" not in response.text


def test_item_list_is_scoped_to_current_reporter() -> None:
    """A different demo identity cannot see another reporter's Cases."""
    client = TestClient(app)
    created = client.post(
        "/api/v1/cases",
        headers={"Authorization": "Bearer demo-member"},
        data={
            "title": "Blue notebook",
            "user_description": "Blue notebook with lined pages and elastic band.",
            "category": "Books & stationery",
            "zone_id": "main-library",
        },
    )
    assert created.status_code == HTTPStatus.CREATED

    response = client.get(
        "/api/v1/me/items", headers={"Authorization": "Bearer demo-desk"}
    )

    assert response.status_code == HTTPStatus.OK
    assert all(item["id"] != created.json()["id"] for item in response.json())


def test_private_item_list_requires_authentication() -> None:
    """Require a Firebase identity before serving the member's private list."""
    response = TestClient(app).get("/api/v1/me/items")

    assert response.status_code == HTTPStatus.UNAUTHORIZED


def test_other_member_cannot_read_private_item_clue() -> None:
    """Keep the owner's verification clue out of another member's response."""
    client = TestClient(app)
    created = client.post(
        "/api/v1/cases",
        headers={"Authorization": "Bearer demo-owner"},
        data={
            "title": "Green umbrella",
            "user_description": "Green umbrella with a wooden curved handle.",
            "category": "Accessories",
            "zone_id": "main-library",
            "private_details": "A small yellow sun sticker on the handle.",
        },
    )

    response = client.get(
        f"/api/v1/items/{created.json()['id']}",
        headers={"Authorization": "Bearer demo-finder"},
    )

    assert response.status_code == HTTPStatus.OK
    assert "private_details" not in response.json()
    assert "yellow sun sticker" not in response.text


def test_answer_response_schema_does_not_serialize_grades() -> None:
    """Expose only a verification result, never individual private grades."""
    response = AnswerResultResponse(
        claim_id="claim-1",
        status="failed",
        attempts_remaining=2,
        message="Review your answers and try again.",
    )

    assert "grades" not in response.model_dump()
    assert "overall_score" not in response.model_dump()
