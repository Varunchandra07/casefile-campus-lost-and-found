"""Tests for phase5 verification."""
from app.domain.pickup_code import hash_pickup_code, verify_pickup_code
from app.domain.verification import claim_passes, grade_private_answer


def test_verification_requires_fact_overlap_and_no_zero_answer() -> None:
    """Test verification requires fact overlap and no zero answer."""
    correct = grade_private_answer("A tiny star sticker under the left cushion", "tiny star sticker under left cushion")
    wrong = grade_private_answer("It was a blue backpack", "tiny star sticker under left cushion")

    assert correct.score == 1.0
    assert wrong.score == 0.0
    assert claim_passes([0.8, 0.75, 0.9])
    assert not claim_passes([1.0, 1.0, 0.0])
    assert not claim_passes([0.5, 0.6, 0.7])


def test_pickup_code_digest_is_salted_and_constant_time_verifiable() -> None:
    """Test pickup code digest is salted and constant time verifiable."""
    code = "084291"
    first = hash_pickup_code(code, "salt-one")
    second = hash_pickup_code(code, "salt-two")

    assert first != second
    assert verify_pickup_code(code, "salt-one", first)
    assert not verify_pickup_code("000000", "salt-one", first)
