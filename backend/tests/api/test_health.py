"""Health endpoint contract tests."""

from fastapi.testclient import TestClient

from app.main import app


def test_health_endpoint_returns_service_status() -> None:
    """The health endpoint responds without requiring cloud credentials."""
    client = TestClient(app)

    response = client.get("/api/v1/health")

    assert response.status_code == HTTPStatus.OK
    assert response.json() == {"status": "ok", "service": "casefile-api"}
from http import HTTPStatus
