"""Layer 1 -- UNIT: the email check of D071 without a regular expression.

`normalize_email` used the pattern `^[^@\\s]+@[^@\\s]+\\.[^@\\s]+$`, which CodeQL
flags as polynomial backtracking (py/polynomial-redos) on a domain of many dots.
The hand check that replaces it must give the same answer for every string, so
the old pattern is kept here as the reference and compared on every short string
over an alphabet of the characters that matter.
"""

from __future__ import annotations

import itertools
import re
import time

import pytest

from aicefr.auth import contact

pytestmark = pytest.mark.unit

OLD_PATTERN = re.compile(r"^[^@\s]+@[^@\s]+\.[^@\s]+$")
ALPHABET = ("a", ".", "@", " ", "\t", " ")


def test_the_hand_check_answers_like_the_old_pattern_on_every_short_string():
    for length in range(7):
        for chars in itertools.product(ALPHABET, repeat=length):
            value = "".join(chars)
            assert contact._plain_email(value) == bool(OLD_PATTERN.match(value)), repr(value)


@pytest.mark.parametrize(
    "raw, stored",
    [("  An@X.vn ", "an@x.vn"), ("a.b@c.d.e", "a.b@c.d.e"), ("a@b.c.", "a@b.c.")],
)
def test_valid_emails_are_kept_lower_case(raw, stored):
    assert contact.normalize_email(raw) == stored


@pytest.mark.parametrize("raw", ["", "a@b", "@b.c", "a@.c", "a@b.", "a@@b.c", "a b@c.d", None])
def test_invalid_emails_are_refused_in_vietnamese(raw):
    with pytest.raises(ValueError, match="email không hợp lệ"):
        contact.normalize_email(raw)


def test_a_domain_of_many_dots_is_answered_at_once():
    start = time.perf_counter()
    assert contact._plain_email("a@" + "!." * 50_000 + "!") is True
    assert contact._plain_email("!@!." + "!." * 50_000 + " ") is False
    assert time.perf_counter() - start < 0.5
