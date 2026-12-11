from typing import Any

def verify_id_token(
    id_token: str,
    check_revoked: bool = ...,
    clock_skew_seconds: int = ...,
) -> dict[str, Any]: ...
