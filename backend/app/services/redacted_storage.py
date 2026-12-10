"""Store only redacted JPEG derivatives in the configured public bucket."""

import logging
from threading import RLock
from uuid import uuid4

from app.config import Settings

logger = logging.getLogger(__name__)


class RedactedPhotoStore:
    """Keep mock derivatives private in memory or publish them to GCS."""

    def __init__(self, settings: Settings, use_mock_ai: bool) -> None:
        self.settings = settings
        self.use_mock_ai = use_mock_ai
        self._mock_images: dict[str, bytes] = {}
        self._lock = RLock()

    def save(self, image_bytes: bytes) -> str:
        """Save a redacted JPEG using a random object name."""
        object_name = f"{uuid4()}.jpg"
        if self.use_mock_ai:
            with self._lock:
                self._mock_images[object_name] = image_bytes
            return f"memory://redacted/{object_name}"
        if not self.settings.public_bucket:
            raise RuntimeError("PUBLIC_BUCKET is required outside mock mode.")
        from google.cloud import storage

        blob = storage.Client().bucket(self.settings.public_bucket).blob(object_name)
        blob.upload_from_string(image_bytes, content_type="image/jpeg")
        blob.make_public()
        logger.info("Published redacted CaseFile image.", extra={"object_name": object_name})
        return blob.public_url
