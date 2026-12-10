"""Geographic distance and proximity calculations."""

from math import asin, cos, radians, sin, sqrt

EARTH_RADIUS_KM = 6371.0088
MATCH_RADIUS_KM = 1.5


def haversine_km(
    latitude_a: float,
    longitude_a: float,
    latitude_b: float,
    longitude_b: float,
) -> float:
    """Return great-circle distance between two WGS84 points in kilometres."""
    lat_a, lat_b = radians(latitude_a), radians(latitude_b)
    delta_lat = lat_b - lat_a
    delta_lon = radians(longitude_b - longitude_a)
    value = sin(delta_lat / 2) ** 2 + cos(lat_a) * cos(lat_b) * sin(delta_lon / 2) ** 2
    return 2 * EARTH_RADIUS_KM * asin(sqrt(min(1.0, value)))


def location_score(
    zone_a: str,
    point_a: tuple[float, float] | None,
    zone_b: str,
    point_b: tuple[float, float] | None,
) -> float | None:
    """Score proximity, returning None when neither zone nor coordinates help."""
    if zone_a == zone_b:
        return 1.0
    if point_a is None or point_b is None:
        return None
    distance = haversine_km(*point_a, *point_b)
    return max(0.0, min(1.0, 1 - distance / MATCH_RADIUS_KM))
