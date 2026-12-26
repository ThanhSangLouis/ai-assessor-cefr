"""Classes (D054, D071, D075): who teaches whom.

D071: a class has one or more teachers. An administrator makes classes and
assigns teachers to them (a teacher who makes a class teaches it); one teacher
may teach many classes, and reviews only the work of their classes' members.
Students are added by email. D074: the roster shows the bands each student studies.

D075: one centre that places its learners itself: an administrator adds them.

D109: a class lets its teachers see its members' work, so a student joins
only by their own act. A teacher's email invites the student, who accepts or
declines on "Lớp của tôi" (/my-classes); or the student types the class's
join code. An administrator adds students directly. A member may leave.

D138: a class has a page for its students (/my-classes/{class_id}) with what
its teachers ask of them and tell them: the prompts to answer by a day, one
short notice, and what the class's teachers wrote on this student's responses.
Nothing on it is about another student.
"""

from __future__ import annotations

import logging
from datetime import UTC, date, datetime
from typing import Annotated

from fastapi import APIRouter, HTTPException
from pydantic import AliasChoices, BaseModel, BeforeValidator, Field

from aicefr.api.deps import ADMIN_ONLY, STAFF_ONLY, STUDENT_ONLY
from aicefr.contracts import CLASS_INVITED, CLASS_JOINED
from aicefr.infra.limits import InMemoryRateLimiter
from aicefr.practice.streak import LOCAL_TZ
from aicefr.report.level import current_level, window_start
from aicefr.scoring.band_map import thresholds_of
from aicefr.services.core.assessment.context import active_model_name, students_of_class, svc
from aicefr.storage.auth_repository import Account, Role
from aicefr.storage.classroom_repository import MAX_ASSIGNED, Classroom
from aicefr.storage.db import now_iso

logger = logging.getLogger(__name__)
router = APIRouter()

MAX_ADD = 200  # students in one request: a large lecture group
JOIN_TRIES_PER_MINUTE = 10  # a code is six of 31 characters: guessing one takes far more
COMMENTS_SHOWN = 5  # the latest comments on a class's page (D138)

_join_tries = InMemoryRateLimiter()


def _one_line(v: object) -> object:
    return " ".join(v.split()) if isinstance(v, str) else v


OneLine = Annotated[str, BeforeValidator(_one_line)]


class NameIn(BaseModel):
    name: OneLine = Field(min_length=1, max_length=80)


class ClassIn(NameIn):
    # D071: an administrator names the teachers (emails); a teacher who makes
    # a class teaches it, and these are added beside them.
    teachers: list[str] = Field(default_factory=list, max_length=20)


class MembersIn(BaseModel):
    # The students' emails.
    people: list[str] = Field(min_length=1, max_length=MAX_ADD)


class CodeIn(BaseModel):
    code: str = Field(min_length=1, max_length=20)


class TeacherIn(BaseModel):
    email: str = Field(min_length=1, max_length=254, validation_alias=AliasChoices("email", "who"))


class AssignIn(BaseModel):
    task_id: str = Field(min_length=1, max_length=40)
    due_on: date


class DueIn(BaseModel):
    due_on: date


class NoticeIn(BaseModel):
    text: OneLine = Field(min_length=1, max_length=200)


def _owned(class_id: str, account: Account) -> dict:
    """The class, if this account teaches it or administers; 404 otherwise."""
    found = svc().classrooms.get(class_id)
    if found is None or (
        account.role is not Role.ADMIN and account.account_id not in found["teacher_ids"]
    ):
        raise HTTPException(404, "không có lớp này")
    return found


def _announce(topic: str, payload: dict) -> None:
    """Tell whoever listens (the identity service emails, D109); a failure is logged.

    The class has changed already: an email that could not be announced must
    not undo it or fail the request.
    """
    bus = getattr(svc(), "bus", None)
    if bus is None:
        return
    try:
        bus.publish(topic, {**payload, "at": now_iso()})
    except Exception:  # noqa: BLE001 - the bus is down; the pages still show it
        logger.exception("could not announce %s", topic)


def _joined(class_id: str, account_id: str, via: str) -> None:
    rooms = svc().classrooms
    found = rooms.get(class_id) or {}
    _announce(
        CLASS_JOINED,
        {
            "class_id": class_id,
            "class_name": found.get("name", ""),
            "account_id": account_id,
            "via": via,
            "teacher_ids": list(found.get("teacher_ids", [])),
            "members": rooms.count_members(class_id),
        },
    )


def _person(email: str) -> dict | None:
    return svc().peers.identity.by_email(email=email.strip())


def _teacher_views(teacher_ids: list[str]) -> list[dict]:
    names = svc().peers.identity.display_names(account_ids=teacher_ids) if teacher_ids else {}
    return [{"account_id": t, "name": names.get(t, "?")} for t in teacher_ids]


def _people(account_ids: list[str]) -> list[dict]:
    """Students by name and email, sorted by name."""
    s = svc()
    found = {a: s.peers.identity.account(account_id=a) or {} for a in account_ids}
    rows = [
        {
            "account_id": a,
            "name": found[a].get("full_name") or found[a].get("email") or "?",
            "email": found[a].get("email"),
        }
        for a in account_ids
    ]
    return sorted(rows, key=lambda r: r["name"].lower())


# ================================================================= teachers


@router.post("/api/v1/classes", tags=["teacher"])
def create_class(body: ClassIn, account: Account = STAFF_ONLY) -> dict:
    s = svc()
    teachers = [] if account.role is Role.ADMIN else [account.account_id]
    unknown = []
    for who in body.teachers:
        found = _person(who)
        if found is None or found["role"] != Role.TEACHER.value:
            unknown.append(who)
        else:
            teachers.append(found["account_id"])
    if unknown:
        raise HTTPException(422, "không phải tài khoản giảng viên: " + ", ".join(unknown))
    made = s.classrooms.create(body.name, teachers)
    s.repo.write_audit(account.account_id, "class.create", made["class_id"], body.name)
    return made


@router.get("/api/v1/classes", tags=["teacher"])
def list_classes(account: Account = STAFF_ONLY) -> list[dict]:
    """A teacher's classes; an administrator sees every class."""
    s = svc()
    mine = s.classrooms.of_teacher(None if account.role is Role.ADMIN else account.account_id)
    return [
        {
            **c,
            "teachers": _teacher_views(c["teacher_ids"]),
            "members": s.classrooms.count_members(c["class_id"]),
        }
        for c in mine
    ]


def _bands_of(members: list[str]) -> dict[str, dict]:
    """The bands each member studies (D074), from the learning service; none if it is down."""
    learning = getattr(svc().peers, "learning", None)
    if learning is None or not members:
        return {}
    try:
        return learning.band_choices(account_ids=members)
    except Exception:  # noqa: BLE001 - the roster still shows without the bands
        logger.warning("class roster without bands: learning service did not answer")
        return {}


def _levels_of(members: list[str]) -> dict[str, dict]:
    """Each member's current level (D119): the band of their recent responses
    taken together, and whether it sits close enough to a boundary for a
    teacher to look. Members without enough recent responses are left out.

    SCRUM-187: with the responses the level was read from, so "look" has
    something to open."""
    if not members:
        return {}
    from aicefr.scoring.scorer import load_model

    limits = thresholds_of(load_model(active_model_name()).get("band_thresholds"))
    now = datetime.now(UTC)
    rows = svc().repo.level_rows(members, window_start(now))
    levels = {a: current_level(rows[a], limits, now) for a in members}
    return {
        a: {
            **{k: lv[k] for k in ("band", "score", "near_boundary", "count")},
            "responses": _titled(lv["responses"]),
        }
        for a, lv in levels.items()
        if lv["status"] == "ok"
    }


def _titled(rows: list[dict]) -> list[dict]:
    """The rows with the title of their task, each task looked up once."""
    tasks = svc().tasks
    titles: dict[str, str | None] = {}
    for r in rows:
        if r["task_id"] not in titles:
            task = tasks.get(r["task_id"])
            titles[r["task_id"]] = task.title if task else None
    return [{**r, "task_title": titles[r["task_id"]]} for r in rows]


# ----------------------------------------------------------------- what is asked (D138)


def _submissions(room: Classroom, account_ids: list[str]) -> dict[tuple[str, str], dict]:
    """The answer that counts for each (assignment, account) that has one.

    An answer counts from the moment the prompt was set. The one a teacher has
    confirmed is preferred, else the latest.
    """
    if not room.assigned_tasks or not account_ids:
        return {}
    rows = svc().repo.submissions(
        account_ids,
        [a.task_id for a in room.assigned_tasks],
        min(a.assigned_at for a in room.assigned_tasks),
    )
    best: dict[tuple[str, str], dict] = {}
    for a in room.assigned_tasks:
        for r in rows:  # newest first
            if r["task_id"] != a.task_id or r["created_at"] < a.assigned_at:
                continue
            kept = best.setdefault((a.assignment_id, r["account_id"]), r)
            if r["teacher_verified"] and not kept["teacher_verified"]:
                best[(a.assignment_id, r["account_id"])] = r
    return best


def _assigned(room: Classroom) -> list[dict]:
    """The prompts set to a class, the nearest day first. `open`: still in the bank."""
    tasks = svc().tasks
    active = {t.task_id: t for t in tasks.list_active()}
    today = datetime.now(LOCAL_TZ).date().isoformat()
    out = []
    for a in sorted(room.assigned_tasks, key=lambda a: (a.due_on, a.assigned_at)):
        task = active.get(a.task_id) or tasks.get(a.task_id)
        out.append(
            {
                "assignment_id": a.assignment_id,
                "task_id": a.task_id,
                "prompt_text": task.prompt_text if task else "",
                "band": task.band.value if task and task.band else None,
                "due_on": a.due_on,
                "overdue": a.due_on < today,
                "open": a.task_id in active and not room.archived,
            }
        )
    return out


def _assigned_with_counts(room: Classroom) -> list[dict]:
    """What a teacher sees: which members have answered, and which answers are confirmed.
    A member who is not in `answers` has not answered."""
    best = _submissions(room, room.member_ids)
    out = []
    for a in _assigned(room):
        mine = [r for (aid, _), r in best.items() if aid == a["assignment_id"]]
        out.append(
            {
                **a,
                "submitted": len(mine),
                "reviewed": sum(bool(r["teacher_verified"]) for r in mine),
                "answers": [
                    {
                        "account_id": r["account_id"],
                        "response_id": r["response_id"],
                        "created_at": r["created_at"],
                        "reviewed": bool(r["teacher_verified"]),
                    }
                    for r in mine
                ],
            }
        )
    return out


def _not_past(day: date) -> str:
    if day < datetime.now(LOCAL_TZ).date():
        raise HTTPException(422, "hạn nộp phải từ hôm nay trở đi")
    return day.isoformat()


def _notice(room: Classroom) -> dict | None:
    if room.notice is None:
        return None
    by = _teacher_views([room.notice.author_id])[0]["name"]
    return {"text": room.notice.text, "by": by, "posted_at": room.notice.posted_at}


@router.post("/api/v1/classes/{class_id}/assignments", tags=["teacher"])
def assign_task(class_id: str, body: AssignIn, account: Account = STAFF_ONLY) -> dict:
    """Set a prompt of the bank to the class, to be answered by a day (D138)."""
    s = svc()
    found = _owned(class_id, account)
    due_on = _not_past(body.due_on)
    if all(t.task_id != body.task_id for t in s.tasks.list_active()):
        raise HTTPException(422, "không có đề này, hoặc đề đã ngừng dùng")
    made = s.classrooms.assign(class_id, body.task_id, due_on)
    if made is None:
        if found["archived"]:
            raise HTTPException(409, "lớp đã lưu trữ")
        room = s.classrooms.load(class_id)
        if room and any(a.task_id == body.task_id for a in room.assigned_tasks):
            raise HTTPException(409, "đề này đang được giao cho lớp")
        raise HTTPException(409, f"mỗi lớp giao tối đa {MAX_ASSIGNED} đề, hãy gỡ bớt đề cũ")
    s.repo.write_audit(account.account_id, "class.assign", class_id, body.task_id)
    return {"assignment_id": made}


@router.patch("/api/v1/classes/{class_id}/assignments/{assignment_id}", tags=["teacher"])
def move_due_day(
    class_id: str, assignment_id: str, body: DueIn, account: Account = STAFF_ONLY
) -> dict:
    """Give the class another day for a prompt; what was handed in still counts (D138)."""
    s = svc()
    _owned(class_id, account)
    due_on = _not_past(body.due_on)
    if not s.classrooms.set_due(class_id, assignment_id, due_on):
        raise HTTPException(404, "không có bài giao này")
    s.repo.write_audit(account.account_id, "class.due", class_id, f"{assignment_id} {due_on}")
    return {"due_on": due_on}


@router.delete("/api/v1/classes/{class_id}/assignments/{assignment_id}", tags=["teacher"])
def unassign_task(class_id: str, assignment_id: str, account: Account = STAFF_ONLY) -> dict:
    """Take a prompt back from the class; what was already submitted stays (D138)."""
    s = svc()
    _owned(class_id, account)
    if not s.classrooms.unassign(class_id, assignment_id):
        raise HTTPException(404, "không có bài giao này")
    s.repo.write_audit(account.account_id, "class.unassign", class_id, assignment_id)
    return {"removed": assignment_id}


@router.put("/api/v1/classes/{class_id}/notice", tags=["teacher"])
def post_notice(class_id: str, body: NoticeIn, account: Account = STAFF_ONLY) -> dict:
    """The class's one notice, in place of the one before (D138)."""
    s = svc()
    _owned(class_id, account)
    if not s.classrooms.set_notice(class_id, body.text, account.account_id):
        raise HTTPException(409, "lớp đã lưu trữ")
    s.repo.write_audit(account.account_id, "class.notice", class_id, "on")
    return {"posted": True}


@router.delete("/api/v1/classes/{class_id}/notice", tags=["teacher"])
def drop_notice(class_id: str, account: Account = STAFF_ONLY) -> dict:
    s = svc()
    _owned(class_id, account)
    s.classrooms.clear_notice(class_id)
    s.repo.write_audit(account.account_id, "class.notice", class_id, "off")
    return {"posted": False}


@router.get("/api/v1/classes/{class_id}", tags=["teacher"])
def class_detail(class_id: str, account: Account = STAFF_ONLY) -> dict:
    s = svc()
    found = _owned(class_id, account)
    room = s.classrooms.load(class_id)
    members = room.member_ids
    bands = _bands_of(members)
    # D108: an archived class gives its teachers nothing about its members' work.
    levels = {} if found.get("archived") else _levels_of(members)
    return {
        **found,
        "teachers": _teacher_views(found["teacher_ids"]),
        "members": [
            {**p, "bands": bands.get(p["account_id"]), "level": levels.get(p["account_id"])}
            for p in _people(members)
        ],
        # D109: invited and not yet answered; they give the teacher nothing yet.
        "invited": _people(room.invited_ids),
        # D138; D108: an archived class says nothing of its members' work.
        "assignments": [] if room.archived else _assigned_with_counts(room),
        "notice": _notice(room),
    }


@router.patch("/api/v1/classes/{class_id}", tags=["teacher"])
def rename_class(class_id: str, body: NameIn, account: Account = STAFF_ONLY) -> dict:
    """Give the class another name, archived or not."""
    s = svc()
    _owned(class_id, account)
    s.classrooms.rename(class_id, body.name)
    s.repo.write_audit(account.account_id, "class.rename", class_id, body.name)
    return {"name": body.name}


@router.get("/api/v1/classes/{class_id}/members/{account_id}/responses", tags=["teacher"])
def member_responses(class_id: str, account_id: str, account: Account = STAFF_ONLY) -> list[dict]:
    """Every response of one student of the class, newest first, even before there are
    enough for a level. Archived (D108) or another teacher's class: 404."""
    if account_id not in students_of_class(account, class_id):
        raise HTTPException(404, "sinh viên này không ở trong lớp")
    return _titled(svc().repo.list_by_account(account_id))


@router.post("/api/v1/classes/{class_id}/members", tags=["teacher"])
def add_members(class_id: str, body: MembersIn, account: Account = STAFF_ONLY) -> dict:
    """Students by email: an administrator adds them, a teacher invites them (D109).

    Says what was added or invited, already a member, invited before and not
    yet answered (`pending`), not a student, or unknown.
    """
    s = svc()
    found = _owned(class_id, account)
    direct = account.role is Role.ADMIN
    added, invited, already, pending, not_students, unknown = [], [], [], [], [], []
    # An email is kept lower case: what was added is echoed as the system keeps it.
    for raw in dict.fromkeys(p.strip().lower() for p in body.people if p.strip()):
        who = _person(raw)
        if who is None:
            unknown.append(raw)
        elif who.get("role") != Role.STUDENT.value:
            # A teacher's or an administrator's address: said as such, not "not found".
            not_students.append(raw)
        elif direct:
            (added if s.classrooms.add_member(class_id, who["account_id"]) else already).append(raw)
        else:
            outcome = s.classrooms.invite(class_id, who["account_id"])
            {"invited": invited, "already": already, "pending": pending}[outcome].append(raw)
            if outcome == "invited":
                _announce(
                    CLASS_INVITED,
                    {
                        "class_id": class_id,
                        "class_name": found["name"],
                        "account_id": who["account_id"],
                        "by": account.account_id,
                    },
                )
    if added:
        s.repo.write_audit(account.account_id, "class.add_members", class_id, f"n={len(added)}")
    if invited:
        s.repo.write_audit(account.account_id, "class.invite", class_id, f"n={len(invited)}")
    return {
        "added": added,
        "invited": invited,
        "already": already,
        "pending": pending,
        "not_students": not_students,
        "unknown": unknown,
    }


@router.delete("/api/v1/classes/{class_id}/invites/{account_id}", tags=["teacher"])
def withdraw_invite(class_id: str, account_id: str, account: Account = STAFF_ONLY) -> dict:
    """Take back an invitation the student has not answered (D109)."""
    s = svc()
    _owned(class_id, account)
    if not s.classrooms.withdraw(class_id, account_id):
        raise HTTPException(404, "không có lời mời này")
    return {"withdrawn": account_id}


@router.post("/api/v1/classes/{class_id}/code", tags=["teacher"])
def new_join_code(class_id: str, account: Account = STAFF_ONLY) -> dict:
    """Turn the join code on, or change it: the old one stops working (D109)."""
    s = svc()
    _owned(class_id, account)
    code = s.classrooms.set_join_code(class_id, True)
    s.repo.write_audit(account.account_id, "class.code", class_id, "on")
    return {"join_code": code}


@router.delete("/api/v1/classes/{class_id}/code", tags=["teacher"])
def drop_join_code(class_id: str, account: Account = STAFF_ONLY) -> dict:
    """Nobody joins by code any more; the members stay (D109)."""
    s = svc()
    _owned(class_id, account)
    s.classrooms.set_join_code(class_id, False)
    s.repo.write_audit(account.account_id, "class.code", class_id, "off")
    return {"join_code": None}


@router.delete("/api/v1/classes/{class_id}/members/{account_id}", tags=["teacher"])
def remove_member(class_id: str, account_id: str, account: Account = STAFF_ONLY) -> dict:
    s = svc()
    _owned(class_id, account)
    who = s.peers.identity.account(account_id=account_id)
    if who is None or not s.classrooms.remove_member(class_id, who["account_id"]):
        raise HTTPException(404, "sinh viên này không ở trong lớp")
    return {"removed": account_id}


@router.post("/api/v1/classes/{class_id}/teachers", tags=["admin"])
def add_teacher(class_id: str, body: TeacherIn, account: Account = ADMIN_ONLY) -> dict:
    """Assign a teacher to a class (D071): only an administrator does."""
    s = svc()
    _owned(class_id, account)
    who = _person(body.email)
    if who is None or who["role"] != Role.TEACHER.value:
        raise HTTPException(422, "không có tài khoản giảng viên với email này")
    added = s.classrooms.add_teacher(class_id, who["account_id"])
    if added:
        s.repo.write_audit(account.account_id, "class.add_teacher", class_id, who["account_id"])
    return {"added": added, "teachers": _teacher_views(s.classrooms.get(class_id)["teacher_ids"])}


@router.delete("/api/v1/classes/{class_id}/teachers/{account_id}", tags=["admin"])
def remove_teacher(class_id: str, account_id: str, account: Account = ADMIN_ONLY) -> dict:
    s = svc()
    _owned(class_id, account)
    if not s.classrooms.remove_teacher(class_id, account_id):
        raise HTTPException(404, "giảng viên này không dạy lớp này")
    s.repo.write_audit(account.account_id, "class.remove_teacher", class_id, account_id)
    return {"teachers": _teacher_views(s.classrooms.get(class_id)["teacher_ids"])}


@router.post("/api/v1/classes/{class_id}/archive", tags=["teacher"])
def archive_class(class_id: str, account: Account = STAFF_ONLY) -> dict:
    """End a class (D108): its teachers no longer see its members' work.

    The class, its roster, the results and the reviews are kept; restoring
    the class gives the access back.
    """
    s = svc()
    _owned(class_id, account)
    if s.classrooms.set_archived(class_id, True):
        s.repo.write_audit(account.account_id, "class.archive", class_id, None)
    return {"archived": True}


@router.post("/api/v1/classes/{class_id}/restore", tags=["teacher"])
def restore_class(class_id: str, account: Account = STAFF_ONLY) -> dict:
    """Open an archived class again (D108): its teachers see its members' work again.

    A teacher of the class or an administrator. To take a class from one
    teacher, an administrator removes that teacher from it instead.
    """
    s = svc()
    _owned(class_id, account)
    if s.classrooms.set_archived(class_id, False):
        s.repo.write_audit(account.account_id, "class.restore", class_id, None)
    return {"archived": False}


# ================================================================= students (D109)


def _mine(c: dict) -> dict:
    """What a student sees of a class: its name and teachers, never its code."""
    return {
        "class_id": c["class_id"],
        "name": c["name"],
        "archived": c["archived"],
        "teachers": _teacher_views(c["teacher_ids"]),
    }


@router.get("/api/v1/me/classes", tags=["student"])
def my_classes(account: Account = STUDENT_ONLY) -> dict:
    """The classes this student is in, and the invitations waiting for an answer."""
    rooms = svc().classrooms
    return {
        "classes": [_mine(c) for c in rooms.joined_by(account.account_id)],
        "invitations": [_mine(c) for c in rooms.invitations_of(account.account_id)],
    }


@router.get("/api/v1/me/classes/{class_id}", tags=["student"])
def my_class(class_id: str, account: Account = STUDENT_ONLY) -> dict:
    """What the class's teachers ask of this student and tell them (D138).

    A class the student is not in answers 404, as one that does not exist.
    """
    s = svc()
    room = s.classrooms.load(class_id)
    if room is None or account.account_id not in room.member_ids:
        raise HTTPException(404, "bạn không ở trong lớp này")
    best = _submissions(room, [account.account_id])
    assignments = []
    for a in _assigned(room):
        mine = best.get((a["assignment_id"], account.account_id))
        state = "todo" if mine is None else "reviewed" if mine["teacher_verified"] else "submitted"
        assignments.append(
            {**a, "state": state, "response_id": mine["response_id"] if mine else None}
        )
    comments = _titled(
        s.repo.comments_from(account.account_id, room.teacher_ids, limit=COMMENTS_SHOWN)
    )
    names = {t["account_id"]: t["name"] for t in _teacher_views(room.teacher_ids)}
    return {
        **_mine(room.view()),
        "notice": _notice(room),
        "assignments": assignments,
        "comments": [
            {
                "response_id": c["response_id"],
                "task_title": c["task_title"],
                "text": c["text"],
                "by": names[c["reviewer_id"]],
                "decided_at": c["decided_at"],
            }
            for c in comments
        ],
    }


@router.post("/api/v1/me/classes/join", tags=["student"])
def join_by_code(body: CodeIn, account: Account = STUDENT_ONLY) -> dict:
    """Join a running class by the code its teacher gave out."""
    s = svc()
    if not _join_tries.hit(f"join {account.account_id}", JOIN_TRIES_PER_MINUTE):
        raise HTTPException(429, "nhập sai quá nhiều lần, thử lại sau một phút")
    found, joined = s.classrooms.join_by_code(body.code, account.account_id)
    if found is None:
        raise HTTPException(404, "mã lớp không đúng hoặc lớp đã kết thúc")
    if joined:
        s.repo.write_audit(account.account_id, "class.join", found["class_id"], "code")
        _joined(found["class_id"], account.account_id, "code")
    return {"class": _mine(found), "joined": joined}


@router.post("/api/v1/me/classes/{class_id}/accept", tags=["student"])
def accept_invite(class_id: str, account: Account = STUDENT_ONLY) -> dict:
    s = svc()
    if not s.classrooms.accept(class_id, account.account_id):
        raise HTTPException(404, "không có lời mời này")
    s.repo.write_audit(account.account_id, "class.join", class_id, "invite")
    _joined(class_id, account.account_id, "invite")
    return {"joined": True}


@router.post("/api/v1/me/classes/{class_id}/decline", tags=["student"])
def decline_invite(class_id: str, account: Account = STUDENT_ONLY) -> dict:
    s = svc()
    if not s.classrooms.decline(class_id, account.account_id):
        raise HTTPException(404, "không có lời mời này")
    s.repo.write_audit(account.account_id, "class.decline", class_id, None)
    return {"declined": True}


@router.post("/api/v1/me/classes/{class_id}/leave", tags=["student"])
def leave_class(class_id: str, account: Account = STUDENT_ONLY) -> dict:
    """The student leaves: the class's teachers no longer see their work."""
    s = svc()
    if not s.classrooms.remove_member(class_id, account.account_id):
        raise HTTPException(404, "bạn không ở trong lớp này")
    s.repo.write_audit(account.account_id, "class.leave", class_id, None)
    return {"left": True}
