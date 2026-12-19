"""Scoring tests. The focus: never score at random when the input is abnormal."""

import pytest
from conftest import feature_set

from aicefr.contracts import Band, FeatureSet, ReasonCode
from aicefr.ports import Scorer
from aicefr.scoring.band_map import thresholds_of
from aicefr.scoring.scorer import (
    DEFAULT_MODEL,
    RidgeScorer,
    load_model,
    out_of_distribution,
    out_of_distribution_detail,
    to_band,
)

pytestmark = pytest.mark.unit


@pytest.fixture
def model() -> dict:
    return load_model(DEFAULT_MODEL)


@pytest.fixture
def typical(model) -> FeatureSet:
    """Features sitting in the middle of the training range."""
    mid = {
        n: (lo + hi) / 2
        for n, lo, hi in zip(
            model["feature_order"], model["feature_lo"], model["feature_hi"], strict=True
        )
    }
    return feature_set(mid)


def test_model_operates_at_single_response_level(model):
    assert "mot bai noi" in model["unit_of_inference"]
    assert model["cv_scheme"].startswith("GroupKFold")


def test_normal_input_is_scored(typical):
    a = RidgeScorer().score(typical)
    assert a.overall_score is not None
    assert 1.0 <= a.overall_score <= 6.0
    assert a.overall_band in set(Band)
    assert len(a.criteria) == 5


def test_band_mapping_by_threshold():
    th = thresholds_of({"A2_B1": 2.75, "B1_B2": 3.75})
    assert to_band(1.0, th) is Band.A1
    assert to_band(2.0, th) is Band.A2
    assert to_band(3.0, th) is Band.B1
    assert to_band(4.5, th) is Band.B2
    assert to_band(5.0, th) is Band.C1
    assert to_band(6.0, th) is Band.C2


def test_missing_features_prevent_scoring(typical):
    typical = feature_set({**{f.name: f.value for f in typical.items}, "n_words": None})
    a = RidgeScorer().score(typical)
    assert a.overall_score is None
    assert a.overall_band is None
    assert ReasonCode.FEATURE_NOT_COMPUTABLE in a.criteria[0].reasons


@pytest.mark.parametrize(
    ("raw", "expected", "band"),
    [(0.8, 1.0, Band.A1), (6.2, 6.0, Band.C2)],
)
def test_tc_sp_b07_clips_the_prediction_before_assigning_a_band(
    model, typical, monkeypatch, raw, expected, band
):
    artifact = {**model, "intercept": raw, "coef": [0.0] * len(model["coef"])}
    monkeypatch.setattr("aicefr.scoring.scorer.load_model", lambda name: artifact)

    result = RidgeScorer().score(typical)

    assert result.overall_score == expected
    assert result.overall_band is band


def test_out_of_distribution_input_refuses_scoring(typical, model):
    """A bug seen for real: a whole-corpus-level model would take any single response and
    hand back a score regardless."""
    typical = feature_set(
        {**{f.name: f.value for f in typical.items}, "n_words": model["feature_hi"][0] * 10}
    )
    assert out_of_distribution(typical, model)
    a = RidgeScorer().score(typical)
    assert a.overall_score is None
    assert ReasonCode.OUT_OF_DISTRIBUTION in a.criteria[0].reasons


def test_in_range_features_not_flagged_out_of_distribution(typical, model):
    assert out_of_distribution(typical, model) == []


def test_never_sets_teacher_verified_by_itself(typical):
    assert RidgeScorer().score(typical).teacher_verified is False


def test_ridge_scorer_satisfies_scorer_port():
    assert isinstance(RidgeScorer(), Scorer)


def test_v2_cho_diem_y_het_v1_tren_moi_dau_vao_thuc_te() -> None:
    """Bỏ `filler_ratio` không được làm điểm đổi. FR-11.

    `filler_ratio` bằng 0 trong toàn bộ tập huấn luyện và cũng bằng 0 với bộ
    nhận dạng đang chạy, nên hệ số của nó không xác định được. Bỏ một số hạng
    luôn bằng không khác hẳn với sửa một hệ số đã khớp dữ liệu — và đây là chỗ
    chứng minh điều đó.
    """
    import numpy as np

    from aicefr.scoring.scorer import RidgeScorer, load_model

    v1, v2 = RidgeScorer("ridge_resp_v1"), RidgeScorer("ridge_resp_v2")
    m = load_model("ridge_resp_v1")
    rng = np.random.default_rng(20260913)

    for _ in range(50):
        values = {
            name: float(rng.uniform(lo, hi))
            for name, lo, hi in zip(
                m["feature_order"], m["feature_lo"], m["feature_hi"], strict=True
            )
        }
        values["filler_ratio"] = 0.0  # điều bộ nhận dạng hiện tại luôn sinh ra
        fs = feature_set(values)
        assert v1.score(fs).overall_score == v2.score(fs).overall_score


def test_v2_khong_con_dac_trung_filler_ratio() -> None:
    from aicefr.scoring.scorer import load_model

    assert "filler_ratio" not in load_model("ridge_resp_v2")["feature_order"]
    assert len(load_model("ridge_resp_v2")["feature_order"]) == 18


def test_v2_ghi_ro_no_duoc_dan_xuat_tu_dau() -> None:
    """Một artifact không nói được nó từ đâu ra thì không bảo vệ được."""
    from aicefr.scoring.scorer import load_model

    m = load_model("ridge_resp_v2")
    assert m["derived_from"] == "ridge_resp_v1"
    assert "hằng số" in m["derivation"]


# ---------------------------------------------------------------- SCRUM-189


def _scoring(model: dict, raw: float) -> FeatureSet:
    """Features at the training mean, with one moved so the model predicts `raw`."""
    order = model["feature_order"]
    values = dict(zip(order, model["mean"], strict=True))
    j = max(range(len(order)), key=lambda i: abs(model["coef"][i]))
    values[order[j]] += (raw - model["intercept"]) * model["scale"][j] / model["coef"][j]
    return feature_set(values)


@pytest.mark.parametrize("boundary", ["A2_B1", "B1_B2"])
def test_the_band_is_the_band_of_the_score_that_is_stored(model, boundary: str) -> None:
    """A prediction a hair under a boundary is stored as the boundary itself.

    The band used to be read from the unrounded prediction: 2.75 next to A2, a
    pair that disagrees, shows no place inside the band and drops out of the
    learner's level once a teacher confirms it.
    """
    scorer = RidgeScorer()
    th = scorer.band_thresholds
    a = scorer.score(_scoring(model, th[boundary] - 0.003))
    assert a.overall_score == pytest.approx(round(th[boundary], 2))
    assert a.overall_band is to_band(a.overall_score, th)


def test_the_scorer_states_the_longest_recording_it_scores_whole(model, typical) -> None:
    """The same limit the out-of-distribution guard applies to `total_dur`, unrounded."""
    limit = RidgeScorer().max_direct_seconds
    i = model["feature_order"].index("total_dur")
    lo, hi = model["feature_lo"][i], model["feature_hi"][i]
    assert limit == pytest.approx(hi + model.get("ood_tolerance", 0.5) * (hi - lo))
    assert limit > 60.0

    values = {f.name: f.value for f in typical.items}
    at_limit = feature_set({**values, "total_dur": limit})
    assert "total_dur" not in out_of_distribution(at_limit, model)
    past = feature_set({**values, "total_dur": limit + 0.01})
    assert [d.feature for d in out_of_distribution_detail(past, model)] == ["total_dur"]
