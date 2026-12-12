"""The vocabulary ceiling: a band needs words of that band (D127).

WHY. The model has one output and learns it mostly from fluency, length and
how sure the recogniser was. It has no measurement of how hard each word is, so
a fluent answer made of everyday words can land a band above what its words
show. The owner's decision of 09/12/2026 adds a ceiling on top of the model:

    to reach B1, B2 or C1 the answer must use at least three different words
    of that band or above; the result is the lower of the model's band and the
    band the words reach.

WHAT IT IS NOT. A second score. Words only ever lower a result, by one band at
most, so adding rare words cannot buy a band the model did not give. And the
word list knows a word's band, not whether the word was used well.

SAFEGUARDS. When the words fall two or more bands short, or the answer is too
short to count words in, nothing is lowered: the response goes to a teacher
with `VOCABULARY_BELOW_BAND`. A gap that wide more often means the recogniser
misheard than that the speaker is two bands lower.

MEASURED, AND NOT SWITCHED ON. On 09/12/2026 the rule was checked against a
private set of responses that carry a human band. With the ceiling the result
matched the human band less often than the model alone did, for every setting
tried (one to three words; the band itself or the band below): the number of
listed words an answer uses hardly differs from one human band to the next. So
the default is `VocabularyMode.OBSERVE`: the count is stored and shown as
evidence, and no result changes. `ON` is kept for the owner to decide on; the
figures of the check are not in this repository.

The word list is CEFR-J Vocabulary Profile 1.5 (A1-B2) and Octanove Vocabulary
Profile C1/C2 1.0, merged by `tools/build_cefr_words.py`. CEFR-J bands are the
ones of that project, not of the English Vocabulary Profile.
"""

from __future__ import annotations

import csv
import math
import re
from enum import Enum
from functools import lru_cache
from importlib import resources

from aicefr.contracts import Assessment, Band, ReasonCode, VocabularyProfile
from aicefr.features.relevance import is_english
from aicefr.scoring.band_map import band_spans, to_band

WORD_LIST_VERSION = "cefrj-1.5+octanove-c1c2-1.0"

# How many different words of a band, or of a higher one, reach that band.
MIN_WORDS_AT_BAND = 3
# Below this many words in the answer the counts say nothing either way.
MIN_WORDS_FOR_CEILING = 30
# The bands that have to be shown by words. A1 and A2 are not checked, and an
# answer whose words reach C1 is not held back from C2.
GATED: tuple[Band, ...] = (Band.B1, Band.B2, Band.C1)
# How many of the words themselves are kept per band, for the report.
WORDS_KEPT = 12
# The basic words (A1, A2) are kept nearly whole: they are most of an answer, and
# a learner reads them to see which ones the answer is made of. The limit only
# stops a five-minute recording from storing several hundred.
BASIC_WORDS_KEPT = 100

_TOKEN = re.compile(r"[a-z]+(?:['-][a-z]+)*")


class VocabularyMode(str, Enum):
    """What the pipeline does with the count (`AICEFR_VOCAB_CEILING`)."""

    OFF = "off"  # nothing is counted
    OBSERVE = "observe"  # counted and stored; no result changes
    ON = "on"  # counted, stored, and the ceiling applies

    @classmethod
    def read(cls, value: str | None) -> VocabularyMode:
        try:
            return cls((value or "").strip().lower())
        except ValueError:
            return cls.OBSERVE


@lru_cache(maxsize=1)
def word_bands() -> dict[str, Band]:
    """The word list, read once: word -> band."""
    source = resources.files("aicefr.scoring").joinpath("data/cefr_words.csv")
    with source.open(encoding="utf-8", newline="") as f:
        return {row["word"]: Band(row["band"]) for row in csv.DictReader(f)}


def _forms(word: str) -> list[str]:
    """The word and the headwords it may be an inflection of.

    Crude on purpose, like `relevance._stem`: plural, third person, past and
    -ing, with the doubled consonant and the dropped `e`. An irregular form
    (`went`, `children`) finds nothing and is simply not counted.
    """
    found = [word]
    if word.endswith("'s"):
        word = word[:-2]
        found.append(word)
    if "-" in word:
        return found
    if word.endswith("ies") and len(word) > 4:
        found.append(word[:-3] + "y")
    if word.endswith("es") and len(word) > 3:
        found.append(word[:-2])
    if word.endswith("s") and len(word) > 3:
        found.append(word[:-1])
    for suffix in ("ed", "ing"):
        if not word.endswith(suffix) or len(word) - len(suffix) < 3:
            continue
        stem = word[: -len(suffix)]
        found += [stem, stem + "e"]
        if stem[-1] == stem[-2]:
            found.append(stem[:-1])
        if suffix == "ed" and stem.endswith("i"):
            found.append(stem[:-1] + "y")
    return found


def band_of(word: str) -> tuple[str, Band] | None:
    """The listed headword behind `word` and its band, or None.

    When several forms are listed the lowest band wins, the same rule the list
    was built with: a count must never credit a harder word than was said.
    """
    listed = word_bands()
    hits = [(listed[form], form) for form in _forms(word) if form in listed]
    if not hits:
        return None
    band, head = min(hits, key=lambda hit: hit[0].rank)
    return head, band


def _ceiling(counts: dict[Band, int]) -> Band:
    """The highest gated band with enough different words at it or above."""
    reached = Band.A2
    for band in GATED:
        at_or_above = sum(n for b, n in counts.items() if b.rank >= band.rank)
        if at_or_above >= MIN_WORDS_AT_BAND:
            reached = band
    return reached


def _heads(text: str, prompt_text: str = "") -> tuple[list[str], dict[str, Band]]:
    """The tokens of `text`, and its different listed words with the band of each.

    Words the prompt itself gives (an English prompt only) are left out: saying
    the question back shows nothing about the speaker's own words.
    """
    given: set[str] = set()
    if prompt_text and is_english(prompt_text):
        for token in _TOKEN.findall(prompt_text.lower()):
            hit = band_of(token)
            if hit:
                given.add(hit[0])

    tokens = _TOKEN.findall(text.lower())
    heads: dict[str, Band] = {}
    for token in tokens:
        parts = [token]
        if "-" in token and band_of(token) is None:
            parts = token.split("-")
        for part in parts:
            hit = band_of(part)
            if hit and hit[0] not in given and hit[0] not in heads:
                heads[hit[0]] = hit[1]
    return tokens, heads


def profile(text: str, prompt_text: str = "") -> VocabularyProfile:
    """Count the different listed words of `text` by band.

    Words the prompt itself gives (an English prompt only) are left out: saying
    the question back shows nothing about the speaker's own words.
    """
    tokens, heads = _heads(text, prompt_text)

    counts = {band: 0 for band in Band}
    words: dict[str, list[str]] = {}
    for head, band in heads.items():
        counts[band] += 1
        kept = WORDS_KEPT if band.rank >= Band.B1.rank else BASIC_WORDS_KEPT
        if len(words.setdefault(band.value, [])) < kept:
            words[band.value].append(head)
    return VocabularyProfile(
        word_list_version=WORD_LIST_VERSION,
        total_words=len(tokens),
        counts={band.value: n for band, n in counts.items()},
        words=words,
        band=_ceiling(counts),
        needed=MIN_WORDS_AT_BAND,
        is_short=len(tokens) < MIN_WORDS_FOR_CEILING,
    )


def new_words(text: str, baseline: str, prompt_text: str = "") -> dict:
    """The listed words of `text`, B1 and above, that `baseline` does not use.

    `counts`: band -> how many such words. `words`: band -> the words, in the
    order `text` uses them, at most `WORDS_KEPT` a band -- the two fields a
    `VocabularyProfile` has, so both are drawn the same way. It is what a
    rewritten answer adds to the learner's own words (D125): the words to
    practise, not a judgement of either text.
    """
    _, mine = _heads(baseline, prompt_text)
    _, theirs = _heads(text, prompt_text)
    counts: dict[str, int] = {}
    words: dict[str, list[str]] = {}
    for head, band in theirs.items():
        if head in mine or band.rank < Band.B1.rank:
            continue
        counts[band.value] = counts.get(band.value, 0) + 1
        if len(words.setdefault(band.value, [])) < WORDS_KEPT:
            words[band.value].append(head)
    return {"counts": counts, "words": words}


def _just_under(band: Band, thresholds: dict[str, float]) -> float:
    """The highest two-decimal score that is still below `band`."""
    low = next(lo for b, lo, _hi in band_spans(thresholds) if b is band)
    return math.floor(low * 100 - 1e-9) / 100


def apply_ceiling(
    assessment: Assessment,
    vocabulary: VocabularyProfile,
    thresholds: dict[str, float],
    mode: VocabularyMode = VocabularyMode.ON,
) -> None:
    """Store the count on the assessment and, when on, apply the ceiling to it."""
    if mode is VocabularyMode.OFF:
        return
    assessment.vocabulary = vocabulary
    if mode is not VocabularyMode.ON:
        return
    if assessment.overall_score is None or assessment.overall_band is None:
        return

    model_band = assessment.overall_band
    assessment.model_score = assessment.overall_score
    assessment.model_band = model_band

    # A1 and A2 are not checked; words that reach C1 do not hold back C2.
    allowed = Band.C2 if vocabulary.band is Band.C1 else vocabulary.band
    gap = model_band.rank - allowed.rank
    if model_band.rank < Band.B1.rank or gap <= 0:
        return

    if gap > 1 or vocabulary.is_short:
        assessment.reasons = [*assessment.reasons, ReasonCode.VOCABULARY_BELOW_BAND]
        return

    lowered = _just_under(model_band, thresholds)
    assessment.overall_score = lowered
    assessment.overall_band = to_band(lowered, thresholds)
    assessment.reasons = [*assessment.reasons, ReasonCode.VOCABULARY_CEILING]
