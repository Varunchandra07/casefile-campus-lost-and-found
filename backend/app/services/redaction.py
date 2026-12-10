"""Convert model-detected sensitive regions into blurred image derivatives."""

from io import BytesIO

from PIL import Image, ImageFilter, ImageOps, UnidentifiedImageError

from app.schemas.agents import RedactionBox


class RedactionError(ValueError):
    """Raised when an uploaded image cannot be safely redacted."""


def box_to_pixels(
    box: RedactionBox,
    width: int,
    height: int,
) -> tuple[int, int, int, int]:
    """Convert normalized [ymin, xmin, ymax, xmax] to a clamped pixel box."""
    ymin, xmin, ymax, xmax = box.box_2d
    left = max(0, min(width, round(xmin * width / 1000)))
    top = max(0, min(height, round(ymin * height / 1000)))
    right = max(left + 1, min(width, round(xmax * width / 1000)))
    bottom = max(top + 1, min(height, round(ymax * height / 1000)))
    return left, top, right, bottom


def _blur_region(image: Image.Image, bounds: tuple[int, int, int, int]) -> None:
    """Blur a sensitive crop with enough radius to hide text and faces."""
    left, top, right, bottom = bounds
    pad_x = max(3, (right - left) // 12)
    pad_y = max(3, (bottom - top) // 12)
    expanded = (
        max(0, left - pad_x),
        max(0, top - pad_y),
        min(image.width, right + pad_x),
        min(image.height, bottom + pad_y),
    )
    crop = image.crop(expanded)
    radius = max(18, int(max(crop.size) * 0.08))
    image.paste(crop.filter(ImageFilter.GaussianBlur(radius=radius)), expanded)


def redact_image(image_bytes: bytes, boxes: list[RedactionBox]) -> bytes:
    """Return an orientation-corrected JPEG with each sensitive box blurred."""
    try:
        with Image.open(BytesIO(image_bytes)) as source:
            image = ImageOps.exif_transpose(source).convert("RGB")
    except (UnidentifiedImageError, OSError) as error:
        raise RedactionError("The image could not be read for redaction.") from error
    for box in boxes:
        _blur_region(image, box_to_pixels(box, image.width, image.height))
    output = BytesIO()
    image.save(output, format="JPEG", quality=88, optimize=True)
    return output.getvalue()
