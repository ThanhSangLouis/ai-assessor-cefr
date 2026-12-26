"""D138: what a class asks of its students and tells them -- prompts to answer by a
day, one short notice, and what the class's teachers wrote on a student's responses."""

from __future__ import annotations

from datetime import datetime, timedelta

import pytest
from dbutil import store
from test_billing import boot
from test_classes import join, login_as, make_class
from test_lessons_integration import submit_assessment

from aicefr.contracts import ResponseStatus
from aicefr.practice.streak import LOCAL_TZ
from aicefr.services.core.assessment.context import svc
from aicefr.storage.classroom_repository import MAX_ASSIGNED

pytestmark = pytest.mark.integration

GOOD = "Phát âm rõ, hãy thêm một ví dụ cho ý hai."


@pytest.fixture
def m(tmp_path, monkeypatch):
    return boot(tmp_path, monkeypatch)


def day(offset: int = 0) -> str:
    return (datetime.now(LOCAL_TZ).date() + timedelta(days=offset)).isoformat()


def assign(teacher, cid: str, task_id: str = "P3", due_on: str | None = None):
    return teacher.post(
        f"/api/v1/classes/{cid}/assignments",
        json={"task_id": task_id, "due_on": due_on or day(3)},
    )


def seen(student, cid: str) -> dict:
    r = student.get(f"/api/v1/me/classes/{cid}")
    assert r.status_code == 200, r.text
    return r.json()


def review(teacher, rid: str, text: str = GOOD) -> None:
    r = teacher.post(f"/api/v1/review/{rid}", json={"new_score": 3.5, "reason": text})
    assert r.status_code == 200, r.text


def test_an_assignment_goes_from_to_do_to_submitted_to_reviewed(m):
    teacher, student = login_as(m, "GV-01", "teacher"), login_as(m, "SV-001")
    cid = join(teacher, student)
    assert assign(teacher, cid).status_code == 200
    (todo,) = seen(student, cid)["assignments"]
    assert (todo["state"], todo["response_id"], todo["task_id"]) == ("todo", None, "P3")
    assert todo["open"] and not todo["overdue"] and todo["prompt_text"] and todo["band"]

    rid = submit_assessment(student)
    (sent,) = seen(student, cid)["assignments"]
    assert (sent["state"], sent["response_id"]) == ("submitted", rid)

    review(teacher, rid)
    later = submit_assessment(student)
    assert later != rid
    (done,) = seen(student, cid)["assignments"]
    assert (done["state"], done["response_id"]) == ("reviewed", rid)  # the confirmed one wins
    (row,) = teacher.get(f"/api/v1/classes/{cid}").json()["assignments"]
    assert (row["submitted"], row["reviewed"]) == (1, 1)  # one member, however many answers


def test_a_teacher_sees_who_has_answered_and_who_has_not(m):
    teacher, student = login_as(m, "GV-01", "teacher"), login_as(m, "SV-001")
    cid = join(teacher, student)
    assign(teacher, cid)
    detail = teacher.get(f"/api/v1/classes/{cid}").json()
    (member,) = detail["members"]
    assert detail["assignments"][0]["answers"] == []

    rid = submit_assessment(student)
    (got,) = teacher.get(f"/api/v1/classes/{cid}").json()["assignments"][0]["answers"]
    assert (got["account_id"], got["response_id"]) == (member["account_id"], rid)
    assert got["created_at"] and not got["reviewed"]
    review(teacher, rid)
    (got,) = teacher.get(f"/api/v1/classes/{cid}").json()["assignments"][0]["answers"]
    assert got["reviewed"]
    # a student's own page says nothing about the others
    assert "answers" not in seen(student, cid)["assignments"][0]


def test_moving_the_day_keeps_what_was_handed_in(m):
    teacher, other = login_as(m, "GV-01", "teacher"), login_as(m, "GV-02", "teacher")
    student = login_as(m, "SV-001")
    cid = join(teacher, student)
    bank = teacher.get("/api/v1/teach/tasks").json()
    other_task = next(t["task_id"] for t in bank if t["active"] and t["task_id"] != "P3")
    assert assign(teacher, cid, task_id=other_task).status_code == 200
    assign(teacher, cid)
    submit_assessment(student)
    rows = teacher.get(f"/api/v1/classes/{cid}").json()["assignments"]
    aid = next(a["assignment_id"] for a in rows if a["task_id"] == "P3")
    url = f"/api/v1/classes/{cid}/assignments/{aid}"
    assert teacher.patch(url, json={"due_on": day(-1)}).status_code == 422
    assert other.patch(url, json={"due_on": day(9)}).status_code == 404
    assert student.patch(url, json={"due_on": day(9)}).status_code == 403
    assert teacher.patch(url + "x", json={"due_on": day(9)}).status_code == 404
    assert teacher.patch(url, json={"due_on": day(9)}).status_code == 200
    now = {a["task_id"]: a for a in seen(student, cid)["assignments"]}
    assert (now["P3"]["due_on"], now["P3"]["state"]) == (day(9), "submitted")
    assert now[other_task]["due_on"] == day(3)  # only the one asked for


def test_an_answer_from_before_or_one_that_could_not_be_used_does_not_count(m):
    teacher, student = login_as(m, "GV-01", "teacher"), login_as(m, "SV-001")
    cid = join(teacher, student)
    before = submit_assessment(student)
    db = store()
    db["response"].update_one(
        {"response_id": before}, {"$set": {"created_at": "2026-01-01T00:00:00+00:00"}}
    )
    assign(teacher, cid)
    assert seen(student, cid)["assignments"][0]["state"] == "todo"
    refused = submit_assessment(student)
    db["response"].update_one(
        {"response_id": refused}, {"$set": {"status": ResponseStatus.REJECTED.value}}
    )
    assert seen(student, cid)["assignments"][0]["state"] == "todo"


def test_what_can_be_assigned(m):
    teacher, other = login_as(m, "GV-01", "teacher"), login_as(m, "GV-02", "teacher")
    student = login_as(m, "SV-001")
    cid = join(teacher, student)
    assert assign(teacher, cid, due_on=day(-1)).status_code == 422
    assert assign(teacher, cid, task_id="no-such").status_code == 422
    assert assign(teacher, cid, due_on=day()).status_code == 200  # today still counts
    assert assign(teacher, cid).status_code == 409  # set already
    assert assign(other, cid).status_code == 404
    assert assign(student, cid).status_code == 403
    aid = teacher.get(f"/api/v1/classes/{cid}").json()["assignments"][0]["assignment_id"]
    url = f"/api/v1/classes/{cid}/assignments/{aid}"
    assert other.delete(url).status_code == 404
    assert teacher.delete(url).status_code == 200
    assert teacher.delete(url).status_code == 404
    assert seen(student, cid)["assignments"] == []


def test_a_class_holds_a_bounded_number_of_assignments(m):
    rooms = svc().classrooms
    cid = rooms.create("A", [])["class_id"]
    made = [rooms.assign(cid, f"T{i}", day()) for i in range(MAX_ASSIGNED + 1)]
    assert all(made[:-1]) and made[-1] is None


def test_a_retired_prompt_and_a_past_day_are_said(m):
    teacher, student = login_as(m, "GV-01", "teacher"), login_as(m, "SV-001")
    cid = join(teacher, student)
    assign(teacher, cid)
    teacher.patch("/api/v1/teach/tasks/P3", json={"active": False})
    store()["classroom"].update_one(
        {"class_id": cid}, {"$set": {"assigned_tasks.0.due_on": day(-1)}}
    )
    (a,) = seen(student, cid)["assignments"]
    assert a["overdue"] and not a["open"] and a["prompt_text"]


def test_a_class_shows_one_notice_until_it_is_replaced_or_taken_down(m):
    teacher, student = login_as(m, "GV-01", "teacher"), login_as(m, "SV-001")
    cid = join(teacher, student)
    url = f"/api/v1/classes/{cid}/notice"
    assert seen(student, cid)["notice"] is None
    assert teacher.put(url, json={"text": "  Thứ 6\nkiểm tra nói "}).status_code == 200
    first = seen(student, cid)["notice"]
    assert first["text"] == "Thứ 6 kiểm tra nói" and first["by"] and first["posted_at"]
    teacher.put(url, json={"text": "Thứ 7 nghỉ"})
    assert seen(student, cid)["notice"]["text"] == "Thứ 7 nghỉ"
    assert teacher.put(url, json={"text": "   "}).status_code == 422
    assert teacher.put(url, json={"text": "a" * 201}).status_code == 422
    assert student.put(url, json={"text": "x"}).status_code == 403
    assert login_as(m, "GV-02", "teacher").put(url, json={"text": "x"}).status_code == 404
    assert teacher.delete(url).status_code == 200
    assert seen(student, cid)["notice"] is None


def test_a_teacher_who_is_erased_takes_their_notice_with_them(m):
    teacher, student = login_as(m, "GV-01", "teacher"), login_as(m, "SV-001")
    cid = join(teacher, student)
    teacher.put(f"/api/v1/classes/{cid}/notice", json={"text": "Thứ 6 kiểm tra nói"})
    svc().classrooms.forget_account(teacher.get("/api/v1/me").json()["account_id"])
    assert seen(student, cid)["notice"] is None


def test_the_page_gathers_what_this_class_teachers_wrote_and_nothing_else(m):
    teacher, other = login_as(m, "GV-01", "teacher"), login_as(m, "GV-02", "teacher")
    student, mate = login_as(m, "SV-001"), login_as(m, "SV-002")
    cid, elsewhere = join(teacher, student), join(other, student)
    join(teacher, mate, "SV-002")
    first, second, third = (submit_assessment(student) for _ in range(3))
    theirs = submit_assessment(mate)
    review(teacher, first, "Nhận xét thứ nhất.")
    review(other, second, "Của giảng viên lớp khác.")
    review(teacher, third, "Nhận xét thứ hai.")
    review(teacher, theirs, "Của bạn cùng lớp.")
    db = store()  # decided on different days, whatever the clock of this run
    for n, rid in enumerate((first, third)):
        db["response"].update_one(
            {"response_id": rid}, {"$set": {"reviews.0.decided_at": f"2026-12-0{n + 1}T00:00:00"}}
        )
    rows = seen(student, cid)["comments"]
    assert [(c["response_id"], c["text"]) for c in rows] == [
        (third, "Nhận xét thứ hai."),
        (first, "Nhận xét thứ nhất."),
    ]
    assert all(c["by"] and c["task_title"] for c in rows)
    assert [c["response_id"] for c in seen(student, elsewhere)["comments"]] == [second]


def test_only_a_member_opens_the_class_and_never_reads_its_code_or_its_roster(m):
    teacher, student = login_as(m, "GV-01", "teacher"), login_as(m, "SV-001")
    outsider = login_as(m, "SV-002")
    cid = join(teacher, student)
    teacher.post(f"/api/v1/classes/{cid}/code")
    assert outsider.get(f"/api/v1/me/classes/{cid}").status_code == 404
    assert outsider.get("/api/v1/me/classes/lop-none").status_code == 404
    assert teacher.get(f"/api/v1/me/classes/{cid}").status_code == 403
    assert set(seen(student, cid)) == {
        "class_id", "name", "archived", "teachers", "notice", "assignments", "comments",
    }  # fmt: skip
    student.post(f"/api/v1/me/classes/{cid}/leave")
    assert student.get(f"/api/v1/me/classes/{cid}").status_code == 404


def test_an_archived_class_asks_for_nothing_more(m):
    teacher, student = login_as(m, "GV-01", "teacher"), login_as(m, "SV-001")
    cid = join(teacher, student)
    assign(teacher, cid)
    teacher.post(f"/api/v1/classes/{cid}/archive")
    assert assign(teacher, cid, task_id="P4").status_code in (409, 422)
    assert teacher.put(f"/api/v1/classes/{cid}/notice", json={"text": "x"}).status_code == 409
    assert teacher.get(f"/api/v1/classes/{cid}").json()["assignments"] == []  # D108
    page = seen(student, cid)
    assert page["archived"] and not page["assignments"][0]["open"]


def test_a_class_from_before_d138_and_its_old_list_still_open(m):
    # D054 kept `assignments` in the class; D075 left them there, unread.
    teacher, student = login_as(m, "GV-01", "teacher"), login_as(m, "SV-001")
    cid = join(teacher, student)
    store()["classroom"].update_one(
        {"class_id": cid},
        {
            "$set": {"assignments": [{"assignment_id": "bg-1", "task_id": "P3", "note": ""}]},
            "$unset": {"assigned_tasks": "", "notice": ""},
        },
    )
    assert seen(student, cid)["assignments"] == []
    assert assign(teacher, cid).status_code == 200


def test_the_class_page_renders_for_the_student_and_sends_staff_to_theirs(m):
    teacher, student = login_as(m, "GV-01", "teacher"), login_as(m, "SV-001")
    cid = make_class(teacher)["class_id"]
    page = student.get(f"/my-classes/{cid}")
    assert page.status_code == 200 and f'data-class-id="{cid}"' in page.text
    gone = teacher.get(f"/my-classes/{cid}", follow_redirects=False)
    assert (gone.status_code, gone.headers["location"]) == (303, f"/teach/classes/{cid}")
