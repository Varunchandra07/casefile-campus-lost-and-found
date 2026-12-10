"""Pure domain checks for college email authentication."""


def is_verified_college_email(email: str, verified: bool, domain: str) -> bool:
    """Accept only a verified address whose full domain matches the college."""
    local_part, separator, email_domain = email.strip().rpartition("@")
    allowed_domain = domain.strip().removeprefix("@").casefold()
    return bool(
        verified
        and local_part
        and separator
        and allowed_domain
        and email_domain.casefold() == allowed_domain
    )
