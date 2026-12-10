"""D127 unit layer: the words of an answer by band, and the vocabulary ceiling.

* a word is looked up through its plain inflections; when several headwords
  match, the lowest band wins; an unlisted word is not counted;
* the profile counts DIFFERENT listed words, leaves out the words an English
  prompt gave, and keeps the B1+ words themselves for the report;
* a band is reached with three different words at it or above;
* the ceiling lowers a result by one band at most, to the highest score still
  below the model's band; a wider gap or a short answer goes to a teacher
  instead; A1 and A2 are never checked and C1 words do not hold back C2;
* `observe` stores the count and changes nothing; `off` stores nothing.
"""

from __future__ import annotations

import pytest

from aicefr.contracts import (
    Assessment,
    Band,
    QcResult,
    QcStatus,
    ReasonCode,
    ResponseStatus,
    VocabularyProfile,
)
from aicefr.review.router import REVIEW_TRIGGERS, ReviewRouter
from aicefr.scoring.band_map import DEFAULT_THRESHOLDS, to_band
from aicefr.scoring.vocabulary import (
    BASIC_WORDS_KEPT,
    MIN_WORDS_AT_BAND,
    MIN_WORDS_FOR_CEILING,
    WORD_LIST_VERSION,
    WORDS_KEPT,
    VocabularyMode,
    apply_ceiling,
    band_of,
    new_words,
    profile,
    word_bands,
)

pytestmark = pytest.mark.unit

# Thirty everyday words: long enough to count, none above A2 in the list.
PLAIN = (
    "i like my school because my friends are there and we play games every day "
    "after the class then we go home and eat dinner with our family at night"
)
B1_WORDS = "career analysis capacity"
B2_WORDS = "environment evaluate perspective"
C1_WORDS = "sustainable drawback negligible"


def _assessment(score: float | None) -> Assessment:
    return Assessment(
        overall_score=score,
        overall_band=to_band(score, DEFAULT_THRESHOLDS) if score is not None else None,
        criteria=[],
        model_version="v1",
    )


def _vocabulary(band: Band, short: bool = False) -> VocabularyProfile:
    return VocabularyProfile(
        word_list_version=WORD_LIST_VERSION,
        total_words=10 if short else 60,
        counts={},
        words={},
        band=band,
        needed=MIN_WORDS_AT_BAND,
        is_short=short,
    )


# ------------------------------------------------------------------ the list


def test_the_list_covers_every_band_and_only_single_words() -> None:
    listed = word_bands()
    assert {band for band in listed.values()} == set(Band)
    assert all(" " not in word and word == word.lower() for word in listed)


@pytest.mark.parametrize(
    ("said", "head", "band"),
    [
        ("career", "career", Band.B1),
        ("careers", "career", Band.B1),
        ("evaluated", "evaluate", Band.B2),
        ("evaluating", "evaluate", Band.B2),
        ("studies", "study", Band.A1),
        ("stopped", "stop", Band.A1),
        ("tried", "try", Band.A1),
    ],
)
def test_an_inflected_word_counts_as_its_headword(said: str, head: str, band: Band) -> None:
    assert band_of(said) == (head, band)


def test_a_word_outside_the_list_is_not_counted() -> None:
    assert band_of("ubiquitous") is None
    # Irregular forms find nothing rather than a wrong headword.
    assert band_of("went") is None


def test_the_lowest_band_wins_when_several_headwords_match() -> None:
    listed = word_bands()
    # `-ing` forms are often listed on their own, a band above the verb.
    both = next(
        (w for w in listed if w.endswith("ing") and listed.get(w[:-3]) not in (None, listed[w])),
        None,
    )
    assert both is not None, "the list no longer holds a word listed in two forms"
    assert band_of(both)[1].rank == min(listed[both].rank, listed[both[:-3]].rank)


# ------------------------------------------------------------------ the profile


def test_the_profile_counts_different_words_once() -> None:
    p = profile(f"{PLAIN} career career careers")
    assert p.counts["B1"] == 1
    assert p.words["B1"] == ["career"]
    assert p.total_words == len(PLAIN.split()) + 3


def test_everyday_words_reach_no_gated_band() -> None:
    p = profile(PLAIN)
    assert p.band is Band.A2
    assert set(p.words) <= {"A1", "A2"}
    assert not p.is_short


def test_the_basic_words_are_listed_too_each_once_in_the_order_first_said() -> None:
    """A learner reads which everyday words the answer is made of, not only how many."""
    p = profile("I like my job. My family is good and I like my good job, a good job.")
    basic = p.words["A1"] + p.words.get("A2", [])
    assert len(basic) == len(set(basic)) == p.counts["A1"] + p.counts["A2"]
    assert p.words["A1"] == ["i", "like", "my", "job", "family", "is", "good", "and", "a"]
    for band in ("A1", "A2"):
        assert all(band_of(w) == (w, Band(band)) for w in p.words.get(band, []))


def test_the_basic_words_are_kept_up_to_their_own_limit() -> None:
    a1 = [w for w, b in word_bands().items() if b is Band.A1 and w.isalpha()]
    said = [w for w in a1 if band_of(w) == (w, Band.A1)][: BASIC_WORDS_KEPT + 5]
    assert len(said) == BASIC_WORDS_KEPT + 5, "the list has too few A1 words for this test"
    p = profile(" ".join(said))
    assert p.counts["A1"] == BASIC_WORDS_KEPT + 5
    assert p.words["A1"] == said[:BASIC_WORDS_KEPT]


@pytest.mark.parametrize(
    ("extra", "reached"),
    [
        (B1_WORDS, Band.B1),
        (B2_WORDS, Band.B2),
        (C1_WORDS, Band.C1),
        # Higher words count towards the bands below them.
        ("career environment sustainable", Band.B1),
        # Two is one short.
        ("environment evaluate", Band.A2),
    ],
)
def test_a_band_takes_three_different_words_at_it_or_above(extra: str, reached: Band) -> None:
    assert profile(f"{PLAIN} {extra}").band is reached


def test_words_the_english_prompt_gave_are_left_out() -> None:
    answer = f"{PLAIN} {B2_WORDS}"
    prompt = "Evaluate the environment of your city from your own perspective."
    assert profile(answer).band is Band.B2
    assert profile(answer, prompt).band is Band.A2
    # A Vietnamese prompt gives the speaker no English words.
    assert profile(answer, "Hãy đánh giá môi trường thành phố của bạn.").band is Band.B2


def test_the_report_keeps_a_bounded_list_of_words_in_speaking_order() -> None:
    many = [w for w, b in word_bands().items() if b is Band.B1 and "-" not in w][: WORDS_KEPT + 5]
    p = profile(" ".join(many))
    assert p.counts["B1"] >= WORDS_KEPT
    assert len(p.words["B1"]) == WORDS_KEPT
    assert p.words["B1"][0] == band_of(many[0])[0]


def test_the_words_a_rewrite_adds_are_the_b1_and_above_words_the_answer_lacks() -> None:
    said = "I think the weather is good and I like my job because it is interesting"
    rewrite = (
        "Honestly, the weather is good and my job is interesting, "
        "although the salary is not an advantage and the schedule is flexible"
    )
    added = new_words(rewrite, said)
    assert set(added) == {"counts", "words"} and set(added["counts"]) == set(added["words"])
    words = {w for ws in added["words"].values() for w in ws}
    # Words the learner already said are not new, whatever their band.
    assert "interesting" not in words and "weather" not in words
    # Each word sits under its own band, and A1/A2 words are left out.
    for band, ws in added["words"].items():
        assert band in ("B1", "B2", "C1", "C2") and added["counts"][band] == len(ws)
        for w in ws:
            assert band_of(w) == (w, Band(band))
    assert words == {"honestly", "salary", "flexible"}  # "advantage", "schedule": A2


def test_a_rewrite_that_adds_no_higher_word_adds_nothing() -> None:
    said = "My job is interesting although the salary is low"
    assert new_words(said, said) == {"counts": {}, "words": {}}
    assert new_words("I like my job", said) == {"counts": {}, "words": {}}


def test_words_the_prompt_gave_are_not_counted_as_added() -> None:
    rewrite, said = "Honestly, the salary is flexible", "I like it"
    assert new_words(rewrite, said)["words"] == {"B1": ["honestly"], "B2": ["salary", "flexible"]}
    given = new_words(rewrite, said, "Is the salary of your job flexible?")
    assert given == {"counts": {"B1": 1}, "words": {"B1": ["honestly"]}}


def test_the_added_words_are_counted_in_full_and_listed_up_to_the_cap() -> None:
    b1 = [w for w, band in word_bands().items() if band is Band.B1 and w.isalpha()][
        : WORDS_KEPT + 5
    ]
    added = new_words("I said " + " ".join(b1), "I said")
    assert added["counts"] == {"B1": WORDS_KEPT + 5}
    assert added["words"]["B1"] == b1[:WORDS_KEPT]


def test_a_short_answer_is_marked_short() -> None:
    assert profile(" ".join(PLAIN.split()[: MIN_WORDS_FOR_CEILING - 1])).is_short


# ------------------------------------------------------------------ the ceiling


def test_the_result_is_lowered_one_band_to_just_under_the_models_band() -> None:
    a = _assessment(4.20)
    apply_ceiling(a, _vocabulary(Band.B1), DEFAULT_THRESHOLDS)

    assert (a.model_score, a.model_band) == (4.20, Band.B2)
    assert a.overall_band is Band.B1
    assert a.overall_score == pytest.approx(DEFAULT_THRESHOLDS["B1_B2"] - 0.01)
    assert a.reasons == [ReasonCode.VOCABULARY_CEILING]
    # Lowering is a result, not a request for a teacher.
    assert ReasonCode.VOCABULARY_CEILING not in REVIEW_TRIGGERS


def test_words_that_reach_the_band_change_nothing() -> None:
    a = _assessment(4.20)
    apply_ceiling(a, _vocabulary(Band.B2), DEFAULT_THRESHOLDS)
    assert (a.overall_score, a.overall_band, a.reasons) == (4.20, Band.B2, [])
    # The two parts are still stated, so the report can show how it was reached.
    assert a.model_band is Band.B2


def test_rare_words_never_raise_a_result() -> None:
    a = _assessment(3.00)
    apply_ceiling(a, _vocabulary(Band.C1), DEFAULT_THRESHOLDS)
    assert (a.overall_score, a.overall_band, a.reasons) == (3.00, Band.B1, [])


def test_a_gap_of_two_bands_goes_to_a_teacher_unchanged() -> None:
    a = _assessment(4.20)
    apply_ceiling(a, _vocabulary(Band.A2), DEFAULT_THRESHOLDS)
    assert (a.overall_score, a.overall_band) == (4.20, Band.B2)
    assert a.reasons == [ReasonCode.VOCABULARY_BELOW_BAND]
    assert ReasonCode.VOCABULARY_BELOW_BAND in REVIEW_TRIGGERS


def test_a_short_answer_is_not_lowered_on_its_words() -> None:
    a = _assessment(3.00)
    apply_ceiling(a, _vocabulary(Band.A2, short=True), DEFAULT_THRESHOLDS)
    assert (a.overall_score, a.overall_band) == (3.00, Band.B1)
    assert a.reasons == [ReasonCode.VOCABULARY_BELOW_BAND]


def test_a1_and_a2_are_never_checked() -> None:
    a = _assessment(2.00)
    apply_ceiling(a, _vocabulary(Band.A2), DEFAULT_THRESHOLDS)
    assert (a.overall_score, a.overall_band, a.reasons) == (2.00, Band.A2, [])


def test_c1_words_do_not_hold_back_c2() -> None:
    a = _assessment(5.90)
    apply_ceiling(a, _vocabulary(Band.C1), DEFAULT_THRESHOLDS)
    assert (a.overall_score, a.overall_band, a.reasons) == (5.90, Band.C2, [])


def test_a_response_the_model_did_not_score_gets_no_ceiling() -> None:
    a = _assessment(None)
    apply_ceiling(a, _vocabulary(Band.A2), DEFAULT_THRESHOLDS)
    assert a.vocabulary is not None
    assert (a.overall_score, a.model_band, a.reasons) == (None, None, [])


def test_the_ceiling_follows_the_thresholds_of_the_model_in_use() -> None:
    moved = {**DEFAULT_THRESHOLDS, "B1_B2": 4.00}
    a = Assessment(overall_score=4.20, overall_band=Band.B2, criteria=[], model_version="v1")
    apply_ceiling(a, _vocabulary(Band.B1), moved)
    assert a.overall_score == pytest.approx(3.99)
    assert a.overall_band is Band.B1


# ------------------------------------------------------------------ the routing


def _qc() -> QcResult:
    return QcResult(
        duration_ms=40_000,
        sample_rate_hz=16_000,
        channels=1,
        silence_ratio=0.2,
        clipping_ratio=0.0,
        qc_status=QcStatus.PASS,
        reasons=[],
    )


def test_a_lowered_result_is_final_and_a_wide_gap_waits_for_a_teacher() -> None:
    lowered = _assessment(4.20)
    apply_ceiling(lowered, _vocabulary(Band.B1), DEFAULT_THRESHOLDS)
    decision = ReviewRouter().route(_qc(), lowered, None)
    assert decision.status is ResponseStatus.COMPLETED
    assert ReasonCode.VOCABULARY_CEILING in decision.reasons

    wide = _assessment(4.20)
    apply_ceiling(wide, _vocabulary(Band.A2), DEFAULT_THRESHOLDS)
    decision = ReviewRouter().route(_qc(), wide, None)
    assert decision.status is ResponseStatus.REVIEW_REQUIRED
    assert ReasonCode.VOCABULARY_BELOW_BAND in decision.reasons


# ------------------------------------------------------------------ the modes


def test_observe_stores_the_count_and_changes_no_result() -> None:
    a = _assessment(4.20)
    apply_ceiling(a, _vocabulary(Band.A2), DEFAULT_THRESHOLDS, VocabularyMode.OBSERVE)
    assert a.vocabulary is not None
    assert (a.overall_score, a.overall_band, a.reasons) == (4.20, Band.B2, [])
    assert (a.model_score, a.model_band) == (None, None)


def test_off_stores_nothing() -> None:
    a = _assessment(4.20)
    apply_ceiling(a, _vocabulary(Band.A2), DEFAULT_THRESHOLDS, VocabularyMode.OFF)
    assert a.vocabulary is None


@pytest.mark.parametrize(
    ("value", "mode"),
    [
        ("on", VocabularyMode.ON),
        (" ON ", VocabularyMode.ON),
        ("off", VocabularyMode.OFF),
        ("observe", VocabularyMode.OBSERVE),
        # Anything unreadable must not switch the ceiling on by accident.
        ("", VocabularyMode.OBSERVE),
        (None, VocabularyMode.OBSERVE),
        ("yes", VocabularyMode.OBSERVE),
    ],
)
def test_the_setting_is_read_safely(value: str | None, mode: VocabularyMode) -> None:
    assert VocabularyMode.read(value) is mode
