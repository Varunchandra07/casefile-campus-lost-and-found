"""Safe in-memory image handling for local mock mode."""

from io import BytesIO

from PIL import Image, ImageOps, UnidentifiedImageError


class ImageValidationError(ValueError):
    """Raised when an upload is invalid or cannot be decoded safely."""


class PrivateImageStorage:
    """Store normalized image bytes privately for the current API process."""

    allowed_types: frozenset[str] = frozenset({"image/jpeg", "image/png", "image/webp"})
    max_bytes = 5 * 1024 * 1024
    max_dimension = 1600

    def __init__(self) -> None:
        """Initialize PrivateImageStorage state."""
        self._images: dict[str, list[bytes]] = {}

    def normalize(self, mime_type: str, image_bytes: bytes) -> bytes:
        """Validate, orientation-correct, resize, and strip image metadata."""
        if mime_type not in self.allowed_types:
            raise ImageValidationError("Upload a JPEG, PNG, or WebP image.")
        if not image_bytes or len(image_bytes) > self.max_bytes:
            raise ImageValidationError("Each image must be under 5 MB.")
        try:
            with Image.open(BytesIO(image_bytes)) as source:
                image = ImageOps.exif_transpose(source).convert("RGB")
                image.thumbnail((self.max_dimension, self.max_dimension))
                output = BytesIO()
                image.save(output, format="JPEG", quality=88, optimize=True)
        except (UnidentifiedImageError, OSError) as error:
            raise ImageValidationError("The image could not be read.") from error
        return output.getvalue()

    def add(self, item_id: str, normalized_image: bytes) -> None:
        """Store an already normalized image under a private item key."""
        self._images.setdefault(item_id, []).append(normalized_image)


private_storage = PrivateImageStorage()
