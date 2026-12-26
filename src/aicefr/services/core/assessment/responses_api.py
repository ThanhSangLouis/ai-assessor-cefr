"""The student's side of the assessment service: submit, report, progress, own data.

FR-01..FR-05, FR-27, FR-35, FR-38, Moved out of the single application
with D043; the rules are unchanged.
"""

from __future__ import annotations

import logging
import os
import tempfile
import uuid
from datetime import UTC, datetime
from pathlib import Path

from fastapi import APIRouter, Depends, Form, HTTPException, Query, UploadFile
from fastapi import Response as HttpResponse
from fastapi.concurrency import run_in_threadpool
from fastapi.responses import FileResponse, JSONResponse

from aicefr.api import period
from aicefr.api.deps import require_login
from aicefr.api.schemas import QueueItem, ResponsePage, SubmitResponse
from aicefr.audio.decoder import SNIFF_BYTES, DecodeBudgetExceeded, probe_budget, sniff
from aicefr.contracts import (
    ProcessingRequest,
    ReasonCode,
    Response,
    ResponseStatus,
)
from aicefr.infra.blobs import audio_response
from aicefr.observability import count
from aicefr.practice.achievements import BY_CODE
from aicefr.qc import audio_qc
from aicefr.report.level import current_level, next_task, window_start
from aicefr.scoring.band_map import position, thresholds_of
from aicefr.services.core.assessment import replay_api, scoring
from aicefr.services.core.assessment.context import (
    CONFIG_VERSION,
    active_model_name,
    can_view,
    svc,
)
from aicefr.storage.auth_repository import Account

logger = logging.getLogger(__name__)
router = APIRouter()


# ================================================================= submit and read


@router.post("/api/v1/responses", response_model=SubmitResponse, tags=["student"])
async def submit_response(
    audio: UploadFile,
    response: HttpResponse,
    task_id: str = Form(...),
    account: Account = Depends(require_login),
) -> SubmitResponse:
    """Accept one audio file, queue it for scoring and return the response id right away.

    Returns HTTP 202 rather than 200: the response has only been accepted, it
    has no result yet.
    """
    s = svc()
    # The owner comes from the session, never from the form: a form field
    # let a student submit under somebody else's name.
    task = s.tasks.get(task_id)
    if task is None:
        raise HTTPException(422, "đề bài không tồn tại")

    rid = uuid.uuid4().hex[:12]

    # Stream the upload to a temporary file instead of reading it into memory:
    # counting while writing enforces the size limit against what has actually
    # arrived. The recording reaches the blob store (D051: disk or object
    # storage) only once it is known to be audio.
    head = b""
    written = 0
    fd, tmp_name = tempfile.mkstemp(prefix=f"aicefr-{rid}-", suffix=".part")
    os.close(fd)
    tmp_path = Path(tmp_name)
    try:
        with tmp_path.open("wb") as out:
            while chunk := await audio.read(256 * 1024):
                written += len(chunk)
                # AICEFR_MAX_UPLOAD, read where QC reads it: one source for the limit.
                if written > audio_qc.MAX_BYTES:
                    raise HTTPException(413, "file vượt quá 25 MiB")
                if len(head) < SNIFF_BYTES:
                    head += chunk[: SNIFF_BYTES - len(head)]
                out.write(chunk)
    except HTTPException:
        tmp_path.unlink(missing_ok=True)
        raise

    # Decide the format from the bytes, never from the name the browser sent.
    kind = sniff(head)
    if kind is None or written == 0:
        tmp_path.unlink(missing_ok=True)
        raise HTTPException(
            415, "không nhận ra định dạng audio. Hãy nộp file wav, flac, mp3, m4a hoặc webm"
        )

    # SEC-02: WAV/FLAC/OGG khai trong header bao nhieu kenh, Hz va khung; mot file
    # nen nho co the hua hang GB float32. Chi doc header -- khong mot mau nao --
    # va tu choi truoc khi luu blob hay xep hang. Dinh dang qua ffmpeg da bi -t/-fs
    # chan o may cham.
    if kind in ("wav", "flac", "ogg"):
        try:
            probe_budget(tmp_path)
        except DecodeBudgetExceeded as e:
            tmp_path.unlink(missing_ok=True)
            logger.warning("audio.decode_rejected request=%s %s", rid, e.log_fields())
            raise HTTPException(413, str(e)) from e

    # The rest -- the blob store, the database, the bus, the metering call --
    # blocks. Run on the event loop, it held every other request of this
    # service while one upload was being stored and queued (D066).
    def accept() -> SubmitResponse:
        # The stored name comes from the sniffed type, so the uploaded filename never
        # influences the path written to disk. It is also the recording's key in the
        # blob store the speech service reads from.
        audio_key = f"{rid}.{kind}"

        # D049: on the metered channel, hold what the longest recording the task
        # allows would cost; settled on the real length once there is a result.
        # Off (the school deployment, BR-29/BR-30) this always allows.
        metering = getattr(s.peers, "metering", None)
        refusal = (
            metering.hold(
                account_id=account.account_id,
                action="assessment",
                key=rid,
                max_seconds=task.max_seconds,
            )
            if metering is not None
            else None
        )
        if refusal:
            tmp_path.unlink(missing_ok=True)
            raise HTTPException(402, refusal)
        try:
            s.blobs.put(audio_key, tmp_path.read_bytes())
        finally:
            tmp_path.unlink(missing_ok=True)
        # What the response keeps: the file's path on disk, the bare key in object
        # storage (D051). `key_of` reads the key back out of either.
        local = s.blobs.local_path(audio_key)
        audio_ref = str(local) if local is not None else audio_key

        req = ProcessingRequest(
            response_id=rid,
            task_id=task_id,
            audio_path=audio_ref,
            prompt_version=task.prompt_version,
            config_version=CONFIG_VERSION,
        )

        # Persist immediately in the QUEUED state and reply, instead of waiting for
        # the pipeline to finish: AC-05.1 wants the 202 back in under 300 ms, while
        # NFR-01 allows the pipeline up to 60 seconds.
        s.repo.save(
            Response(
                response_id=rid,
                status=ResponseStatus.QUEUED,
                config_version=CONFIG_VERSION,
                prompt_version=req.prompt_version,
            ),
            task_id,
            account_id=account.account_id,
            audio_key=audio_ref,
        )
        count("submissions_total")
        try:
            scoring.dispatch(req, audio_key, task, account.account_id)
        except Exception as e:
            # The response is saved and nothing will score it: close it now rather
            # than leave the student watching a QUEUED page until the next restart.
            logger.exception("could not hand %s to the speech service", rid)
            s.repo.set_status(
                rid,
                ResponseStatus.FAILED,
                [ReasonCode.PROCESSING_INTERRUPTED],
                only_from=(ResponseStatus.QUEUED,),
            )
            scoring.settle_charge(rid)
            raise HTTPException(
                503, "chưa gửi được bài tới máy chấm, hãy nộp lại sau ít phút"
            ) from e

        response.status_code = 202
        return SubmitResponse(
            response_id=rid,
            status=ResponseStatus.QUEUED.value,
            message="Đã nhận bài, đang xử lý.",
        )

    return await run_in_threadpool(accept)


@router.get("/api/v1/responses/{response_id}", tags=["student"])
def get_report(response_id: str, account: Account = Depends(require_login)) -> JSONResponse:
    """Read the report of one response.

    FR-04: someone else's response returns 404, not 403. A 403 would confirm
    that the response exists, which still leaks information to a caller who has
    no right to it.
    """
    repo = svc().repo
    if repo.status_of(response_id) is None or not can_view(account, repo.owner_of(response_id)):
        raise HTTPException(404, "không tìm thấy bài này")
    report = repo.get(response_id)
    if report is None:
        raise HTTPException(409, "bài này không có bản ghi âm và báo cáo chi tiết")
    out = report.model_dump(mode="json")
    a = out.get("assessment")
    if a and a.get("overall_score") is not None:
        a["band_position"] = position(a["overall_score"], a.get("overall_band"), _band_thresholds())
    return JSONResponse(out)


def _band_thresholds() -> dict[str, float]:
    """The band boundaries of the model in force (D059)."""
    from aicefr.scoring.scorer import load_model

    return thresholds_of(load_model(active_model_name()).get("band_thresholds"))


@router.get("/api/v1/responses/{response_id}/audio", tags=["student"])
def get_audio(response_id: str, account: Account = Depends(require_login)) -> FileResponse:
    """Play back the recording. Needed by FR-24: clicking a piece of evidence seeks to it.

    The permission check is identical to the report endpoint: the audio must not
    become a side door to data the report already blocks. A voice identifies a
    person, so every access is audited.
    """
    repo = svc().repo
    if not can_view(account, repo.owner_of(response_id)):
        raise HTTPException(404, "không tìm thấy bài này")
    repo.write_audit(account.account_id, "AUDIO_ACCESS", response_id, None)
    # The returned filename uses the response id, not the original name:
    # AC-02.4 forbids keeping a name that usually holds a real name.
    return audio_response(svc().blobs, repo.audio_key_of(response_id), f"{response_id}.wav")


@router.get("/api/v1/responses/{response_id}/status", tags=["student"])
def response_status(response_id: str, account: Account = Depends(require_login)) -> dict:
    """A lightweight status for the progress page to poll. FR-05."""
    repo = svc().repo
    status_info = repo.status_of(response_id)
    if status_info is None or not can_view(account, repo.owner_of(response_id)):
        raise HTTPException(404, "không tìm thấy bài này")
    status_info["is_pending"] = ResponseStatus(status_info["status"]).is_pending
    return status_info


@router.get("/api/v1/me/responses", response_model=list[QueueItem], tags=["student"])
def my_responses(
    account: Account = Depends(require_login),
    limit: int = Query(200, ge=1, le=500),
) -> list[QueueItem]:
    """The caller's own responses. Serves FR-04."""
    return [QueueItem(**r) for r in svc().repo.list_by_account(account.account_id, limit)]


@router.get("/api/v1/me/responses/page", response_model=ResponsePage, tags=["student"])
def my_responses_page(
    window: dict[str, str] = Depends(period.days),
    offset: int = Depends(period.offset),
    limit: int = Depends(period.limit),
    account: Account = Depends(require_login),
) -> ResponsePage:
    """The caller's own responses, a page at a time, over a range of days (SCRUM-212)."""
    rows, total = svc().repo.page_by_account(
        account.account_id, window=window, skip=offset, limit=limit
    )
    return ResponsePage(items=[QueueItem(**r) for r in rows], total=total)


@router.get("/api/v1/tasks", tags=["student"])
def list_tasks(account: Account = Depends(require_login)) -> list[dict]:
    """Speaking prompts a student can answer, each with its band. FR-01, D076."""
    return [
        {
            "task_id": t.task_id,
            "title": t.title,
            "prompt_text": t.prompt_text,
            "prompt_version": t.prompt_version,
            "band": t.band.value if t.band else None,
            "min_seconds": t.min_seconds,
            "max_seconds": t.max_seconds,
        }
        for t in svc().tasks.list_active()
    ]


# ================================================================= own data


# FR-34. Two things make this different from "dump the tables": a `fields`
# block saying what each piece of data is FOR, and it is the student's own
# export, reachable without asking an administrator.
FIELD_PURPOSES: dict[str, str] = {
    "account_id": "Mã tài khoản gắn bài nói với bạn. Không chứa họ tên hay email.",
    "response_id": "Mã bài nói, dùng để tra cứu và để xoá đúng bản ghi khi bạn yêu cầu.",
    "task_id": "Đề bài đã nói, để so sánh các bài cùng đề.",
    "status": "Trạng thái xử lý của bài.",
    "created_at": "Thời điểm nộp, dùng để áp chính sách lưu trữ 12 tháng.",
    "overall_score": "Điểm ước lượng của hệ thống trên thang 1-6.",
    "overall_band": "Band ước lượng A1–C2. Không phải chứng chỉ.",
    "teacher_verified": "Giảng viên đã xác nhận kết quả này hay chưa.",
    "model_version": "Phiên bản mô hình đã chấm bài, để truy lại khi kết quả bị nghi ngờ.",
    "transcript": "Bản chép lời do máy nhận dạng, dùng để trích bằng chứng.",
    "features": "Các số đo trích từ bản ghi (nhịp nói, ngừng nghỉ, từ vựng).",
    "evidence": "Các đoạn cụ thể trong bản ghi dùng làm căn cứ cho nhận xét.",
    "comments": "Nhận xét sinh từ số đo, mỗi câu kèm bằng chứng.",
    "priorities": "Gợi ý luyện tập, xếp theo mức ảnh hưởng tới điểm.",
    "review_history": "Mỗi lần giảng viên sửa điểm: trước, sau, lý do, thời điểm.",
    "audio": "Tệp ghi âm KHÔNG nằm trong tệp này vì kích thước; tải riêng ở"
    " /api/v1/responses/{id}/audio.",
    "achievements": "Thành tựu bạn đã đạt và ngày đạt. Chỉ bạn thấy, không dựa vào điểm,"
    " không dùng để xếp hạng; xoá dữ liệu là xoá luôn.",
    "replay_labels": "Câu trả lời của bạn khi nghe lại bài của mình (D056): đoạn nào, bạn thấy"
    " đoạn đó thế nào, bạn định nói gì. Hiện lại cho bạn trên trang Tiến độ; chỉ được phân tích"
    " khi bạn cho phép dùng cho nghiên cứu; xoá dữ liệu là xoá luôn.",
    "learning_plans": "Lộ trình riêng bạn đã nhờ hệ thống ghép: mục tiêu bạn nhập và các bài"
    " được chọn. Chỉ dùng để hiện trên trang Luyện tập; xoá dữ liệu là xoá luôn.",
    "word_drills": "Các từ máy nghe chưa rõ bạn đã luyện lại (D089): từ, cụm từ, mỗi lượt nói"
    " lại máy nghe rõ hay chưa. Bản ghi các lượt này không được lưu; xoá dữ liệu là xoá luôn.",
    "drill_passages": "Các đoạn đọc viết quanh những từ đó (D090): các từ, đoạn văn, ai viết (AI"
    " hay ghép từ cụm từ của bạn) và mỗi lần đọc, từ nào máy nghe rõ. Bản ghi không được lưu;"
    " xoá dữ liệu là xoá luôn.",
}


@router.get("/api/v1/me/export.json", tags=["student"])
def export_my_data(account: Account = Depends(require_login)) -> JSONResponse:
    """Everything the system holds about the caller, and what it is used for.

    Lesson attempts and achievements come from the learning service (D043);
    the export is still one file.
    """
    s = svc()
    responses = []
    for row in s.repo.list_by_account(account.account_id):
        report = s.repo.get(row["response_id"])
        # Without a report, the export still lists what is held about the response.
        item = dict(row) if report is None else report.model_dump(mode="json")
        item["created_at"] = row["created_at"]
        item["task_id"] = row["task_id"]
        item["review_history"] = [
            r.model_dump(mode="json") for r in s.repo.review_history(row["response_id"])
        ]
        responses.append(item)

    lesson_attempts = [
        {
            k: a[k]
            for k in (
                "attempt_id",
                "lesson_id",
                "lesson_version",
                "step_id",
                "round",
                "created_at",
                "result",
            )
        }
        for a in s.peers.learning.attempts(account_id=account.account_id)
    ]
    achievements = s.peers.learning.achievements(account_id=account.account_id)
    s.repo.write_audit(account.account_id, "export.personal", None, f"responses={len(responses)}")
    return JSONResponse(
        {
            "exported_at": datetime.now(UTC).isoformat(timespec="seconds"),
            "fields": FIELD_PURPOSES,
            "response_count": len(responses),
            "responses": responses,
            "lesson_attempt_count": len(lesson_attempts),
            "lesson_attempts": lesson_attempts,
            "learning_plans": s.peers.learning.plans_of(account_id=account.account_id),
            "word_drills": s.peers.learning.drills_of(account_id=account.account_id),
            "drill_passages": s.peers.learning.passages_of(account_id=account.account_id),
            "replay_labels": replay_api.my_labels(account.account_id) if s.replays else [],
            "achievements": [
                {
                    "code": code,
                    "title": BY_CODE[code].title if code in BY_CODE else code,
                    "unlocked_at": stored["unlocked_at"],
                }
                for code, stored in achievements.items()
            ],
        },
        headers={"Content-Disposition": 'attachment; filename="du-lieu-cua-toi.json"'},
    )


# ================================================================= progress (FR-27, D042)

# Below this many results there is no trend to speak of, only two points and a
# line drawn between them.
MIN_RESULTS_FOR_TREND = 5


def _level_of(account: Account, limits: dict[str, float]) -> dict:
    """The learner's level and, while it cannot be stated yet, the task to answer next (D124)."""
    now = datetime.now(UTC)
    rows = svc().repo.level_rows([account.account_id], window_start(now))[account.account_id]
    level = current_level(rows, limits, now)
    suggestion = None
    if level["status"] != "ok":
        tasks = svc().tasks.list_active()
        task_id = next_task(
            rows, [(t.task_id, t.band.value if t.band else None) for t in tasks], now
        )
        found = next((t for t in tasks if t.task_id == task_id), None)
        if found:
            suggestion = {
                "task_id": found.task_id,
                "title": found.title,
                "band": found.band.value if found.band else None,
            }
    return {**level, "next_task": suggestion}


@router.get("/api/v1/me/level", tags=["student"])
def my_level(account: Account = Depends(require_login)) -> dict:
    """The learner's current level on its own, for the screens that show one result. FR-106, D124.

    A single response's band is an estimate of that recording. The report of a
    response puts the level next to it, so the learner reads the band of several
    responses as their result and the band of one as a step towards it.
    """
    return _level_of(account, _band_thresholds())


@router.get("/api/v1/me/progress", tags=["student"])
def my_progress(account: Account = Depends(require_login)) -> dict:
    """The learner's own results in time order, with the trend named plainly. FR-27.

    The trend is the difference between the first and last third of the series,
    and it is reported only from five results onward: two attempts a week apart
    differ by measurement noise as much as by learning (`ridge_resp_v2` has an
    RMSE of 0.53 on its own validation data).
    """
    from aicefr.report.habits import NAMES as HABIT_NAMES
    from aicefr.report.habits import clarity_series, habit_series
    from aicefr.scoring.scorer import load_model

    # The instrument's own error, read from the artifact rather than typed in
    # twice: retrain the model and the bar for calling something progress moves
    # with it.
    rmse = float(load_model(active_model_name()).get("cv_rmse") or 0.53)

    rows = svc().repo.progress_series(account.account_id)
    scores = [r["overall_score"] for r in rows if r["overall_score"] is not None]

    trend: dict = {"direction": "chua_du_du_lieu", "delta": None, "note": ""}
    if len(scores) >= MIN_RESULTS_FOR_TREND:
        cut = max(1, len(scores) // 3)
        delta = (sum(scores[-cut:]) / cut) - (sum(scores[:cut]) / cut)
        if abs(delta) < rmse:
            trend = {
                "direction": "chua_ro",
                "delta": round(delta, 2),
                "note": (
                    f"Thay đổi {delta:+.2f} điểm còn nhỏ hơn sai số của chính mô hình"
                    f" (RMSE {rmse:.2f}), nên chưa kết luận được là tiến bộ hay chưa."
                ),
            }
        else:
            trend = {
                "direction": "tang" if delta > 0 else "giam",
                "delta": round(delta, 2),
                "note": (
                    f"Trung bình {cut} bài gần nhất so với {cut} bài đầu:"
                    f" {delta:+.2f} điểm. Vẫn là ước lượng của máy, không phải kết quả thi."
                ),
            }
    else:
        trend["note"] = (
            f"Cần ít nhất {MIN_RESULTS_FOR_TREND} bài có điểm mới nói được về xu hướng."
            f" Hiện có {len(scores)} bài."
        )

    limits = _band_thresholds()
    for r in rows:
        r["band_position"] = (
            position(r["overall_score"], r.get("overall_band"), limits)
            if r["overall_score"] is not None
            else None
        )
    return {
        "band_thresholds": limits,
        # D119: one band for the learner, read from several recent responses.
        "level": _level_of(account, limits),
        "results": rows,
        "verified_count": sum(1 for r in rows if r["teacher_verified"]),
        "trend": trend,
        # D070: the habits the next-band targets name, over the same assessments.
        "habits": [
            *habit_series(svc().repo.feature_series(account.account_id, HABIT_NAMES)),
            # D089: the share of unclear words, which the word drill aims to lower.
            clarity_series(svc().repo.unsure_series(account.account_id)),
        ],
        "note": (
            "Điểm chưa được giảng viên xác nhận chỉ là ước lượng của máy."
            " Biểu đồ vẽ cả hai loại nhưng phân biệt rõ."
        ),
    }
