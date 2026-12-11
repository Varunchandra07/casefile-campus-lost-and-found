"""Request authentication and identity dependencies."""

from dataclasses import dataclass
from typing import Annotated

from fastapi import Depends, Header, HTTPException, status
from firebase_admin import auth, firestore, get_app, initialize_app
from firebase_admin.exceptions import FirebaseError

from app.config import get_settings
from app.domain.auth import is_verified_college_email


@dataclass(frozen=True)
class CurrentUser:
    """Authenticated Firebase user identity and role."""

    uid: str
    role: str = "member"


def _firebase_user(token: str) -> CurrentUser:
    """Validate an ID token using the Admin SDK."""
    try:
        get_app()
    except ValueError:
        initialize_app()
    try:
        claims = auth.verify_id_token(token, check_revoked=True)
    except (ValueError, FirebaseError) as error:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail={"error": {"code": "invalid_token", "message": "Sign in again."}},
        ) from error
    uid = str(claims["uid"])
    settings = get_settings()
    if not is_verified_college_email(
        str(claims.get("email", "")),
        claims.get("email_verified") is True,
        settings.college_email_domain,
    ):
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail=f"Use a verified @{settings.college_email_domain} college account.",
        )
    role = "member"
    try:
        profile = firestore.client().collection("users").document(uid).get()
        data = profile.to_dict() if profile.exists else None
        if data and data.get("role") == "desk":
            role = "desk"
    except FirebaseError as error:
        raise HTTPException(
            status_code=503,
            detail={"error": {"code": "role_lookup_unavailable", "message": "Try again shortly."}},
        ) from error
    return CurrentUser(uid=uid, role=role)


def get_current_user(authorization: str | None = Header(default=None)) -> CurrentUser:
    """Authenticate a request, permitting safe local demo identities."""
    settings = get_settings()
    scheme, _, token = (authorization or "").partition(" ")
    if scheme.lower() != "bearer" or not token:
        raise HTTPException(status_code=401, detail="Bearer token required")
    if settings.demo_auth_enabled and token in {
        "demo-member",
        "demo-owner",
        "demo-finder",
        "demo-desk",
    }:
        role = "desk" if token == "demo-desk" else "member"
        return CurrentUser(uid=token, role=role)
    return _firebase_user(token)


AuthenticatedUser = Annotated[CurrentUser, Depends(get_current_user)]


def get_desk_user(user: AuthenticatedUser) -> CurrentUser:
    """Require a verified desk role for staff-only operations."""
    if user.role != "desk":
        raise HTTPException(status_code=403, detail="Desk Officer access required")
    return user


DeskUser = Annotated[CurrentUser, Depends(get_desk_user)]
