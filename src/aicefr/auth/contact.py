"""The two things that make an account a person's (D071): an email and a full name.

The email is how a person signs in, with a password or with Google, and the
key that makes the two one account. It is kept lower case, so "An@x.vn" and
"an@x.vn" are one person. The full name is what a teacher reads in the class
list and the review queue. Neither travels with a recording: a response and an
audit entry carry only the random account id.
"""

from __future__ import annotations

import unicodedata

MAX_EMAIL = 254
MAX_NAME = 80


# Deliberately plain: one @, something before it, a dotted domain after it,
# no spaces. Whether the address really receives mail is Google's to prove
# (`email_verified`); a pattern cannot.
def _plain_email(value: str) -> bool:
    """One @, a non-empty part before it, a dot inside the part after it, no spaces.

    Same answers as the pattern `^[^@\\s]+@[^@\\s]+\\.[^@\\s]+$` it replaces, which
    backtracked on a domain made of many dots (CodeQL py/polynomial-redos).
    """
    if any(c.isspace() for c in value) or value.count("@") != 1:
        return False
    local, domain = value.split("@")
    return bool(local) and "." in domain[1:-1]


# Ten cong khai ma cac module khac goi; cung mot ham.
is_email = _plain_email


def normalize_email(raw: str) -> str:
    """The email as stored, or ValueError worded for the person."""
    value = (raw or "").strip().lower()
    if len(value) > MAX_EMAIL or not _plain_email(value):
        raise ValueError("email không hợp lệ")
    return value


def normalize_name(raw: str) -> str:
    """The full name as stored -- spaces collapsed, NFC -- or ValueError."""
    value = " ".join(unicodedata.normalize("NFC", raw or "").split())
    if not value:
        raise ValueError("hãy nhập họ và tên")
    if len(value) > MAX_NAME:
        raise ValueError(f"họ và tên dài tối đa {MAX_NAME} ký tự")
    if any(unicodedata.category(c).startswith("C") for c in value):
        raise ValueError("họ và tên có ký tự không hợp lệ")
    return value
