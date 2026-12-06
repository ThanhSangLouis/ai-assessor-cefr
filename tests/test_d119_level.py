"""D119: the learner's current level, and who a teacher is asked to look at.

One response's interval usually reaches more than one band, so the old rule
"an interval touching two bands goes to a teacher" held too many responses. The
uncertainty of one score is answered by a level instead: the mean of the
learner's recent responses on different tasks. These tests are about when that
level may be stated, what goes into it, and where it is shown.
"""

from __future__ import annotations

from datetime import UTC, datetime, timedelta

import pytest
from dbutil import email_of, store
from test_billing import boot
from test_classes import join, login_as, make_class
from test_lessons_integration import account_id, submit_assessment

from aicefr.contracts import ReasonCode
from aicefr.report.level import (
    LEVEL_MARGIN,
    LEVEL_MAX_RESULTS,
    LEVEL_MIN_RESULTS,
    LEVEL_WINDOW_DAYS,
    current_level,
)
from aicefr.review.router import REVIEW_TRIGGERS
from aicefr.services.core.assessment.context import svc

NOW = datetime(2026, 12, 7, 9, 0, tzinfo=UTC)
TH = {"A1_A2": 1.75, "A2_B1": 2.75, "B1_B2": 3.75, "B2_C1": 4.75, "C1_C2": 5.75}


def _row(score: float | None, task: str, days_ago: float = 1.0, **more) -> dict:
    return {
        "response_id": f"r-{task}-{days_ago}",
        "task_id": task,
        "overall_0_6": score,
        "created_at": (NOW - timedelta(days=days_ago)).isoformat(timespec="seconds"),
        "reasons": [],
        "qc_review": False,
        "teacher_verified": False,
        **more,
    }


# ---------------------------------------------------------------- the rule itself


def test_fewer_than_three_responses_state_no_level() -> None:
    lv = current_level([_row(3.1, "T1"), _row(3.9, "T2")], TH, NOW)
    assert lv["status"] == "chua_du" and lv["band"] is None and lv["score"] is None
    assert (lv["count"], lv["needed"]) == (2, LEVEL_MIN_RESULTS)
    assert lv["near_boundary"] is False


def test_the_level_is_the_mean_of_the_recent_responses_as_one_band() -> None:
    """One response jumped into B2; the four together are a B1."""
    rows = [_row(3.1, "T1", 4), _row(3.9, "T2", 3), _row(3.3, "T3", 2), _row(3.5, "T4", 1)]
    lv = current_level(rows, TH, NOW)
    assert lv["status"] == "ok"
    assert lv["score"] == pytest.approx(3.45)
    assert lv["band"] == "B1" and lv["count"] == 4
    assert lv["near_boundary"] is False
    assert lv["response_ids"] == [r["response_id"] for r in reversed(rows)]


def test_a_level_close_to_a_boundary_is_marked_for_a_teacher() -> None:
    lv = current_level([_row(3.7, "T1"), _row(3.7, "T2"), _row(3.7, "T3")], TH, NOW)
    assert lv["band"] == "B1" and lv["near_boundary"] is True
    assert abs(lv["score"] - TH["B1_B2"]) <= LEVEL_MARGIN

    clear = current_level([_row(3.2, "T1"), _row(3.2, "T2"), _row(3.3, "T3")], TH, NOW)
    assert clear["near_boundary"] is False


def test_only_the_newest_four_count() -> None:
    rows = [_row(5.0, f"T{i}", days_ago=i) for i in (9, 8)]
    rows += [_row(3.0, f"T{i}", days_ago=i) for i in (4, 3, 2, 1)]
    lv = current_level(rows, TH, NOW)
    assert lv["count"] == LEVEL_MAX_RESULTS and lv["score"] == 3.0


def test_the_same_task_answered_again_is_one_measurement() -> None:
    """Three takes of one task are the same question three times, not a level."""
    rows = [_row(3.0, "T1", 3), _row(3.2, "T1", 2), _row(3.4, "T1", 1)]
    assert current_level(rows, TH, NOW)["status"] == "chua_du"

    rows += [_row(3.0, "T2", 5), _row(3.2, "T3", 4)]
    lv = current_level(rows, TH, NOW)
    # The latest take of T1 (3.4) stands for it.
    assert lv["count"] == 3 and lv["score"] == pytest.approx((3.4 + 3.0 + 3.2) / 3, abs=0.005)


def test_a_response_older_than_the_window_is_who_the_learner_was() -> None:
    old = LEVEL_WINDOW_DAYS + 1
    rows = [_row(3.0, "T1", old), _row(3.0, "T2", 2), _row(3.0, "T3", 1)]
    assert current_level(rows, TH, NOW)["status"] == "chua_du"
    rows[0] = _row(3.0, "T1", LEVEL_WINDOW_DAYS - 1)
    assert current_level(rows, TH, NOW)["status"] == "ok"


@pytest.mark.parametrize("reason", sorted(r.value for r in REVIEW_TRIGGERS))
def test_a_score_the_machine_flagged_stays_out_until_a_teacher_settles_it(reason: str) -> None:
    good = [_row(3.0, "T1"), _row(3.0, "T2")]
    flagged = _row(5.5, "T3", reasons=[reason])
    assert current_level([*good, flagged], TH, NOW)["status"] == "chua_du"

    settled = {**flagged, "teacher_verified": True}
    lv = current_level([*good, settled], TH, NOW)
    assert lv["status"] == "ok" and lv["count"] == 3


def test_a_quality_check_that_asked_for_a_human_stays_out() -> None:
    rows = [_row(3.0, "T1"), _row(3.0, "T2"), _row(3.0, "T3", qc_review=True)]
    assert current_level(rows, TH, NOW)["status"] == "chua_du"


def test_the_old_per_response_boundary_flag_does_not_keep_a_score_out() -> None:
    """Responses stored before D119 all carry it; it says nothing about the audio."""
    legacy = [ReasonCode.SCORE_NEAR_BOUNDARY.value]
    rows = [_row(3.0, f"T{i}", reasons=legacy) for i in range(3)]
    assert current_level(rows, TH, NOW)["status"] == "ok"


def test_a_response_without_a_score_is_not_a_measurement() -> None:
    rows = [_row(3.0, "T1"), _row(3.0, "T2"), _row(None, "T3")]
    assert current_level(rows, TH, NOW)["status"] == "chua_du"


# ---------------------------------------------------------------- through the application


@pytest.fixture
def m(tmp_path, monkeypatch):
    return boot(tmp_path, monkeypatch)


def _settle(response_id: str, score: float, task: str, **fields) -> None:
    """Give a submitted response a known result.

    The response is a real one, submitted through the API and written by the
    pipeline; what is tested here is the aggregate over several of them, so
    its score, task and flags are then set to known values in its document,
    the same fields the pipeline and a review write (`assessment`, `reasons`,
    `qc.qc_status`, `status`).
    """
    responses = store()["response"]
    doc = responses.find_one({"response_id": response_id})
    assert doc is not None, "bài nộp chưa được ghi"
    assessment = doc.get("assessment") or {}
    assessment.update(
        {
            "overall_0_6": score,
            "overall_band": fields.pop("band", "B1"),
            "teacher_verified": fields.pop("verified", False),
        }
    )
    qc = {**(doc.get("qc") or {}), "qc_status": fields.pop("qc_status", "PASS")}
    sets = {
        "assessment": assessment,
        "qc": qc,
        "task_id": task,
        "reasons": fields.pop("reasons", []),
        "status": fields.pop("status", "COMPLETED"),
        **fields,
    }
    responses.update_one({"response_id": response_id}, {"$set": sets})


def _answers(client, scores: list[float], **fields) -> list[str]:
    ids = []
    for i, score in enumerate(scores):
        rid = submit_assessment(client)
        _settle(rid, score, f"T{i}", **fields)
        ids.append(rid)
    return ids


@pytest.mark.integration
def test_the_progress_page_states_a_level_only_from_three_responses(m) -> None:
    c = login_as(m, "SV-001")
    assert c.get("/api/v1/me/progress").json()["level"]["status"] == "chua_du"

    _answers(c, [3.1, 3.9])
    lv = c.get("/api/v1/me/progress").json()["level"]
    assert lv["status"] == "chua_du" and lv["count"] == 2 and lv["band"] is None

    rid = submit_assessment(c)
    _settle(rid, 3.3, "T9")
    lv = c.get("/api/v1/me/progress").json()["level"]
    assert lv["status"] == "ok" and lv["band"] == "B1"
    assert lv["score"] == pytest.approx((3.1 + 3.9 + 3.3) / 3, abs=0.005)
    assert lv["near_boundary"] is False


@pytest.mark.integration
def test_the_level_reads_what_is_stored_flags_age_and_all(m) -> None:
    c = login_as(m, "SV-001")
    good = _answers(c, [3.0, 3.0])
    old = (datetime.now(UTC) - timedelta(days=LEVEL_WINDOW_DAYS + 2)).isoformat(timespec="seconds")

    flagged = submit_assessment(c)
    _settle(flagged, 5.5, "T7", reasons=["ASR_LOW_CONFIDENCE"], status="REVIEW_REQUIRED")
    stale = submit_assessment(c)
    _settle(stale, 5.5, "T8", created_at=old)
    held = submit_assessment(c)
    _settle(held, 5.5, "T6", qc_status="REVIEW", status="REVIEW_REQUIRED")
    assert c.get("/api/v1/me/progress").json()["level"]["status"] == "chua_du"

    # A teacher settles the flagged one: its score is theirs now and counts.
    _settle(flagged, 3.6, "T7", reasons=["ASR_LOW_CONFIDENCE"], verified=True)
    lv = c.get("/api/v1/me/progress").json()["level"]
    assert lv["status"] == "ok" and sorted(lv["response_ids"]) == sorted([*good, flagged])
    assert lv["score"] == pytest.approx(3.2, abs=0.005)


@pytest.mark.integration
def test_a_level_is_built_only_from_the_learners_own_responses(m) -> None:
    mine = login_as(m, "SV-001")
    other = login_as(m, "SV-002")
    _answers(other, [5.0, 5.0, 5.0])
    assert mine.get("/api/v1/me/progress").json()["level"]["status"] == "chua_du"
    assert other.get("/api/v1/me/progress").json()["level"]["band"] == "C1"


@pytest.mark.integration
def test_the_class_roster_shows_each_level_and_marks_the_ones_near_a_boundary(m) -> None:
    teacher = login_as(m, "GV-01", "teacher")
    admin = login_as(m, "QT-01", "admin")
    clear = login_as(m, "SV-001")
    near = login_as(m, "SV-002")
    login_as(m, "SV-003")
    cid = make_class(teacher)["class_id"]
    people = [email_of(n) for n in ("SV-001", "SV-002", "SV-003")]
    assert admin.post(f"/api/v1/classes/{cid}/members", json={"people": people}).status_code == 200

    _answers(clear, [3.2, 3.2, 3.3])
    _answers(near, [3.7, 3.7, 3.7])

    members = {r["email"]: r for r in teacher.get(f"/api/v1/classes/{cid}").json()["members"]}
    assert members[email_of("SV-001")]["level"] == {
        "band": "B1",
        "score": 3.23,
        "near_boundary": False,
        "count": 3,
    }
    assert members[email_of("SV-002")]["level"]["near_boundary"] is True
    assert members[email_of("SV-002")]["level"]["band"] == "B1"
    # No level yet is no entry, not a guess.
    assert members[email_of("SV-003")]["level"] is None


@pytest.mark.integration
def test_an_archived_class_shows_no_level(m) -> None:
    """D108: an archived class gives its teachers nothing about its members' work."""
    teacher = login_as(m, "GV-01", "teacher")
    student = login_as(m, "SV-001")
    cid = join(teacher, student)
    _answers(student, [3.2, 3.2, 3.3])
    assert teacher.get(f"/api/v1/classes/{cid}").json()["members"][0]["level"]["band"] == "B1"

    assert teacher.post(f"/api/v1/classes/{cid}/archive").json() == {"archived": True}
    admin = login_as(m, "QT-01", "admin")
    kept = admin.get(f"/api/v1/classes/{cid}").json()
    assert kept["archived"] is True and kept["members"][0]["level"] is None


@pytest.mark.integration
def test_level_rows_ask_once_for_a_whole_class(m) -> None:
    """The repository query itself: per account, newest first, scored only."""
    a = login_as(m, "SV-001")
    b = login_as(m, "SV-002")
    first, second = _answers(a, [3.0, 4.0])
    _answers(b, [2.0])
    unscored = submit_assessment(a)
    store()["response"].update_one(
        {"response_id": unscored}, {"$set": {"assessment.overall_0_6": None}}
    )

    ids = [account_id(m, "SV-001"), account_id(m, "SV-002"), "khong-co-ai"]
    since = (datetime.now(UTC) - timedelta(days=1)).isoformat(timespec="seconds")
    repo = svc().repo
    rows = repo.level_rows(ids, since)
    assert [r["response_id"] for r in rows[ids[0]]] == [second, first]
    assert [r["overall_0_6"] for r in rows[ids[1]]] == [2.0]
    assert rows["khong-co-ai"] == []
    assert set(rows[ids[0]][0]) == {
        "response_id",
        "task_id",
        "created_at",
        "overall_0_6",
        "teacher_verified",
        "reasons",
        "qc_review",
    }
    assert repo.level_rows([], since) == {}
