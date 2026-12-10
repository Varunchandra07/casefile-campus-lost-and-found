"""Secure pickup-code primitives kept separate from request handling."""

import hashlib
import hmac
import secrets


def generate_pickup_code() -> str:
    """Create a six-digit code with a cryptographically secure random source."""
    return f"{secrets.randbelow(1_000_000):06d}"


def hash_pickup_code(code: str, salt: str) -> str:
    """Return a salted SHA-256 digest suitable for persistent storage."""
    return hashlib.sha256(f"{salt}:{code}".encode("utf-8")).hexdigest()


def verify_pickup_code(code: str, salt: str, expected_hash: str) -> bool:
    """Compare a supplied code to its stored digest in constant time."""
    return hmac.compare_digest(hash_pickup_code(code, salt), expected_hash)
