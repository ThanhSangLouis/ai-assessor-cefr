"""Layer 2 for the learning-evidence features D039 and D041, through the API.

* D039: lesson word marks name the Vietnamese-learner pattern, and the learner
  and the teacher each read a profile of them -- the teacher's without names.
* D041: opening and deciding a review leaves a session (D078 removed the KPI
  built on it, and D042's measurement error).
"""

from __future__ import annotations

import pytest
from dbutil import store
from test_lessons_integration import (  # noqa: F401  (the fixture `m` is used by name)
    REPEAT,
    SAMPLE,
    account_id,
    login_as,
    m,
    record,
    say,
    submit_assessment,
)

pytestmark = pytest.mark.integration

MISHEARD = "I like my neighborhood becau the people are friendly"


def _with_feedback(response_id: str, score: float = 3.4) -> None:
    """Give a submitted response a score and every kind of feedback the report carries."""
    responses = store()["response"]
    a = responses.find_one({"response_id": response_id}).get("assessment") or {
        "model_version": "test"
    }
    a.update(
        overall_score=score,
        overall_band="B1",
        comments=[{"criterion": "fluency", "text": "Nói còn ngắt quãng."}],
        priorities=[{"feature_name": "pause_rate", "text": "Bớt ngắt nghỉ.", "impact": 0.4}],
        indicators=[
            {
                "criterion": "fluency",
                "feature": "pause_rate",
                "value": 0.4,
                "percentile": 0.9,
                "higher_is_better": False,
            }
        ],
        evidence=[{"criterion": "fluency", "kind": "pause", "note": "ngắt 2 giây"}],
    )
    responses.update_one({"response_id": response_id}, {"$set": {"assessment": a}})


# ================================================================= D039


def test_lesson_word_marks_name_the_vietnamese_pattern(m):
    say(m, MISHEARD)
    student = login_as(m, "SV-001")
    words = record(student, SAMPLE, REPEAT)["result"]["words"]
    because = next(w for w in words if w["text"] == "because")
    assert (because["said"], because["pattern"]) == ("becau", "final_consonant")
    assert next(w for w in words if w["text"] == "like")["pattern"] is None


def test_learner_profile_counts_errors_against_opportunities(m):
    say(m, MISHEARD)
    student = login_as(m, "SV-001")
    assert student.get("/api/v1/me/pronunciation").json()["steps"] == 0
    for _ in range(2):
        record(student, SAMPLE, REPEAT)

    body = student.get("/api/v1/me/pronunciation").json()
    final = next(p for p in body["patterns"] if p["pattern"] == "final_consonant")
    assert final["errors"] == 2
    assert final["opportunities"] >= body["min_opportunities"]
    assert final["enough"] and 0 < final["rate"] < 1
    assert final["examples"][0]["lesson_id"] == SAMPLE
    assert body["patterns"][0]["pattern"] == "final_consonant"


def test_the_class_wide_practice_figures_have_no_endpoint(m):
    # SCRUM-182: the class figures of FR-76 and FR-49 went with their screens (they
    # added up every class a teacher has); a learner's own profile is untouched.
    say(m, MISHEARD)
    student = login_as(m, "SV-001")
    record(student, SAMPLE, REPEAT)
    for who in (login_as(m, "GV-09", "teacher"), login_as(m, "QT-01", "admin")):
        assert who.get("/api/v1/teach/pronunciation").status_code == 404
        assert who.get("/api/v1/teach/insights").status_code == 404
    assert student.get("/api/v1/me/pronunciation").json()["steps"] > 0


# ================================================================= D041


def test_the_review_lock_lives_on_the_response_and_a_decision_clears_it(m):
    student = login_as(m, "SV-001")
    rid = submit_assessment(student)
    _with_feedback(rid)
    store()["response"].update_one({"response_id": rid}, {"$set": {"status": "REVIEW_REQUIRED"}})
    teacher = login_as(m, "GV-01", "teacher")

    assert teacher.post(f"/api/v1/review/{rid}/lock").status_code == 200
    r = teacher.post(f"/api/v1/review/{rid}", json={"new_band": "B1", "reason": "đúng mức"})
    assert r.status_code == 200, r.text
    # D104: the lock is part of the response's document again, no collection apart.
    response = store()["response"].find_one({"response_id": rid})
    assert response["review_lock"] is None  # cleared by the decision
    assert "review_session" not in store().list_collection_names()
    [decision] = m.repo.review_history(rid)
    assert decision.reviewer_id == account_id(m, "GV-01")
