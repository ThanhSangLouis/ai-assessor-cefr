"""D127 integration layer: the vocabulary count through the real pipeline.

The unit layer proves the rule on hand-built assessments. This layer proves the
wiring: the processor counts the words of the transcript it recognised, stores
the count on the report, applies the ceiling only when the setting says `on`,
sends a wide gap to a teacher, and the report keeps all of it through the
JSON it is stored as.
"""

from __future__ import annotations

import pytest

from aicefr.asr.fake import FakeAsrEngine
from aicefr.asr.vad import EnergyVad
from aicefr.contracts import Band, ProcessingRequest, ReasonCode, Response
from aicefr.pipeline import ResponseProcessor
from aicefr.scoring.band_map import to_band
from aicefr.scoring.scorer import RidgeScorer
from aicefr.scoring.vocabulary import VocabularyMode

pytestmark = pytest.mark.integration

PLAIN = (
    "i like my school because my friends are there and we play games every day "
    "after the class then we go home and eat dinner with our family at night"
)
WITH_B1 = f"{PLAIN} career analysis capacity"
WITH_B2 = f"{PLAIN} environment evaluate perspective"


class FixedScore:
    """The real scorer with its one number replaced, so a test picks the band."""

    def __init__(self, score: float) -> None:
        self._inner = RidgeScorer()
        self._score = score

    def __getattr__(self, name: str):
        return getattr(self._inner, name)

    def score(self, features, text=None):
        # The synthetic tone of the fixtures is outside what the model was
        # trained on, so the real scorer declines it. The number is set either
        # way: these tests are about what happens AFTER a score exists.
        a = self._inner.score(features, text=text)
        a.overall_score = self._score
        a.overall_band = to_band(self._score, self._inner.band_thresholds)
        return a


def _run(transcript: str, score: float, mode: VocabularyMode | None, tone, sr) -> Response:
    kwargs = {} if mode is None else {"vocabulary_mode": mode}
    report = ResponseProcessor(
        FakeAsrEngine(transcript=transcript), vad=EnergyVad(), scorer=FixedScore(score), **kwargs
    ).process(
        ProcessingRequest(
            response_id="r-d121",
            task_id="P3",
            audio_path="unused.wav",
            prompt_version="v1",
            config_version="v1",
        ),
        tone,
        sr,
    )
    assert report.assessment is not None and report.assessment.overall_score is not None
    return report


def test_a_processor_built_without_the_setting_counts_nothing(tone, sr) -> None:
    """Every caller that predates D127 keeps the result it had."""
    a = _run(WITH_B1, 4.20, None, tone, sr).assessment
    assert a.vocabulary is None
    assert (a.overall_score, a.overall_band, a.model_band) == (4.20, Band.B2, None)


def test_observe_stores_the_words_and_leaves_the_result(tone, sr) -> None:
    report = _run(WITH_B1, 4.20, VocabularyMode.OBSERVE, tone, sr)
    a = report.assessment
    assert a.vocabulary.band is Band.B1
    assert a.vocabulary.words["B1"] == ["career", "analysis", "capacity"]
    assert (a.overall_score, a.overall_band, a.model_band) == (4.20, Band.B2, None)
    assert not {ReasonCode.VOCABULARY_CEILING, ReasonCode.VOCABULARY_BELOW_BAND} & set(
        report.reasons
    )


def test_on_lowers_one_band_and_says_so(tone, sr) -> None:
    report = _run(WITH_B1, 4.20, VocabularyMode.ON, tone, sr)
    a = report.assessment
    assert (a.model_score, a.model_band) == (4.20, Band.B2)
    assert a.overall_band is Band.B1
    assert a.overall_score < 4.20
    assert to_band(a.overall_score, RidgeScorer().band_thresholds) is Band.B1
    assert ReasonCode.VOCABULARY_CEILING in report.reasons
    assert ReasonCode.VOCABULARY_BELOW_BAND not in report.reasons


def test_on_keeps_a_result_the_words_reach(tone, sr) -> None:
    a = _run(WITH_B2, 4.20, VocabularyMode.ON, tone, sr).assessment
    assert (a.overall_score, a.overall_band, a.model_band) == (4.20, Band.B2, Band.B2)


def test_a_wide_gap_goes_to_a_teacher_with_the_score_kept(tone, sr) -> None:
    report = _run(PLAIN, 4.20, VocabularyMode.ON, tone, sr)
    assert (report.assessment.overall_score, report.assessment.overall_band) == (4.20, Band.B2)
    assert ReasonCode.VOCABULARY_BELOW_BAND in report.reasons
    assert ReasonCode.VOCABULARY_CEILING not in report.reasons


def test_the_stored_form_keeps_the_count_and_the_two_parts(tone, sr) -> None:
    """The report is stored as JSON; a field the model drops there is lost."""
    report = _run(WITH_B1, 4.20, VocabularyMode.ON, tone, sr)
    back = Response.model_validate(report.model_dump(mode="json")).assessment
    assert back.vocabulary == report.assessment.vocabulary
    assert (back.model_score, back.model_band) == (4.20, Band.B2)


def test_a_report_stored_before_d121_still_loads(tone, sr) -> None:
    stored = _run(WITH_B1, 4.20, None, tone, sr).model_dump(mode="json")
    for key in ("vocabulary", "model_score", "model_band"):
        stored["assessment"].pop(key)
    back = Response.model_validate(stored).assessment
    assert (back.vocabulary, back.model_score, back.model_band) == (None, None, None)
