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
    UNTRUSTED,
    current_level,
    next_task,
)
from aicefr.review.router import REVIEW_TRIGGERS
from aicefr.services.core.assessment.context import svc

NOW = datetime(2026, 12, 7, 9, 0, tzinfo=UTC)
TH = {"A1_A2": 1.75, "A2_B1": 2.75, "B1_B2": 3.75, "B2_C1": 4.75, "C1_C2": 5.75}


def _row(score: float | None, task: str, days_ago: float = 1.0, **more) -> dict:
    return {
        "response_id": f"r-{task}-{days_ago}",
        "task_id": task,
        "overall_score": score,
        "created_at": (NOW - timedelta(days=days_ago)).isoformat(timespec="seconds"),
        "reasons": [],
        "qc_review": False,
        "teacher_verified": False,
        **more,
    }


# ---------------------------------------------------------------- the rule itself


@pytest.mark.unit
def test_fewer_than_three_responses_state_no_level() -> None:
    lv = current_level([_row(3.1, "T1"), _row(3.9, "T2")], TH, NOW)
    assert lv["status"] == "chua_du" and lv["band"] is None and lv["score"] is None
    assert (lv["count"], lv["needed"]) == (2, LEVEL_MIN_RESULTS)
    assert lv["near_boundary"] is False


@pytest.mark.unit
def test_the_level_is_the_mean_of_the_recent_responses_as_one_band() -> None:
    """One response jumped into B2; the four together are a B1."""
    rows = [_row(3.1, "T1", 4), _row(3.9, "T2", 3), _row(3.3, "T3", 2), _row(3.5, "T4", 1)]
    lv = current_level(rows, TH, NOW)
    assert lv["status"] == "ok"
    assert lv["score"] == pytest.approx(3.45)
    assert lv["band"] == "B1" and lv["count"] == 4
    assert lv["near_boundary"] is False
    assert lv["response_ids"] == [r["response_id"] for r in reversed(rows)]


CATALOGUE = [("A2-1", "A2"), ("B1-1", "B1"), ("B1-2", "B1"), ("B1-3", "B1"), ("B2-1", "B2")]


@pytest.mark.unit
def test_the_next_task_is_one_of_the_band_last_answered_that_adds_a_measurement() -> None:
    """D124: answering B1-1 again would replace its score, not add one; B1-2 adds one."""
    rows = [_row(3.2, "A2-1", 3), _row(3.4, "B1-1", 1)]
    assert next_task(rows, CATALOGUE, NOW) == "B1-2"


@pytest.mark.unit
def test_the_next_task_leaves_the_band_when_that_band_is_used_up() -> None:
    rows = [_row(3.2, "B1-1", 3), _row(3.4, "B1-2", 2), _row(3.3, "B1-3", 1)]
    assert next_task(rows, CATALOGUE, NOW) == "A2-1"


@pytest.mark.unit
def test_a_task_answered_before_the_window_may_be_suggested_again() -> None:
    rows = [_row(3.2, "B1-2", LEVEL_WINDOW_DAYS + 2), _row(3.4, "B1-1", 1)]
    assert next_task(rows, CATALOGUE, NOW) == "B1-2"


@pytest.mark.unit
def test_a_response_on_a_task_no_longer_in_the_catalogue_still_gets_a_suggestion() -> None:
    assert next_task([_row(3.4, "gone", 1)], CATALOGUE, NOW) == "A2-1"


@pytest.mark.unit
def test_no_response_in_the_window_and_no_task_left_give_no_suggestion() -> None:
    assert next_task([], CATALOGUE, NOW) is None
    assert next_task([_row(None, "B1-1", 1)], CATALOGUE, NOW) is None
    assert next_task([_row(3.0, t, 1) for t, _ in CATALOGUE], CATALOGUE, NOW) is None


@pytest.mark.unit
def test_a_level_close_to_a_boundary_is_marked_for_a_teacher() -> None:
    lv = current_level([_row(3.7, "T1"), _row(3.7, "T2"), _row(3.7, "T3")], TH, NOW)
    assert lv["band"] == "B1" and lv["near_boundary"] is True
    assert abs(lv["score"] - TH["B1_B2"]) <= LEVEL_MARGIN

    clear = current_level([_row(3.2, "T1"), _row(3.2, "T2"), _row(3.3, "T3")], TH, NOW)
    assert clear["near_boundary"] is False


@pytest.mark.unit
def test_only_the_newest_four_count() -> None:
    rows = [_row(5.0, f"T{i}", days_ago=i) for i in (9, 8)]
    rows += [_row(3.0, f"T{i}", days_ago=i) for i in (4, 3, 2, 1)]
    lv = current_level(rows, TH, NOW)
    assert lv["count"] == LEVEL_MAX_RESULTS and lv["score"] == 3.0


@pytest.mark.unit
def test_the_same_task_answered_again_is_one_measurement() -> None:
    """Three takes of one task are the same question three times, not a level."""
    rows = [_row(3.0, "T1", 3), _row(3.2, "T1", 2), _row(3.4, "T1", 1)]
    assert current_level(rows, TH, NOW)["status"] == "chua_du"

    rows += [_row(3.0, "T2", 5), _row(3.2, "T3", 4)]
    lv = current_level(rows, TH, NOW)
    # The latest take of T1 (3.4) stands for it.
    assert lv["count"] == 3 and lv["score"] == pytest.approx((3.4 + 3.0 + 3.2) / 3, abs=0.005)


@pytest.mark.unit
def test_a_response_older_than_the_window_is_who_the_learner_was() -> None:
    old = LEVEL_WINDOW_DAYS + 1
    rows = [_row(3.0, "T1", old), _row(3.0, "T2", 2), _row(3.0, "T3", 1)]
    assert current_level(rows, TH, NOW)["status"] == "chua_du"
    rows[0] = _row(3.0, "T1", LEVEL_WINDOW_DAYS - 1)
    assert current_level(rows, TH, NOW)["status"] == "ok"


@pytest.mark.unit
@pytest.mark.parametrize("reason", sorted(r.value for r in REVIEW_TRIGGERS))
def test_a_score_the_machine_flagged_stays_out_until_a_teacher_settles_it(reason: str) -> None:
    good = [_row(3.0, "T1"), _row(3.0, "T2")]
    flagged = _row(5.5, "T3", reasons=[reason])
    assert current_level([*good, flagged], TH, NOW)["status"] == "chua_du"

    settled = {**flagged, "teacher_verified": True}
    lv = current_level([*good, settled], TH, NOW)
    assert lv["status"] == "ok" and lv["count"] == 3


@pytest.mark.unit
def test_a_quality_check_that_asked_for_a_human_stays_out() -> None:
    rows = [_row(3.0, "T1"), _row(3.0, "T2"), _row(3.0, "T3", qc_review=True)]
    assert current_level(rows, TH, NOW)["status"] == "chua_du"


@pytest.mark.unit
def test_the_old_per_response_boundary_flag_does_not_keep_a_score_out() -> None:
    """Responses stored before D119 all carry it; it says nothing about the audio."""
    legacy = [ReasonCode.SCORE_NEAR_BOUNDARY.value]
    rows = [_row(3.0, f"T{i}", reasons=legacy) for i in range(3)]
    assert current_level(rows, TH, NOW)["status"] == "ok"


@pytest.mark.unit
def test_a_response_without_a_score_is_not_a_measurement() -> None:
    rows = [_row(3.0, "T1"), _row(3.0, "T2"), _row(None, "T3")]
    assert current_level(rows, TH, NOW)["status"] == "chua_du"


# ---------------------------------------------------------------- through the application


# SCRUM-189: the band is read from the number that is shown


@pytest.mark.unit
def test_the_level_band_is_the_band_of_the_mean_that_is_shown() -> None:
    """A mean of 2.7475 is shown as 2.75, which is B1: it used to say 2.75 and A2."""
    rows = [_row(2.74, "T1"), _row(2.75, "T2"), _row(2.75, "T3"), _row(2.75, "T4")]
    lv = current_level(rows, TH, NOW)
    assert (lv["score"], lv["band"]) == (2.75, "B1")


@pytest.mark.unit
def test_a_confirmed_result_stored_before_the_rounding_fix_still_counts() -> None:
    """2.75 beside A2 is how the machine itself wrote a score just under the boundary.

    A teacher who agreed with it moved nothing, so the response stays in the
    level; a band further away is still a band the teacher moved.
    """
    rows = [_row(3.0, "T1"), _row(3.0, "T2")]
    old = _row(2.75, "T3", teacher_verified=True, overall_band="A2")
    assert current_level([*rows, old], TH, NOW)["count"] == 3
    above = _row(2.74, "T3", teacher_verified=True, overall_band="B1")
    assert current_level([*rows, above], TH, NOW)["count"] == 2
    moved = _row(2.75, "T3", teacher_verified=True, overall_band="B2")
    assert current_level([*rows, moved], TH, NOW)["count"] == 2


# SCRUM-187: what the level says about itself, and the one decision that leaves no score


@pytest.mark.unit
def test_a_band_a_teacher_moved_without_a_score_is_no_measurement() -> None:
    """The machine said 3.0 (B1); the teacher said B2 and gave no number. The
    machine's number is the one thing known to be wrong, so it does not go
    into a mean."""
    rows = [_row(3.0, "T1"), _row(3.0, "T2")]
    moved = _row(3.0, "T3", teacher_verified=True, overall_band="B2")
    assert current_level([*rows, moved], TH, NOW)["status"] == "chua_du"

    # A band that agrees with the score, and a decision stored before bands
    # were kept beside it, both still count.
    kept = _row(3.0, "T3", teacher_verified=True, overall_band="B1")
    assert current_level([*rows, kept], TH, NOW)["count"] == 3
    bare = _row(3.0, "T3", teacher_verified=True)
    assert current_level([*rows, bare], TH, NOW)["count"] == 3


@pytest.mark.unit
def test_the_level_says_what_waits_for_a_teacher_and_what_was_answered_again() -> None:
    flag = sorted(UNTRUSTED)[0]
    rows = [
        _row(3.0, "T1", 1),
        _row(3.2, "T1", 2),
        _row(3.4, "T1", 3),
        _row(3.0, "T2", 4, reasons=[flag]),
        _row(3.0, "T3", 5, qc_review=True),
        # Settled, old, or without a score: none of these waits for anybody.
        _row(3.0, "T4", 6, reasons=[flag], teacher_verified=True, overall_band="B1"),
        _row(3.0, "T5", LEVEL_WINDOW_DAYS + 1, reasons=[flag]),
        _row(None, "T6", 7, reasons=[flag]),
    ]
    lv = current_level(rows, TH, NOW)
    assert (lv["status"], lv["count"]) == ("chua_du", 2)
    assert lv["waiting"] == 2
    assert lv["repeats"] == 2


@pytest.mark.unit
def test_the_level_names_the_responses_it_was_read_from_newest_first() -> None:
    rows = [
        _row(3.0, "T1", 3),
        _row(4.0, "T2", 1, teacher_verified=True, overall_band="B2"),
        _row(3.5, "T3", 2),
    ]
    lv = current_level(rows, TH, NOW)
    assert [r["task_id"] for r in lv["responses"]] == ["T2", "T3", "T1"]
    assert [r["response_id"] for r in lv["responses"]] == lv["response_ids"]
    assert lv["responses"][0] == {
        "response_id": "r-T2-1",
        "task_id": "T2",
        "created_at": rows[1]["created_at"],
        "overall_score": 4.0,
        "band": "B2",
        "teacher_verified": True,
    }
    # A row without a stored band gets the band of its score.
    assert lv["responses"][1]["band"] == "B1"
    assert (lv["waiting"], lv["repeats"]) == (0, 0)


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
            "overall_score": score,
            "overall_band": fields.pop("band", "B1"),
            "teacher_verified": fields.pop("verified", False),
        }
    )
    qc = {**(doc.get("audio_quality") or {}), "qc_status": fields.pop("qc_status", "PASS")}
    sets = {
        "assessment": assessment,
        "audio_quality": qc,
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
    level = members[email_of("SV-001")]["level"]
    assert {k: level[k] for k in ("band", "score", "near_boundary", "count")} == {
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
        {"response_id": unscored}, {"$set": {"assessment.overall_score": None}}
    )

    ids = [account_id(m, "SV-001"), account_id(m, "SV-002"), "khong-co-ai"]
    since = (datetime.now(UTC) - timedelta(days=1)).isoformat(timespec="seconds")
    repo = svc().repo
    rows = repo.level_rows(ids, since)
    assert [r["response_id"] for r in rows[ids[0]]] == [second, first]
    assert [r["overall_score"] for r in rows[ids[1]]] == [2.0]
    assert rows["khong-co-ai"] == []
    assert set(rows[ids[0]][0]) == {
        "response_id",
        "task_id",
        "created_at",
        "overall_score",
        "overall_band",
        "teacher_verified",
        "reasons",
        "qc_review",
    }
    assert repo.level_rows([], since) == {}


# ------------------------------------------------- SCRUM-187: a teacher looks, and decides


def _class_of(m, *students: str):
    """A teacher, their class, and its members by student code."""
    teacher = login_as(m, "GV-01", "teacher")
    admin = login_as(m, "QT-01", "admin")
    clients = [login_as(m, code) for code in students]
    cid = make_class(teacher)["class_id"]
    people = [email_of(code) for code in students]
    assert admin.post(f"/api/v1/classes/{cid}/members", json={"people": people}).status_code == 200
    return teacher, cid, clients


def _level_of(teacher, cid: str, code: str) -> dict | None:
    members = teacher.get(f"/api/v1/classes/{cid}").json()["members"]
    return next(r for r in members if r["email"] == email_of(code))["level"]


@pytest.mark.integration
def test_the_roster_names_the_responses_a_level_was_read_from(m) -> None:
    teacher, cid, [student] = _class_of(m, "SV-001")
    ids = _answers(student, [3.7, 3.7])
    # One on a task the bank holds, so the roster can say which prompt it was.
    real = submit_assessment(student)
    _settle(real, 3.7, "P3")

    level = _level_of(teacher, cid, "SV-001")
    assert level["near_boundary"] is True
    rows = level["responses"]
    assert [r["response_id"] for r in rows] == [real, *reversed(ids)]
    assert rows[0]["task_title"] == svc().tasks.get("P3").title
    assert rows[1]["task_title"] is None  # a task the bank no longer holds
    assert {(r["overall_score"], r["band"], r["teacher_verified"]) for r in rows} == {
        (3.7, "B1", False)
    }


@pytest.mark.integration
def test_a_teacher_confirms_or_corrects_a_completed_response(m) -> None:
    """The responses behind a level are COMPLETED: listening has to be able to end in a decision."""
    teacher, cid, [student] = _class_of(m, "SV-001")
    first, second, third = _answers(student, [3.7, 3.7, 3.7])
    assert store()["response"].find_one({"response_id": first})["status"] == "COMPLETED"

    # Agreeing: the score stays, the result is the teacher's from now on.
    r = teacher.post(f"/api/v1/review/{first}", json={"reason": "đã nghe lại, đúng mức"})
    assert r.status_code == 200, r.text
    doc = store()["response"].find_one({"response_id": first})
    assert doc["status"] == "COMPLETED"
    assert doc["assessment"]["teacher_verified"] is True
    assert doc["assessment"]["overall_score"] == 3.7
    assert doc["account_id"] == account_id(m, "SV-001")  # the owner is kept

    # Correcting: the band follows the score, and the level reads the new score.
    r = teacher.post(
        f"/api/v1/review/{second}", json={"new_score": 4.3, "reason": "máy chấm thấp hơn thực tế"}
    )
    assert r.status_code == 200, r.text
    assert r.json()["assessment"]["overall_band"] == "B2"
    level = _level_of(teacher, cid, "SV-001")
    assert level["score"] == pytest.approx((3.7 + 4.3 + 3.7) / 3, abs=0.005)
    state = {r["response_id"]: r["teacher_verified"] for r in level["responses"]}
    assert state == {first: True, second: True, third: False}

    [decision] = teacher.get(f"/api/v1/responses/{second}/history").json()
    assert (decision["old_score"], decision["new_score"]) == (3.7, 4.3)
    assert (decision["old_band"], decision["new_band"]) == ("B1", "B2")

    # Decided once: a second decision is refused and changes nothing.
    again = teacher.post(
        f"/api/v1/review/{second}", json={"new_score": 2.0, "reason": "đổi ý lần nữa"}
    )
    assert again.status_code == 409, again.text
    assert (
        store()["response"].find_one({"response_id": second})["assessment"]["overall_score"] == 4.3
    )
    assert len(teacher.get(f"/api/v1/responses/{second}/history").json()) == 1


@pytest.mark.integration
@pytest.mark.parametrize("status", ["REJECTED", "FAILED", "QUEUED", "RUNNING"])
def test_only_a_waiting_or_a_machine_only_result_takes_a_decision(m, status: str) -> None:
    teacher, _cid, [student] = _class_of(m, "SV-001")
    rid = submit_assessment(student)
    _settle(rid, 3.2, "T1", status=status)
    r = teacher.post(f"/api/v1/review/{rid}", json={"reason": "thử duyệt bài không chờ duyệt"})
    assert r.status_code == 409, r.text
    doc = store()["response"].find_one({"response_id": rid})
    assert doc["status"] == status and not doc["assessment"]["teacher_verified"]


@pytest.mark.integration
def test_a_completed_response_outside_the_teachers_classes_is_not_theirs_to_decide(m) -> None:
    teacher, _cid, _ = _class_of(m, "SV-001")
    stranger = login_as(m, "SV-002")
    [rid] = _answers(stranger, [3.2])
    r = teacher.post(f"/api/v1/review/{rid}", json={"reason": "bài của lớp khác"})
    assert r.status_code == 404
    assert not store()["response"].find_one({"response_id": rid})["assessment"]["teacher_verified"]


@pytest.mark.integration
def test_a_band_moved_without_a_score_takes_the_response_out_of_the_level(m) -> None:
    teacher, cid, [student] = _class_of(m, "SV-001")
    first, _second, _third = _answers(student, [3.0, 3.0, 3.0])
    assert _level_of(teacher, cid, "SV-001")["count"] == 3

    r = teacher.post(
        f"/api/v1/review/{first}", json={"new_band": "B2", "reason": "nghe lại thấy B2"}
    )
    assert r.status_code == 200, r.text
    stored = store()["response"].find_one({"response_id": first})["assessment"]
    assert (stored["overall_score"], stored["overall_band"]) == (3.0, "B2")
    # Two measurements left: no level, rather than one built on a number the teacher overruled.
    assert _level_of(teacher, cid, "SV-001") is None
    lv = student.get("/api/v1/me/progress").json()["level"]
    assert (lv["status"], lv["count"], lv["waiting"]) == ("chua_du", 2, 0)


@pytest.mark.integration
def test_the_progress_page_says_what_waits_and_what_was_answered_again(m) -> None:
    c = login_as(m, "SV-001")
    for score in (3.0, 3.1, 3.2):
        _settle(submit_assessment(c), score, "T1")
    _settle(
        submit_assessment(c), 3.0, "T2", reasons=["ASR_LOW_CONFIDENCE"], status="REVIEW_REQUIRED"
    )
    lv = c.get("/api/v1/me/progress").json()["level"]
    assert (lv["status"], lv["count"], lv["needed"]) == ("chua_du", 1, 3)
    assert (lv["waiting"], lv["repeats"]) == (1, 2)


@pytest.mark.integration
def test_the_level_endpoint_names_the_next_task_until_there_is_a_level(m) -> None:
    """D124: the report of one response shows the level, and what to answer next for one."""
    c = login_as(m, "SV-001")
    lv = c.get("/api/v1/me/level").json()
    assert lv["status"] == "chua_du" and lv["next_task"] is None

    _answers(c, [3.1, 3.9])
    lv = c.get("/api/v1/me/level").json()
    active = {t["task_id"]: t for t in c.get("/api/v1/tasks").json()}
    assert (lv["status"], lv["count"], lv["needed"]) == ("chua_du", 2, 3)
    assert lv["next_task"]["task_id"] in active
    assert lv["next_task"]["band"] == active[lv["next_task"]["task_id"]]["band"]
    assert lv["next_task"] == c.get("/api/v1/me/progress").json()["level"]["next_task"]

    _settle(submit_assessment(c), 3.3, "T9")
    lv = c.get("/api/v1/me/level").json()
    assert lv["status"] == "ok" and lv["band"] == "B1" and lv["next_task"] is None


@pytest.mark.integration
def test_the_level_endpoint_is_the_callers_own_and_needs_a_login(m) -> None:
    a, b = login_as(m, "SV-001"), login_as(m, "SV-002")
    _answers(a, [3.1, 3.9, 3.3])
    assert a.get("/api/v1/me/level").json()["status"] == "ok"
    assert b.get("/api/v1/me/level").json()["count"] == 0
    from fastapi.testclient import TestClient

    assert TestClient(m.app).get("/api/v1/me/level").status_code == 401
