"""The teacher's side of the assessment service: queue, lock, decide, statistics.

FR-29..FR-31 and FR-79 (D041). Only a teacher's decision through this router
can set `teacher_verified`; the reviewer is taken from the session, never from
the request, so the audit log can prove who changed a score.
"""

from __future__ import annotations

from datetime import date, datetime, timedelta
from typing import Literal

from fastapi import APIRouter, HTTPException, Query, Response
from fastapi.responses import JSONResponse

from aicefr.api.deps import STAFF_ONLY
from aicefr.api.schemas import QueueItem, ReviewClose, ReviewDecision
from aicefr.contracts import ResponseStatus, Review
from aicefr.practice.streak import LOCAL_TZ
from aicefr.services.core.assessment import live_api
from aicefr.services.core.assessment.context import (
    in_view,
    students_in_view,
    students_of_class,
    svc,
)
from aicefr.storage.activity import MAX_DAYS
from aicefr.storage.auth_repository import Account, Role
from aicefr.storage.repository import InvalidStateError

router = APIRouter()

# In place of a class id: the students in no running class, whose work no teacher sees.
NO_CLASS = "none"


@router.get("/api/v1/review/queue", response_model=list[QueueItem], tags=["teacher"])
def review_queue(
    response: Response,
    limit: int = Query(50, ge=1, le=200),
    class_id: str | None = Query(
        None,
        description="Chỉ một lớp; bỏ trống là mọi lớp được xem; `none` (quản trị viên) là sinh viên"
        " chưa có lớp đang hoạt động.",
    ),
    account: Account = STAFF_ONLY,
) -> list[QueueItem]:
    """The review queue, including who is currently looking at each response.

    D071: a teacher's queue holds the work of their classes' students, by
    name; an administrator's holds everyone's, students in no class included.

    SCRUM-182: `class_id` keeps it to the members of one class. The rows are the
    oldest `limit`; the header `X-Total-Count` says how many wait in all, so a
    long queue is never read as a short one.
    """
    s = svc()
    owners: set[str] | None
    if class_id is None:
        owners = students_in_view(account)
    elif class_id == NO_CLASS and account.role is Role.ADMIN:
        owners = s.repo.waiting_owners() - s.classrooms.enrolled()
    else:
        owners = students_of_class(account, class_id)
    rows = s.repo.queue_with_locks(ResponseStatus.REVIEW_REQUIRED, limit, owners=owners)
    waiting = len(rows) if len(rows) < limit else s.repo.count_waiting_review(owners=owners)
    response.headers["X-Total-Count"] = str(waiting)
    people = {r[k] for r in rows for k in ("account_id", "locked_by") if r.get(k)}
    names = s.peers.identity.display_names(account_ids=sorted(people)) if people else {}
    for r in rows:
        if r.get("locked_by"):
            r["locked_by"] = names.get(r["locked_by"], "giảng viên khác")
    return [QueueItem(**r, student_name=names.get(r.get("account_id") or "")) for r in rows]


def _name(account_id: str) -> str:
    """Who holds a review, as a teacher reads it."""
    names = svc().peers.identity.display_names(account_ids=[account_id])
    return names.get(account_id, "giảng viên khác")


@router.post("/api/v1/review/{response_id}/lock", tags=["teacher"])
def lock_review(response_id: str, account: Account = STAFF_ONLY) -> dict:
    """Claim the right to review one response for 15 minutes. FR-29.

    Without this step, two teachers opening the same response would overwrite
    each other's decision and neither would know.
    """
    repo = svc().repo
    if repo.status_of(response_id) is None:
        raise HTTPException(404, "không tìm thấy bài này")
    in_view(account, response_id)
    granted, holder = repo.lock_response(response_id, account.account_id)
    if not granted:
        raise HTTPException(409, f"bài đang được {_name(holder)} xem")
    live_api.queue_changed(repo.owner_of(response_id))  # D086: "đang được duyệt"
    return {"status": "ok"}


@router.delete("/api/v1/review/{response_id}/lock", tags=["teacher"])
def unlock_review(response_id: str, account: Account = STAFF_ONLY) -> dict:
    repo = svc().repo
    repo.unlock_response(response_id, account.account_id)
    live_api.queue_changed(repo.owner_of(response_id))
    return {"status": "ok"}


@router.get("/api/v1/responses/{response_id}/history", tags=["teacher"])
def history(response_id: str, account: Account = STAFF_ONLY) -> list[Review]:
    """Edit history of a result: value before, value after, reason, and who did it. FR-31."""
    in_view(account, response_id)
    return svc().repo.review_history(response_id)


@router.post("/api/v1/review/{response_id}", tags=["teacher"])
def submit_review(
    response_id: str, decision: ReviewDecision, account: Account = STAFF_ONLY
) -> JSONResponse:
    """A teacher approves or changes a score. Only this path can set teacher_verified."""
    repo = svc().repo
    in_view(account, response_id)
    holder = repo.locked_by(response_id)
    if holder is not None and holder != account.account_id:
        raise HTTPException(409, f"bài đang được {_name(holder)} xem, chưa lưu được")
    try:
        out = repo.apply_review(
            response_id,
            account.account_id,
            decision.new_score,
            decision.new_band,
            decision.reason,
        )
    except InvalidStateError as e:
        # 409, not 422: the request is well formed, the response is simply not
        # in a state that accepts a decision.
        raise HTTPException(409, str(e)) from e
    if out is None:
        raise HTTPException(404, "không tìm thấy bài")
    repo.unlock_response(response_id, account.account_id)
    live_api.review_done(response_id)
    return JSONResponse(out.model_dump(mode="json"))


@router.post("/api/v1/review/{response_id}/close", tags=["teacher"])
def close_review(
    response_id: str, decision: ReviewClose, account: Account = STAFF_ONLY
) -> JSONResponse:
    """Close a response the machine could not score, without a score: it becomes REJECTED."""
    repo = svc().repo
    in_view(account, response_id)
    holder = repo.locked_by(response_id)
    if holder is not None and holder != account.account_id:
        raise HTTPException(409, f"bài đang được {_name(holder)} xem, chưa lưu được")
    try:
        out = repo.close_unscorable(response_id, account.account_id, decision.reason)
    except InvalidStateError as e:
        raise HTTPException(409, str(e)) from e
    if out is None:
        raise HTTPException(404, "không tìm thấy bài")
    repo.unlock_response(response_id, account.account_id)
    live_api.review_done(response_id)
    return JSONResponse(out.model_dump(mode="json"))


@router.get("/api/v1/review/stats", tags=["teacher"])
def cohort_stats(
    class_id: str | None = Query(None, description="Chỉ một lớp; bỏ trống là mọi lớp được xem."),
    account: Account = STAFF_ONLY,
) -> dict:
    """Class-level statistics. FR-29.

    Teacher-only rather than admin-only on purpose: this is the screen that
    tells a teacher whether the machine is worth trusting on their own class.

    SCRUM-182: without `class_id` the numbers add up every class the account
    reads (a teacher's classes, everyone for an administrator); with it, the
    members of that one class.
    """
    owners = students_in_view(account) if class_id is None else students_of_class(account, class_id)
    return svc().repo.cohort_stats(owners=owners)


@router.get("/api/v1/review/activity", tags=["teacher"])
def review_activity(
    granularity: Literal["day", "week", "month"] = "day",
    first: date | None = Query(None, alias="from"),
    last: date | None = Query(None, alias="to"),
    class_id: str | None = Query(None, description="Chỉ một lớp; bỏ trống là mọi lớp được xem."),
    account: Account = STAFF_ONLY,
) -> dict:
    """Lượt nộp, đã chấm, đã duyệt theo ngày/tuần/tháng trong một khoảng ngày. FR-29.

    Không đặt khoảng thì lấy 30 ngày gần nhất tính theo giờ Việt Nam. Chỉ đếm bài, không
    xếp hạng ai, và trong phạm vi sinh viên của các lớp giảng viên (D071). SCRUM-182: có
    `class_id` thì chỉ các thành viên của lớp đó.
    """
    today = datetime.now(LOCAL_TZ).date()
    last = last or today
    first = first or last - timedelta(days=29)
    if first > last:
        raise HTTPException(422, "ngày bắt đầu phải trước hoặc bằng ngày kết thúc")
    if (last - first).days >= MAX_DAYS:
        raise HTTPException(422, f"khoảng thời gian tối đa {MAX_DAYS} ngày")
    owners = students_in_view(account) if class_id is None else students_of_class(account, class_id)
    buckets = svc().repo.review_activity(first, last, granularity, owners)
    return {
        "granularity": granularity,
        "from": first.isoformat(),
        "to": last.isoformat(),
        "buckets": buckets,
    }
