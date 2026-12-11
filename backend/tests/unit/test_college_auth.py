"""Tests for college auth."""
import pytest

from app.domain.auth import is_verified_college_email


@pytest.mark.parametrize(
    ("email", "verified", "domain", "expected"),
    [
        ("student@smru.in", True, "smru.in", True),
        ("STUDENT@SMRU.IN", True, "smru.in", True),
        ("student@smru.in.attacker.test", True, "smru.in", False),
        ("student@personal.test", True, "smru.in", False),
        ("student@smru.in", False, "smru.in", False),
        ("missing-domain", True, "smru.in", False),
    ],
)
def test_only_verified_college_addresses_are_accepted(
    email: str, verified: bool, domain: str, expected: bool
) -> None:
    """Test only verified college addresses are accepted."""
    assert is_verified_college_email(email, verified, domain) is expected

