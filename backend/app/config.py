"""Environment-backed settings for the CaseFile API."""

from functools import lru_cache

from pydantic import Field
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    """Validated configuration; secrets are supplied by the environment."""

    model_config = SettingsConfigDict(env_file=".env", extra="ignore")

    app_env: str = "development"
    frontend_origin: str = "http://localhost:3000"
    use_mock_ai: bool = True
    gemini_model: str = ""
    embedding_model: str = ""
    embedding_dim: int = Field(default=768, ge=1)
    semantic_weight: float = Field(default=0.40, ge=0, le=1)
    visual_weight: float = Field(default=0.15, ge=0, le=1)
    attributes_weight: float = Field(default=0.20, ge=0, le=1)
    location_weight: float = Field(default=0.15, ge=0, le=1)
    time_weight: float = Field(default=0.10, ge=0, le=1)
    lead_threshold: float = Field(default=0.55, ge=0, le=1)
    strong_lead_threshold: float = Field(default=0.70, ge=0, le=1)
    verification_threshold: float = Field(default=0.70, ge=0, le=1)
    max_claim_attempts: int = Field(default=3, ge=1, le=3)
    handover_valid_hours: int = Field(default=48, ge=1, le=168)
    college_email_domain: str = "smru.in"
    assistant_use_mock_ai: bool = True
    assistant_google_search_enabled: bool = True
    assistant_requests_per_hour: int = Field(default=5, ge=1, le=30)
    private_bucket: str = ""
    public_bucket: str = ""
    firebase_project_id: str = ""
    google_cloud_project: str = ""

    @property
    def demo_auth_enabled(self) -> bool:
        """Allow explicit demo identities only in local mock mode."""
        return self.app_env == "development" and self.use_mock_ai


@lru_cache
def get_settings() -> Settings:
    """Return a cached settings instance for dependency injection."""
    return Settings()
