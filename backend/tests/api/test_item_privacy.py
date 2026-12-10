"""Report endpoint authorization and response privacy checks."""

from fastapi.testclient import TestClient

from app.main import app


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

    assert response.status_code == 201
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
    assert created.status_code == 201

    response = client.get(
        "/api/v1/me/items", headers={"Authorization": "Bearer demo-desk"}
    )

    assert response.status_code == 200
    assert all(item["id"] != created.json()["id"] for item in response.json())
