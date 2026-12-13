"""Email check of D071 (aicefr.auth.contact): what passes, what is refused, and that a
long hostile address is answered at once (CodeQL py/polynomial-redos)."""

from __future__ import annotations

import time

import pytest

from aicefr.auth import contact

pytestmark = pytest.mark.unit


@pytest.mark.parametrize(
    ("raw", "stored"),
    [
        (" An@Truong.Edu.VN ", "an@truong.edu.vn"),
        ("a.b+c@x.vn", "a.b+c@x.vn"),
        ("a@b.c.d", "a@b.c.d"),
        ("a@x..vn", "a@x..vn"),
    ],
)
def test_a_plain_email_is_kept_lower_case(raw: str, stored: str) -> None:
    assert contact.normalize_email(raw) == stored


@pytest.mark.parametrize(
    "raw",
    ["", "khong-phai-email", "a@b", "@x.vn", "a@.vn", "a@x.", "a@@x.vn", "a@x@y.vn", "a b@x.vn"],
)
def test_what_is_not_an_email_is_refused(raw: str) -> None:
    with pytest.raises(ValueError, match="email không hợp lệ"):
        contact.normalize_email(raw)


def test_a_hostile_address_is_checked_in_linear_time() -> None:
    # "!@!." then "!." many times: the shape CodeQL names. The old pattern took
    # seconds here (quadratic backtracking); the check must not.
    raw = "!@!." + "!." * 20_000 + " "
    started = time.perf_counter()
    assert not contact.is_email(raw)
    assert time.perf_counter() - started < 0.5
