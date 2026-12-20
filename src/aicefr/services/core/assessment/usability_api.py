"""The usability test inside SpeakUp (SCRUM-209, rubric TC2.7).

`/usability?round=N` (the web service) starts a session here; a panel on every
page then asks `GET /api/v1/usability/me` which task to show. Each call checks
the task on screen against the data the product keeps, so a task is timed from
the moment it was shown to the moment the data says it was done, with nobody
sitting beside the participant:

| check       | done when                                                         |
|-------------|-------------------------------------------------------------------|
| account | an account made during the session is signed in            |
| join    | the student joined a class (audit `class.join`)             |
| lesson  | they recorded a "keywords" step of a lesson (learning svc)  |
| submit  | a recording of theirs was scored                            |
| visit   | they opened one of the task's pages                         |

Only students take part: the rubric asks for ten users of the target group, and
two or three teachers would give figures too small to say anything. A teacher's
review of the participants' recordings is still read, to set the model's band
beside a teacher's.

The participant is named by the account's name and email (December 2026), so the
report matches the survey sheet row by row. The administrator reads every session,
the figures of each round and the participants' recordings (model band,
teacher band, scoring time) at
`GET /api/v1/admin/usability`, and the same rows as CSV for the report.
"""

from __future__ import annotations

import csv
import io
from typing import Literal

from fastapi import APIRouter, Depends, HTTPException, Query, Request, Response
from fastapi.responses import PlainTextResponse
from pydantic import BaseModel, Field

from aicefr.api.deps import ADMIN_ONLY, get_settings, optional_account
from aicefr.research.usability import (
    BY_KEY,
    DONE,
    HELPED,
    NOT_APPLICABLE,
    SKIPPED,
    STUDENT,
    TASKS,
    completed,
    model_figures,
    round_figures,
    seconds_between,
    sus_score,
    visited,
)
from aicefr.services.core.assessment.context import svc
from aicefr.storage.auth_repository import Account, Role
from aicefr.storage.classroom_repository import clean_code
from aicefr.storage.db import now_iso as _now
from aicefr.storage.usability_repository import (
    MAX_NOTE,
    UsabilityRepository,
    new_token,
)

router = APIRouter()

COOKIE = "aicefr_usability"
# A session is a sitting of half an hour; the cookie outlives it by a day so a
# participant who closes the tab can come back to the same task.
COOKIE_HOURS = 24
MAX_ROUND = 9


def _repo() -> UsabilityRepository:
    found = svc().usability
    if found is None:  # pragma: no cover - wired when the service is built
        raise HTTPException(503, "chưa bật thực nghiệm người dùng")
    return found


def _device(request: Request) -> str:
    agent = request.headers.get("user-agent", "")
    return "mobile" if "Mobi" in agent or "Android" in agent else "desktop"


def _set_cookie(response: Response, token: str) -> None:
    response.set_cookie(
        COOKIE,
        token,
        httponly=True,
        secure=get_settings().https_only,
        samesite="lax",
        max_age=COOKIE_HOURS * 3600,
        path="/",
    )


def _session(request: Request) -> dict | None:
    token = request.cookies.get(COOKIE)
    return _repo().by_token(token) if token else None


def _mine(request: Request) -> dict:
    sess = _session(request)
    if sess is None:
        raise HTTPException(404, "trình duyệt này không tham gia thực nghiệm")
    return sess


# ================================================================= checking a task


def _evidence(step: dict, check: str, account_id: str, path: str | None) -> str | None:
    """When the data shows the task done, or None. Answer checks are not seen here."""
    repo, since = _repo(), step["started_at"]
    if check == "account":
        return _now()
    if check == "join":
        return repo.evidence_audit(account_id, "class.join", since)
    if check == "lesson":
        # Lesson steps live in the learning service: asked through its facade. The
        # lesson counts once they reach the "keywords" step (the third of the ladder)
        # and record it, passed or not; the steps after it are optional in the test.
        times = [
            a["created_at"]
            for a in svc().peers.learning.attempts(account_id=account_id)
            if a["created_at"] >= since and a["result"]["kind"] == "keywords"
        ]
        return min(times) if times else None
    if check == "submit":
        return repo.evidence_submit(account_id, since)
    if check == "visit":
        return _now() if path and visited(BY_KEY[step["key"]], path) else None
    return None


def _advance(sess: dict, path: str | None) -> dict:
    """Close every task the data shows done, start the next, and save."""
    steps, at = sess["steps"], sess["at"]
    changed = False
    while at < len(steps):
        step = steps[at]
        if step["outcome"] is None and step["key"] not in BY_KEY:
            step["outcome"] = NOT_APPLICABLE  # a task dropped since the session began
        if step["outcome"] is not None:
            at += 1
            changed = True
            continue
        if step["started_at"] is None:
            step["started_at"] = _now()
            changed = True
        when = _evidence(step, BY_KEY[step["key"]].check, sess["account_id"], path)
        if when is None:
            break
        step["finished_at"] = max(when, step["started_at"])
        step["outcome"] = DONE
        at += 1
        changed = True
    if changed:
        _repo().save_steps(sess["session_id"], steps, at)
        sess["at"] = at
    return sess


SIGN_IN_TASK = {
    "goal": "Hãy đăng nhập tài khoản SpeakUp của bạn.",
    "hint": "Bấm Đăng nhập bằng Google, chọn Gmail bạn đã dùng ở vòng trước.",
    "href": "/login",
}


def _view(sess: dict, account: Account | None) -> dict:
    """What the panel shows: the task on screen, never the next one."""
    steps, at = sess["steps"], sess["at"]
    out = {
        "code": sess["code"],
        "round": sess["round"],
        "total": sum(1 for s in steps if s["outcome"] != NOT_APPLICABLE),
        "done": sum(1 for s in steps if s["outcome"] in (DONE, HELPED, SKIPPED)),
        "state": "task",
        "task": None,
        "last": None,
    }
    finished = [s for s in steps[:at] if s["outcome"] not in (None, NOT_APPLICABLE)]
    if finished:
        last = finished[-1]
        out["last"] = {"key": last["key"], "outcome": last["outcome"], "noted": bool(last["note"])}
    if sess["account_id"] is None:
        if account is not None and account.role is not Role.STUDENT:
            out["state"] = "wrong_role"
        elif sess["round"] >= 2:
            # Round 2 takes people who made their account in round 1: they sign in.
            out["task"] = {**_task_view(steps[0]), **SIGN_IN_TASK}
        else:
            out["task"] = _task_view(steps[0])  # S1 is making the account
        return out
    if at >= len(steps):
        out["state"] = "thanks" if sess["sus"] else "sus"
        return out
    out["task"] = _task_view(steps[at])
    return out


def _task_view(step: dict) -> dict:
    task = BY_KEY[step["key"]]
    hint = task.hint
    code = _repo().class_code() if task.check == "join" else None
    if code:
        # The code itself, so nobody has to look for the invitation.
        hint = f"Mã lớp: {code}. Nhập mã vào ô Vào lớp bằng mã rồi bấm Vào lớp."
    return {
        "key": task.key,
        "goal": task.goal,
        "hint": hint,
        "href": task.href,
    }


def _not_applicable(sess: dict, account: Account, fresh: bool) -> set[str]:
    """Tasks a returning participant has already done for good: their account, their class."""
    skip = set()
    if not fresh:
        skip.add("S1")
    if _repo().member_of_any_class(account.account_id):
        skip.add("S2")
    return skip


def _link(sess: dict, account: Account, google_at: str) -> dict:
    """Tie the session to the account; an account made or tied to Google now closes S1."""
    repo = _repo()
    made = repo.account_created_at(account.account_id)
    first = sess["steps"][0]
    # S1 was shown only to someone who began signed out (start); an account
    # older than that moment, already tied to Google, was not made for the test.
    begun = first["started_at"]
    when = max((t for t in (made, google_at) if t and begun and t >= begun), default=None)
    fresh = when is not None
    if fresh and first["outcome"] is None:
        first["finished_at"] = when
        first["outcome"] = DONE
        repo.save_steps(sess["session_id"], sess["steps"], sess["at"])
    return repo.link(sess["session_id"], account.account_id, _not_applicable(sess, account, fresh))


def _refresh(request: Request, account: Account | None, path: str | None = None) -> dict:
    sess = _mine(request)
    if sess["account_id"] is None and account is not None:
        if account.role is Role.STUDENT:
            # Only a Google account takes part: it is a real person's mailbox, so
            # one person cannot run the test as many made-up email accounts.
            google_at = _repo().google_linked_at(account.account_id)
            if google_at is None:
                return {**_view(sess, None), "state": "google"}
            sess = _link(sess, account, google_at)
    elif sess["account_id"] is not None and (
        account is None or account.account_id != sess["account_id"]
    ):
        # Someone else signed in on this browser, or nobody: the panel waits.
        return {**_view(sess, None), "state": "sign_in"}
    if sess["account_id"] is not None:
        sess = _advance(sess, path)
    return _view(sess, account)


# ================================================================= the participant


class UsabilityStartIn(BaseModel):
    round: int = Field(ge=1, le=MAX_ROUND)
    agree: bool


@router.post("/api/v1/usability/start", tags=["usability"])
def start(
    body: UsabilityStartIn,
    request: Request,
    response: Response,
    account: Account | None = Depends(optional_account),
) -> dict:
    """Agree and begin; the browser keeps the session in a cookie."""
    if not body.agree:
        raise HTTPException(422, "cần đồng ý tham gia trước khi bắt đầu")
    token = new_token()
    sess = _repo().start(body.round, STUDENT, token, _device(request))
    if account is None:
        sess["steps"][0]["started_at"] = sess["started_at"]
        _repo().save_steps(sess["session_id"], sess["steps"], 0)
    _set_cookie(response, token)
    request.cookies[COOKIE] = token
    return _refresh(request, account)


@router.get("/api/v1/usability/me", tags=["usability"])
def my_state(
    request: Request,
    path: str | None = Query(None, max_length=300, description="Trang người thử đang mở."),
    account: Account | None = Depends(optional_account),
) -> dict:
    """The task to show now; a task the data shows done is closed first."""
    return _refresh(request, account, path)


def _current(request: Request, account: Account | None) -> tuple[dict, dict]:
    sess = _mine(request)
    if sess["account_id"] is None or account is None or account.account_id != sess["account_id"]:
        raise HTTPException(409, "cần đăng nhập đúng tài khoản tham gia trước")
    if sess["at"] >= len(sess["steps"]):
        raise HTTPException(409, "đã làm hết các việc")
    return sess, sess["steps"][sess["at"]]


class UsabilitySkipIn(BaseModel):
    note: str | None = Field(None, max_length=MAX_NOTE)


@router.post("/api/v1/usability/me/skip", tags=["usability"])
def skip_task(
    body: UsabilitySkipIn, request: Request, account: Account | None = Depends(optional_account)
) -> dict:
    """Give up the task on screen; it counts as not completed."""
    sess, step = _current(request, account)
    step.update(outcome=SKIPPED, finished_at=_now(), note=(body.note or "").strip() or None)
    _repo().save_steps(sess["session_id"], sess["steps"], sess["at"] + 1)
    return _refresh(request, account)


class UsabilityNoteIn(BaseModel):
    key: str = Field(min_length=2, max_length=3)
    note: str = Field(min_length=1, max_length=MAX_NOTE)


@router.post("/api/v1/usability/me/note", tags=["usability"])
def note_task(body: UsabilityNoteIn, request: Request) -> dict:
    """What was hard about a task, in the participant's words."""
    sess = _mine(request)
    if body.key not in {s["key"] for s in sess["steps"]}:
        raise HTTPException(404, "không có việc này")
    _repo().note(sess["session_id"], body.key, body.note)
    return {"saved": True}


class UsabilitySusIn(BaseModel):
    answers: list[int] = Field(min_length=10, max_length=10)
    hardest: str | None = Field(None, max_length=MAX_NOTE)
    fix_first: str | None = Field(None, max_length=MAX_NOTE)


@router.post("/api/v1/usability/me/sus", tags=["usability"])
def submit_sus(
    body: UsabilitySusIn, request: Request, account: Account | None = Depends(optional_account)
) -> dict:
    """The ten SUS answers and the two open questions, once every task is behind."""
    sess = _mine(request)
    if sess["account_id"] is None or sess["at"] < len(sess["steps"]):
        raise HTTPException(409, "phiếu mở sau khi làm hết các việc")
    if sess["sus"]:
        raise HTTPException(409, "đã gửi phiếu")
    try:
        score = sus_score(body.answers)
    except ValueError as e:
        raise HTTPException(422, "mỗi câu chọn một mức từ 1 đến 5") from e
    _repo().save_sus(
        sess["session_id"],
        {
            "answers": body.answers,
            "score": score,
            "hardest": (body.hardest or "").strip() or None,
            "fix_first": (body.fix_first or "").strip() or None,
            "submitted_at": _now(),
        },
    )
    return {"score": score, **_refresh(request, account)}


@router.post("/api/v1/usability/me/leave", tags=["usability"])
def leave(response: Response) -> dict:
    """Stop: the panel goes away from this browser; what was recorded stays."""
    response.delete_cookie(COOKIE, path="/")
    return {"left": True}


# ================================================================= the administrator


def _teacher_band(reviews: list[dict]) -> str | None:
    if not reviews:
        return None
    last = reviews[-1]
    return last.get("new_band") or last.get("old_band")


def _submitted(round_no: int | None = None) -> list[dict]:
    """Only the sessions whose SUS form was sent: one left half-way is noise in the report."""
    return [s for s in _repo().all(round_no) if s.get("account_id") and s.get("sus")]


def _who(sessions: list[dict]) -> dict[str, dict]:
    """Name and email of each participant's account, to match the survey sheet."""
    return _repo().contacts_of(sorted({s["account_id"] for s in sessions}))


def _recordings(sessions: list[dict], who: dict[str, dict]) -> list[dict]:
    """The participants' recordings: what the model said, what a teacher said, how long it took."""
    rows = []
    for r in _repo().recordings_of(sorted(who)):
        a = r.get("assessment") or {}
        reviews = r.get("reviews") or []
        rows.append(
            {
                **who[r["account_id"]],
                "response_id": r["response_id"],
                "submitted_at": r.get("created_at"),
                # What the learner was shown first: the band before any teacher's change.
                "model_band": (reviews[0].get("old_band") if reviews else None)
                or a.get("overall_band"),
                "teacher_band": _teacher_band(reviews),
                "scoring_s": seconds_between(r.get("created_at"), a.get("scored_at")),
            }
        )
    return rows


def _session_row(sess: dict, who: dict[str, dict]) -> dict:
    steps = [
        {
            "key": s["key"],
            "outcome": s["outcome"],
            "started": s["started_at"] is not None,
            "completed": completed(s),
            "seconds": seconds_between(s["started_at"], s["finished_at"]),
            "note": s["note"],
        }
        for s in sess["steps"]
    ]
    return {
        **who[sess["account_id"]],
        "round": sess["round"],
        "device": sess["device"],
        "started_at": sess["started_at"],
        "steps": steps,
        "sus": sess["sus"],
    }


@router.get("/api/v1/admin/usability", tags=["admin"])
def usability_report(
    round: int | None = Query(
        None, ge=1, le=MAX_ROUND, description="Một vòng; bỏ trống là mọi vòng."
    ),
    account: Account = ADMIN_ONLY,
) -> dict:
    """The sessions sent in, the figures of each round and the participants' recordings."""
    sessions = _submitted(round)
    who = _who(sessions)
    rounds = sorted({s["round"] for s in _submitted()})
    recordings = _recordings(sessions, who)
    return {
        "rounds": rounds,
        "figures": {
            str(n): round_figures([s for s in sessions if s["round"] == n])
            for n in rounds
            if round is None or n == round
        },
        "model": model_figures(recordings),
        "sessions": [_session_row(s, who) for s in sessions],
        "recordings": recordings,
        "tasks": [{"key": t.key, "goal": t.goal, "standard_s": t.standard_s} for t in TASKS],
        "class_code": _repo().class_code(),
    }


class UsabilityClassCodeIn(BaseModel):
    code: str = Field("", max_length=20, description="Mã vào lớp; để trống là bỏ mã.")


@router.put("/api/v1/admin/usability/class-code", tags=["admin"])
def set_usability_class_code(body: UsabilityClassCodeIn, account: Account = ADMIN_ONLY) -> dict:
    """The class the test sends people to: its join code shows in the panel at S2."""
    repo = _repo()
    code = clean_code(body.code)
    name = None
    if code:
        name = repo.class_name_of_code(code)
        if name is None:
            raise HTTPException(422, "Không có lớp nào đang mở mã này.")
    repo.set_class_code(code or None, account.account_id)
    return {"class_code": code or None, "class_name": name}


def _cell(value: object) -> object:
    """A participant's note opened in a spreadsheet stays text, never a formula."""
    if isinstance(value, str) and value[:1] in ("=", "+", "-", "@", "\t", "\r"):
        return "'" + value
    return value


def _csv(header: list[str], rows: list[list]) -> str:
    out = io.StringIO()
    writer = csv.writer(out)
    writer.writerow(header)
    writer.writerows([[_cell(v) for v in row] for row in rows])
    return out.getvalue()


def _outcome(step: dict | None) -> str | None:
    if step is None or step["outcome"] is None:
        return None
    if step["outcome"] == NOT_APPLICABLE:
        return NOT_APPLICABLE
    return "done" if step["completed"] else "not_done"


@router.get("/api/v1/admin/usability/export", tags=["admin"], response_class=PlainTextResponse)
def usability_export(
    kind: Literal["people", "recordings"] = Query("people"),
    round: int | None = Query(None, ge=1, le=MAX_ROUND),
    account: Account = ADMIN_ONLY,
) -> Response:
    """The rows of the report as CSV, keyed by email to match the survey sheet: one row
    per participant and round (tasks, SUS, notes), or one per recording."""
    sessions = _submitted(round)
    who = _who(sessions)
    if kind == "people":
        keys = [t.key for t in TASKS]
        rows = []
        for row in (_session_row(s, who) for s in sessions):
            by_key = {x["key"]: x for x in row["steps"]}
            sus = row["sus"] or {}
            notes = "; ".join(f"{x['key']}: {x['note']}" for x in row["steps"] if x["note"])
            rows.append(
                [
                    row["name"],
                    row["email"],
                    row["round"],
                    row["device"],
                    row["started_at"],
                    *[
                        v
                        for k in keys
                        for v in (_outcome(by_key.get(k)), (by_key.get(k) or {}).get("seconds"))
                    ],
                    *(sus.get("answers") or [None] * 10),
                    sus.get("score"),
                    # One comment box today; older forms had two questions.
                    " · ".join(filter(None, (sus.get("hardest"), sus.get("fix_first")))) or None,
                    notes or None,
                ]
            )
        body = _csv(
            [
                "name",
                "email",
                "round",
                "device",
                "started_at",
                *[f"{k}_{c}" for k in keys for c in ("outcome", "seconds")],
                *[f"q{i}" for i in range(1, 11)],
                "sus",
                "comment",
                "notes",
            ],
            rows,
        )
    else:
        cols = [
            "name",
            "email",
            "response_id",
            "submitted_at",
            "model_band",
            "teacher_band",
            "scoring_s",
        ]
        body = _csv(cols, [[r[c] for c in cols] for r in _recordings(sessions, who)])
    name = f"usability-{kind}" + (f"-round{round}" if round else "") + ".csv"
    return Response(
        body,
        media_type="text/csv; charset=utf-8",
        headers={"Content-Disposition": f'attachment; filename="{name}"'},
    )
