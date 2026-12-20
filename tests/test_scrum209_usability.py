"""SCRUM-209, rubric TC2.7: the usability test run inside SpeakUp.

The pure part (the SUS score, what counts as completed, the figures of a round)
is checked first; then the whole flow on a real MongoDB: a newcomer agrees, makes
an account, joins a class, submits, learns a lesson of the path, practises,
finds the progress page and fills the SUS form, with nobody beside them, and the
administrator reads the figures and the CSV.
"""

from __future__ import annotations

import pytest
from dbutil import email_of
from fastapi.testclient import TestClient
from react_bundle import boot as shell_boot
from react_bundle import bundle_text
from test_billing import boot
from test_lessons_integration import PASSWORD, scored
from test_lessons_integration import account_id as account_of
from test_lessons_integration import login_as as _login_as

from aicefr.contracts import Band, Criterion
from aicefr.research.usability import (
    DONE,
    HELPED,
    NOT_APPLICABLE,
    SKIPPED,
    completed,
    model_figures,
    round_figures,
    sus_score,
    tasks_of,
    unaided,
    visited,
)
from aicefr.storage.auth_repository import Role

# ================================================================= the pure part


@pytest.mark.unit
def test_sus_score_follows_brooke():
    assert sus_score([5, 1] * 5) == 100.0
    assert sus_score([1, 5] * 5) == 0.0
    assert sus_score([3] * 10) == 50.0
    # Odd items count (a - 1), even items (5 - a): 4,2,4,2... is 3 * 10 * 2.5.
    assert sus_score([4, 2] * 5) == 75.0
    with pytest.raises(ValueError):
        sus_score([3] * 9)
    with pytest.raises(ValueError):
        sus_score([0] + [3] * 9)


def _step(key, outcome, took_s, errors=0):
    return {
        "key": key,
        "outcome": outcome,
        "started_at": "2026-12-15T09:00:00+00:00",
        "finished_at": f"2026-12-15T09:{took_s // 60:02d}:{took_s % 60:02d}+00:00",
        "hinted": outcome == HELPED,
        "errors": errors,
    }


@pytest.mark.unit
def test_a_task_past_twice_its_standard_time_is_not_completed():
    # S2's standard is 60 s: 119 s still counts, 121 s is what an observer would stop.
    assert completed(_step("S2", DONE, 119)) and unaided(_step("S2", DONE, 119))
    assert not completed(_step("S2", DONE, 121))
    assert completed(_step("S2", HELPED, 30)) and not unaided(_step("S2", HELPED, 30))
    assert not completed(_step("S2", SKIPPED, 10))


@pytest.mark.unit
def test_a_visit_task_counts_only_its_own_pages():
    s7, s5, s6 = (t for t in tasks_of("student") if t.key in ("S7", "S5", "S6"))
    assert visited(s7, "/practice/lessons/l-1?from=path") and not visited(s7, "/practice")
    assert visited(s5, "/responses/abc123/drill")
    # A lesson is S7's: opening one must not close S5 the moment S7 is done.
    assert not visited(s5, "/practice/lessons/l-1")
    assert not visited(s5, "/practice")
    assert visited(s6, "/my-progress/") and not visited(s6, "/my-progress/other")


@pytest.mark.unit
def test_round_figures_leave_out_tasks_that_do_not_apply():
    sessions = [
        {
            "steps": [
                _step("S1", NOT_APPLICABLE, 0),
                _step("S2", DONE, 30),
                _step("S3", HELPED, 60, errors=0),
                _step("S7", DONE, 40, errors=2),
            ],
            "sus": {"score": 85.0},
        },
        # S3 is still on this participant's screen: neither success nor failure yet.
        {"steps": [_step("S2", SKIPPED, 50), _step("S3", None, 30)], "sus": None},
    ]
    f = round_figures(sessions)
    assert (f["participants"], f["finished"], f["tasks"], f["open"]) == (2, 1, 4, 1)
    assert f["completion_rate"] == 0.5  # S2 and S7 alone, unaided
    assert f["completion_rate_with_help"] == 0.75
    assert f["errors_per_task"] == 0.5
    assert f["sus_mean"] == 85.0
    assert f["per_task"]["S2"] == {
        **f["per_task"]["S2"],
        "attempts": 2,
        "unaided": 1,
        "not_completed": 1,
        "median_s": 30.0,
    }


@pytest.mark.unit
def test_model_figures_compare_the_model_with_the_teacher():
    rows = [
        {"model_band": "B1", "teacher_band": "B1", "scoring_s": 20},
        {"model_band": "B2", "teacher_band": "B1", "scoring_s": 40},
        {"model_band": "C1", "teacher_band": "A2", "scoring_s": 30},
        {"model_band": "B1", "teacher_band": None, "scoring_s": None},
    ]
    f = model_figures(rows)
    assert (f["recordings"], f["scored"], f["reviewed"]) == (4, 4, 3)
    assert f["exact_rate"] == round(1 / 3, 4) and f["within_one_rate"] == round(2 / 3, 4)
    assert (f["scoring_s_median"], f["scoring_s_max"]) == (30.0, 40.0)


# ================================================================= the flow, real MongoDB


@pytest.fixture
def m(tmp_path, monkeypatch):
    return boot(tmp_path, monkeypatch)


def login_as(m, name: str, role: str = "student") -> TestClient:
    return _login_as(m, name, role, school=False)


def start(c: TestClient, round_no: int = 1) -> dict:
    r = c.post("/api/v1/usability/start", json={"round": round_no, "agree": True})
    assert r.status_code == 200, r.text
    return r.json()


def me(c: TestClient, path: str | None = None) -> dict:
    r = c.get("/api/v1/usability/me", params={"path": path} if path else None)
    assert r.status_code == 200, r.text
    return r.json()


def class_code(m) -> str:
    teacher = login_as(m, "GV-01", "teacher")
    cid = teacher.post("/api/v1/classes", json={"name": "Nhóm thử"}).json()["class_id"]
    return teacher.post(f"/api/v1/classes/{cid}/code").json()["join_code"]


@pytest.mark.integration
def test_a_newcomer_goes_through_every_task_alone(m):
    code = class_code(m)
    c = TestClient(m.app)
    first = start(c)
    assert (first["code"], first["task"]["key"], first["total"]) == (None, "S1", 6)

    # S1: the account is made after the participant agreed, so it counts as theirs.
    m.app.state.auth_repo.create_account(email_of("SV-100"), PASSWORD, Role.STUDENT)
    assert c.post(
        "/api/v1/auth/login", json={"email": email_of("SV-100"), "password": PASSWORD}
    ).is_success
    now = me(c)
    assert (now["code"], now["task"]["key"], now["done"]) == ("P01", "S2", 1)
    assert now["task"]["hint"]  # where to look, shown with the goal

    # S2: joining by the code shows in the audit log.
    assert c.post("/api/v1/me/classes/join", json={"code": code}).is_success
    assert me(c)["task"]["key"] == "S3"

    # S3: a stored recording. It is saved scored at B1 here, as the worker would.
    acc = account_of(m, "SV-100")
    m.repo.save(scored("ut-1", Band.B1, [Criterion.RANGE]), "P3", account_id=acc)
    assert me(c)["task"]["key"] == "S7"

    # S7: a lesson of the path. The same page does not close S5 as well.
    assert me(c, "/practice")["task"]["key"] == "S7"  # the path itself is not a lesson
    assert me(c, "/practice/lessons/l-1")["task"]["key"] == "S5"
    assert me(c, "/practice/lessons/l-1")["task"]["key"] == "S5"
    assert me(c, "/practice/phrases")["task"]["key"] == "S6"
    assert c.post("/api/v1/usability/me/note", json={"key": "S5", "note": "=1+1"}).is_success

    # S6, then the form; the form is refused before every task is behind.
    assert me(c, "/my-progress")["state"] == "sus"
    sent = c.post("/api/v1/usability/me/sus", json={"answers": [5, 1] * 5, "hardest": "ít"})
    assert sent.status_code == 200 and sent.json()["score"] == 100.0
    assert sent.json()["state"] == "thanks"
    again = c.post("/api/v1/usability/me/sus", json={"answers": [5, 1] * 5})
    assert again.status_code == 409

    admin = login_as(m, "QT-01", "admin")
    report = admin.get("/api/v1/admin/usability").json()
    f = report["figures"]["1"]
    assert (f["participants"], f["finished"], f["tasks"]) == (1, 1, 6)
    assert f["completion_rate"] == 1.0 and f["sus_mean"] == 100.0
    assert [t["key"] for t in report["tasks"]] == ["S1", "S2", "S3", "S7", "S5", "S6"]
    row = report["sessions"][0]
    # Named by the account, to match the survey sheet; never its id or token.
    assert row["email"] == email_of("SV-100")
    assert "account_id" not in row and "token_hash" not in row
    assert [r["model_band"] for r in report["recordings"]] == ["B1"]
    assert report["recordings"][0]["email"] == email_of("SV-100")

    people = admin.get("/api/v1/admin/usability/export?kind=people&round=1")
    assert people.headers["content-disposition"].endswith('usability-people-round1.csv"')
    header, line = people.text.splitlines()[:2]
    assert header.startswith("name,email,round,device,started_at,S1_outcome,S1_seconds")
    assert f",{email_of('SV-100')},1,desktop," in line
    assert ",5,1,5,1,5,1,5,1,5,1,100.0,ít," in line
    assert "'=1+1" not in line and "S5: =1+1" in line  # the notes cell starts with "S5:"
    recordings = admin.get("/api/v1/admin/usability/export?kind=recordings").text
    assert email_of("SV-100") in recordings and ",B1," in recordings


@pytest.mark.integration
def test_a_returning_student_skips_what_is_already_behind_them(m):
    code = class_code(m)
    student = login_as(m, "SV-200")
    student.post("/api/v1/me/classes/join", json={"code": code})
    now = start(student)
    assert (now["task"]["key"], now["total"], now["done"]) == ("S3", 4, 0)


@pytest.mark.integration
def test_a_session_begun_before_s4_was_dropped_moves_past_it(m):
    student = login_as(m, "SV-300")
    start(student)
    acc = account_of(m, "SV-300")
    col = m.repo.db["usability_session"]
    sess = col.find_one({"account_id": acc})
    at, steps = sess["at"], sess["steps"]
    # The participant sits on the old S4 (name the band) when the new code ships.
    old = {**steps[at], "key": "S4"}
    col.update_one({"account_id": acc}, {"$set": {"steps": [*steps[:at], old, *steps[at:]]}})
    assert me(student)["task"]["key"] == "S2"  # no 500 on the dropped key
    assert col.find_one({"account_id": acc})["steps"][at]["outcome"] == "n/a"


@pytest.mark.integration
def test_who_may_take_part_and_who_reads_the_results(m):
    stranger = TestClient(m.app)
    assert stranger.get("/api/v1/usability/me").status_code == 404
    refused = stranger.post("/api/v1/usability/start", json={"round": 1, "agree": False})
    assert refused.status_code == 422
    teacher = login_as(m, "GV-02", "teacher")
    assert start(teacher)["state"] == "wrong_role"
    assert "usability.js" not in teacher.get("/teach/review").text  # staff pages: no panel
    student = login_as(m, "SV-400")
    start(student)
    assert student.get("/api/v1/admin/usability").status_code == 403
    assert student.get("/api/v1/admin/usability/export").status_code == 403
    # Leaving takes the panel away from this browser.
    assert student.post("/api/v1/usability/me/leave").is_success
    assert student.get("/api/v1/usability/me").status_code == 404


@pytest.mark.integration
def test_the_start_page_and_the_panel_are_served(m):
    page = TestClient(m.app).get("/usability?round=2")
    assert page.status_code == 200 and 'data-screen="usability"' in page.text
    assert 'data-round="2"' in page.text and "Thực nghiệm · vòng" in bundle_text()
    # D136: the shell draws the task panel when the boot data says so.
    student = login_as(m, "SV-500")
    assert shell_boot(student.get("/practice").text)["usability"] is False
    start(student)
    assert shell_boot(student.get("/practice").text)["usability"] is True
    admin = login_as(m, "QT-02", "admin")
    assert admin.get("/admin/usability").status_code == 200


@pytest.mark.integration
def test_erasing_an_account_erases_its_sessions(m):
    student = login_as(m, "SV-600")
    start(student)
    acc = account_of(m, "SV-600")
    assert m.repo.db["usability_session"].count_documents({"account_id": acc}) == 1
    m.repo.erase_account_data(acc, "admin-x")
    assert m.repo.db["usability_session"].count_documents({"account_id": acc}) == 0
