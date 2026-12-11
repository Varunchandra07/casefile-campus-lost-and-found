"""Resolve submitted campus zones to configured geographic coordinates."""

import json
import re
from pathlib import Path
from typing import cast


def _normalize(value: str) -> str:
    """Create a stable text key for zone id and name comparisons."""
    return re.sub(r"[^a-z0-9]+", "-", value.casefold()).strip("-")


class ZoneRegistry:
    """Map configured zone identifiers and labels to campus coordinates."""

    def __init__(self, zones: list[dict[str, object]]) -> None:
        """Initialize ZoneRegistry state."""
        self._zones = zones

    @classmethod
    def from_project_config(cls) -> "ZoneRegistry":
        """Load campus zone data from the repository's JSON configuration."""
        project_root = Path(__file__).resolve().parents[3]
        path = project_root / "config" / "campus_zones.json"
        data = json.loads(path.read_text(encoding="utf-8"))
        if not isinstance(data, list):
            raise ValueError("Campus zone configuration must be a list.")
        return cls(cast(list[dict[str, object]], data))

    def coordinates(self, zone_id: str) -> tuple[float, float] | None:
        """Resolve a zone id or its campus-building slug to lat/lng."""
        zone_key = _normalize(zone_id)
        for zone in self._zones:
            zone_id_value = str(zone.get("id", ""))
            name = str(zone.get("name", ""))
            building = str(zone.get("building", ""))
            if zone_key not in {_normalize(zone_id_value), _normalize(name)} and zone_key != _normalize(building):
                continue
            latitude, longitude = zone.get("lat"), zone.get("lng")
            if isinstance(latitude, (int, float)) and isinstance(longitude, (int, float)):
                return float(latitude), float(longitude)
        return None
