"""DF-O1: a learner's accent read as another language must not hold an English answer."""

import pytest

from aicefr.contracts import Transcript
from aicefr.pipeline import LID_MIN_PROB

pytestmark = pytest.mark.unit


def _t(language: str | None, probability: float | None) -> Transcript:
    return Transcript(
        text="x",
        engine="fake",
        model_version="0",
        language=language,
        language_probability=probability,
    )


@pytest.mark.parametrize("language, probability", [("ja", 0.89), ("la", 0.88), ("es", 0.73)])
def test_an_accent_read_as_another_language_is_not_foreign(language, probability):
    # Guesses Whisper small made on English S&I dev answers (14/12/2026).
    assert not _t(language, probability).is_foreign(LID_MIN_PROB)


@pytest.mark.parametrize("probability", [0.5, 0.92, 0.99])
def test_vietnamese_is_caught_from_the_usual_threshold(probability):
    assert _t("vi", probability).is_foreign(LID_MIN_PROB)


def test_unsure_vietnamese_is_not_blocked():
    assert not _t("vi", 0.3).is_foreign(LID_MIN_PROB)


def test_another_language_spoken_with_near_certainty_is_still_caught():
    assert _t("fr", 0.99).is_foreign(LID_MIN_PROB)


@pytest.mark.parametrize("language", [None, "en"])
def test_english_or_no_guess_is_never_foreign(language):
    assert not _t(language, 0.99).is_foreign(LID_MIN_PROB)


@pytest.mark.parametrize(
    ("language", "probability", "blocked"),
    [
        ("vi", 0.49, False),
        ("vi", 0.50, True),
        ("fr", 0.96, False),
        ("fr", 0.97, True),
        ("en", 0.99, False),
    ],
)
def test_tc_sp_b06_language_confidence_boundaries(language, probability, blocked):
    assert _t(language, probability).is_foreign(LID_MIN_PROB) is blocked
