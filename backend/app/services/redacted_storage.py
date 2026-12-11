"""Store only redacted JPEG derivatives in the configured public bucket."""

import logging
from collections.abc import Callable
from importlib import import_module
from threading import RLock
from typing import Protocol, cast
from uuid import uuid4

from app.config import Settings

logger = logging.getLogger(__name__)


class _Blob(Protocol):
    """Storage blob operations used for redacted images."""

    @property
    def public_url(self) -> str: ...

    def upload_from_string(self, data: bytes, content_type: str) -> None: ...

    def make_public(self) -> None: ...


class _Bucket(Protocol):
    """Bucket interface used by the photo publisher."""

    def blob(self, object_name: str) -> _Blob: ...


class _StorageClient(Protocol):
    """Client interface used to publish one redacted image."""

    def bucket(self, name: str) -> _Bucket: ...


class RedactedPhotoStore:
    """Keep mock derivatives private in memory or publish them to GCS."""

    def __init__(self, settings: Settings, use_mock_ai: bool) -> None:
        """Initialize RedactedPhotoStore state."""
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
        storage_sdk = import_module("google.cloud.storage")
        client_factory = cast(Callable[[], _StorageClient], vars(storage_sdk)["Client"])
        client = client_factory()
        blob = client.bucket(self.settings.public_bucket).blob(object_name)
        blob.upload_from_string(image_bytes, content_type="image/jpeg")
        blob.make_public()
        logger.info("Published redacted CaseFile image.", extra={"object_name": object_name})
        return blob.public_url
