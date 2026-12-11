"""Tests for phase4 redaction."""
from io import BytesIO

import pytest
from PIL import Image

from app.schemas.agents import RedactionBox
from app.services.redaction import RedactionError, box_to_pixels, redact_image


def _jpeg() -> bytes:
    output = BytesIO()
    Image.new("RGB", (120, 80), "white").save(output, format="JPEG")
    return output.getvalue()


def test_redaction_box_maps_normalized_coordinates_and_outputs_jpeg() -> None:
    """Test redaction box maps normalized coordinates and outputs jpeg."""
    box = RedactionBox(box_2d=[250, 200, 750, 800], label="id_card")

    assert box_to_pixels(box, 120, 80) == (24, 20, 96, 60)
    result = redact_image(_jpeg(), [box])
    with Image.open(BytesIO(result)) as image:
        assert image.format == "JPEG"
        assert image.size == (120, 80)


def test_redaction_rejects_unreadable_image() -> None:
    """Test redaction rejects unreadable image."""
    with pytest.raises(RedactionError):
        redact_image(b"not an image", [])
