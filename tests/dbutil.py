"""Open a service's store directly, to arrange documents by hand (D048)."""

from __future__ import annotations

from pymongo.database import Database

from aicefr.config import get_settings
from aicefr.storage.db import database


def email_of(name: str) -> str:
    """A test account's email from a short handle ("SV-001"), or the email given."""
    return name.lower() if "@" in name else f"{name.lower()}@test.speakup.vn"


def store() -> Database:
    """This test's core store."""
    return database(get_settings().store("core"))


def teach(teacher: str, *students: str) -> None:
    """D071: put the students in a class the teacher teaches, by handle or email.

    A teacher reviews only the work of their classes' members; a test that has
    a teacher open a student's response arranges the class first.
    """
    from aicefr.storage.db import now_iso

    db = store()
    names = [teacher, *students]
    by_email = {
        a["email"]: a["account_id"]
        for a in db["account"].find({"email": {"$in": [email_of(n) for n in names]}})
    }
    ids = {n: by_email[email_of(n)] for n in names if email_of(n) in by_email}
    missing = [n for n in names if n not in ids]
    assert not missing, f"no account for {missing}"
    db["classroom"].update_one(
        {"class_id": f"lop-test-{ids[teacher]}"},
        {
            "$setOnInsert": {
                "name": f"Lớp của {teacher}",
                "created_at": now_iso(),
                "archived": False,
            },
            "$addToSet": {
                "teacher_ids": ids[teacher],
                "member_ids": {"$each": [ids[s] for s in students]},
            },
        },
        upsert=True,
    )


def teach_all(teacher: str) -> None:
    """D071: put every student account there is now in a class the teacher teaches.

    For tests about reviewing, not about who may review: they arrange a
    teacher who teaches everyone. Students made later are not included.
    """
    students = [a["email"] for a in store()["account"].find({"role": "student"})]
    teach(teacher, *students)


def one_school(name: str, role: str) -> None:
    """D071: every test teacher teaches every test student, whichever is made first.

    Called by the `login_as` helpers of tests about reviewing rather than about
    who may review. A teacher gets a class with every student there is; a
    student joins every class such a teacher has.
    """
    if role == "teacher":
        teach_all(name)
    elif role == "student":
        db = store()
        found = db["account"].find_one({"email": email_of(name)}, {"account_id": 1})
        if found:
            db["classroom"].update_many(
                {"class_id": {"$regex": "^lop-test-"}},
                {"$addToSet": {"member_ids": found["account_id"]}},
            )


def keep_teacher_review(
    repo, attempt_id: str, words: dict | None = None, note: str = "", passed: bool | None = None
) -> None:
    """Put a teacher's review in one attempt's result, the way a store holds one (D129).

    SCRUM-182 removed the endpoint that wrote a review; those written before
    stay in the results, so a test puts one there by hand. `repo` is the
    lesson repository, `words` maps a word's position to the teacher's status.
    """
    attempts = repo.col("step_attempt")
    result = attempts.find_one({"attempt_id": attempt_id})["result"]
    result.update(teacher_reviewed=True, teacher_note=note)
    if passed is not None:
        result["passed"] = passed
    for index, status in (words or {}).items():
        next(w for w in result["words"] if w["index"] == int(index))["teacher"] = status
    attempts.update_one({"attempt_id": attempt_id}, {"$set": {"result": result}})
