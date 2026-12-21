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
from test_lessons_integration import KEYWORDS, PASSWORD, READ, SAMPLE, record, scored
from test_lessons_integration import account_id as account_of
from test_lessons_integration import login_as as _login_as

from aicefr.contracts import Band, Criterion
from aicefr.research.usability import (
    DONE,
    HELPED,
    NOT_APPLICABLE,
    SKIPPED,
    Task,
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
    # No task of today's list checks a visit; the mechanism stays for the next one.
    task = Task("SX", "student", "goal", "hint", 60, "visit", "/x", (r"/responses/[^/]+/drill",))
    assert visited(task, "/responses/abc123/drill/?from=x")
    assert not visited(task, "/responses/abc123") and not visited(task, "/practice")


@pytest.mark.unit
def test_the_tasks_are_four_in_the_order_asked():
    assert [t.label for t in tasks_of("student")] == [
        "Tạo tài khoản bằng Google",
        "Tham gia lớp học",
        "Học một bài",
        "Nộp bài nói và xem điểm",
    ]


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
    c = _login_as(m, name, role, school=False)
    if role == "student":
        # Only Google accounts take part in the test: the participants here have one.
        google(m, name)
    return c


def google(m, name: str) -> None:
    m.app.state.auth_repo.link_identity(account_of(m, name), "google", f"sub-{name}")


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
    assert (first["code"], first["task"]["key"], first["total"]) == (None, "S1", 4)
    assert first["task"]["href"] == "/signup"

    # S1: the account is made after the participant agreed, so it counts as theirs.
    m.app.state.auth_repo.create_account(email_of("SV-100"), PASSWORD, Role.STUDENT)
    assert c.post(
        "/api/v1/auth/login", json={"email": email_of("SV-100"), "password": PASSWORD}
    ).is_success
    # An email-and-password account is not enough: the panel asks for Google first.
    waiting = me(c)
    assert (waiting["state"], waiting["task"]["key"], waiting["code"]) == ("google", "S1", None)
    google(m, "SV-100")
    now = me(c)
    assert (now["code"], now["task"]["key"], now["done"]) == ("P01", "S2", 1)
    assert now["task"]["hint"]  # where to look, shown with the goal
    assert now["task"]["href"] == "/my-classes"  # and one click to that screen

    # S2: joining by the code shows in the audit log.
    assert c.post("/api/v1/me/classes/join", json={"code": code}).is_success
    s7 = me(c)["task"]
    assert (s7["key"], s7["href"]) == ("S7", "/practice")

    # S7: a later step counts; the first step alone is not enough.
    assert me(c, "/practice/lessons/" + SAMPLE)["task"]["key"] == "S7"  # opening is not learning
    record(c, SAMPLE, READ)
    assert me(c)["task"]["key"] == "S7"
    record(c, SAMPLE, KEYWORDS)
    assert me(c)["task"]["key"] == "S3"
    assert c.post("/api/v1/usability/me/note", json={"key": "S7", "note": "=1+1"}).is_success

    # S3: a recording stored but not scored yet does not count; scored, it does.
    acc = account_of(m, "SV-100")
    pending = scored("ut-0", Band.B1, []).model_copy(update={"assessment": None})
    m.repo.save(pending, "P3", account_id=acc)
    assert me(c)["task"]["key"] == "S3"
    m.repo.save(scored("ut-1", Band.B1, [Criterion.RANGE]), "P3", account_id=acc)

    # Then the form; it is refused before every task is behind.
    assert me(c)["state"] == "sus"
    sent = c.post("/api/v1/usability/me/sus", json={"answers": [5, 1] * 5, "hardest": "ít"})
    assert sent.status_code == 200 and sent.json()["score"] == 100.0
    assert sent.json()["state"] == "thanks"
    again = c.post("/api/v1/usability/me/sus", json={"answers": [5, 1] * 5})
    assert again.status_code == 409

    admin = login_as(m, "QT-01", "admin")
    # Someone who started and never sent the form is left out of the report.
    start(login_as(m, "SV-101"))
    report = admin.get("/api/v1/admin/usability").json()
    f = report["figures"]["1"]
    assert (f["participants"], f["finished"], f["tasks"]) == (1, 1, 4)
    assert [s["email"] for s in report["sessions"]] == [email_of("SV-100")]
    assert f["completion_rate"] == 1.0 and f["sus_mean"] == 100.0
    assert [t["key"] for t in report["tasks"]] == ["S1", "S2", "S7", "S3"]
    row = report["sessions"][0]
    # Named by the account, to match the survey sheet; never its id or token.
    assert row["email"] == email_of("SV-100")
    assert "account_id" not in row and "token_hash" not in row
    assert [r["model_band"] for r in report["recordings"]] == [None, "B1"]
    assert report["recordings"][0]["email"] == email_of("SV-100")

    people = admin.get("/api/v1/admin/usability/export?kind=people&round=1")
    assert people.headers["content-disposition"].endswith('usability-people-round1.csv"')
    header, line = people.text.splitlines()[:2]
    assert header.startswith("name,email,round,device,started_at,S1_outcome,S1_seconds")
    assert f",{email_of('SV-100')},1,desktop," in line
    assert ",5,1,5,1,5,1,5,1,5,1,100.0,ít," in line
    assert "'=1+1" not in line and "S7: =1+1" in line  # the notes cell starts with "S7:"
    recordings = admin.get("/api/v1/admin/usability/export?kind=recordings").text
    assert email_of("SV-100") in recordings and ",B1," in recordings


@pytest.mark.integration
def test_the_class_code_set_by_an_admin_shows_at_the_class_task(m):
    code = class_code(m)
    admin = login_as(m, "QT-01", "admin")
    put = "/api/v1/admin/usability/class-code"
    assert admin.put(put, json={"code": "ZZZZZZ"}).status_code == 422  # no class has it
    saved = admin.put(put, json={"code": code.lower()})
    assert saved.status_code == 200 and saved.json()["class_code"] == code
    assert admin.get("/api/v1/admin/usability").json()["class_code"] == code
    student = login_as(m, "SV-700")
    assert student.put(put, json={"code": code}).status_code == 403

    task = start(student)["task"]
    assert task["key"] == "S2" and f"Mã lớp: {code}" in task["hint"]


@pytest.mark.integration
def test_round_two_begins_at_the_sign_in_page(m):
    c = TestClient(m.app)
    one, two = start(c, 1)["task"], start(TestClient(m.app), 2)["task"]
    assert (one["key"], one["href"]) == ("S1", "/signup")
    assert (two["key"], two["href"]) == ("S1", "/login")
    assert "đăng nhập" in two["goal"]


@pytest.mark.integration
@pytest.mark.parametrize("round_no", [1, 2])
def test_signing_in_to_an_existing_account_completes_s1(m, round_no):
    login_as(m, "SV-210")
    old = "2026-01-01T00:00:00+00:00"  # made and tied to Google long before this session
    accounts, acc = m.repo.db["account"], account_of(m, "SV-210")
    links = [{**i, "linked_at": old} for i in accounts.find_one({"account_id": acc})["identities"]]
    accounts.update_one({"account_id": acc}, {"$set": {"created_at": old, "identities": links}})
    c = TestClient(m.app)
    assert start(c, round_no)["task"]["key"] == "S1"
    assert c.post(
        "/api/v1/auth/login", json={"email": email_of("SV-210"), "password": PASSWORD}
    ).is_success
    now = me(c)
    assert (now["task"]["key"], now["total"], now["done"]) == ("S2", 4, 1)
    s1 = m.repo.db["usability_session"].find_one({"account_id": acc})["steps"][0]
    assert (s1["outcome"], s1["finished_at"] is not None) == ("done", True)


@pytest.mark.integration
def test_a_returning_student_skips_what_is_already_behind_them(m):
    code = class_code(m)
    student = login_as(m, "SV-200")
    student.post("/api/v1/me/classes/join", json={"code": code})
    now = start(student)
    assert (now["task"]["key"], now["total"], now["done"]) == ("S7", 2, 0)


@pytest.mark.integration
@pytest.mark.parametrize(
    ("lesson_id", "third_kind"),
    [("lesson-pr-flu-a1", "starter"), (SAMPLE, "gap")],
)
def test_lesson_task_accepts_the_third_step_of_any_lesson(m, lesson_id, third_kind):
    code = class_code(m)
    student = login_as(m, "SV-201")
    assert student.post("/api/v1/me/classes/join", json={"code": code}).is_success
    assert start(student)["task"]["key"] == "S7"

    for kind in ("read-aloud", "repeat"):
        record(student, lesson_id, f"{lesson_id}-{kind}-1")
        assert me(student)["task"]["key"] == "S7"

    record(student, lesson_id, f"{lesson_id}-{third_kind}-1")
    assert me(student)["task"]["key"] == "S3"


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
    assert 'data-round="2"' in page.text and "Trải nghiệm SpeakUp" in bundle_text()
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
