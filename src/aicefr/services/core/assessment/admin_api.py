"""The administrator's side of the assessment service: models, thresholds, exports, erasure.

FR-08, FR-34..FR-36, FR-80 (D042). Erasure starts here, where the recordings
are, and reaches the learning service for lesson attempts (D043): one
participant's data goes everywhere it is, or the administrator is told what
could not be reached.
"""

from __future__ import annotations

import json
import logging
from datetime import UTC, datetime

from fastapi import APIRouter, Depends, HTTPException, Query, Response
from pydantic import BaseModel, Field

from aicefr.api.deps import ADMIN_ONLY, require_login
from aicefr.api.schemas import EraseRequest, QueueItem
from aicefr.auth.sessions import COOKIE_NAME
from aicefr.observability import count
from aicefr.platform.bus import BusTimeout
from aicefr.platform.rpc import RemoteError
from aicefr.qc import audio_qc
from aicefr.services.core.assessment.context import (
    ACTIVE_MODEL_KEY,
    CONFIG_VERSION,
    QC_CONFIG_KEY,
    QC_EDITABLE,
    active_model_name,
    active_qc,
    name_of,
    scorable_duration,
    svc,
)
from aicefr.storage.auth_repository import Account, Role

logger = logging.getLogger(__name__)
router = APIRouter()

HEALTH_QUEUE = "speech.health"

# Artifacts kept on disk because something still reads them -- `ridge_resp_v2`
# is the default model and the base of `ridge_resp_v2_cal` and of the CV+
# calibration, `ridge_resp_v1` names old results -- but no longer offered: an
# uncalibrated earlier version, and `ridge_v3`, which grades whole exam
# sittings and cannot be activated anyway. One of them still shows while it is
# the active model, so the list never hides what is grading.
RETIRED_MODELS = frozenset({"ridge_resp_v1", "ridge_resp_v2", "ridge_v3"})


@router.get("/api/v1/responses", response_model=list[QueueItem], tags=["admin"])
def list_responses(
    limit: int = Query(200, ge=1, le=500), account: Account = ADMIN_ONLY
) -> list[QueueItem]:
    """Every response with the machine's band."""
    return [QueueItem(**r) for r in svc().repo.list_all(limit)]


@router.get("/api/v1/stats", tags=["admin"])
def stats_summary(account: Account = ADMIN_ONLY) -> dict:
    return svc().repo.stats()


# ================================================================= models (FR-36)


@router.get("/api/v1/admin/models", tags=["admin"])
def list_models(
    retired: bool = Query(False, description="Cả các mô hình đã thôi dùng"),
    account: Account = ADMIN_ONLY,
) -> list[dict]:
    """Scoring artifacts on disk, with the metrics each one reports. FR-36."""
    from aicefr.scoring import artifacts
    from aicefr.scoring.factory import build_scorer
    from aicefr.scoring.scorer import IncompatibleModelError, load_model

    active = active_model_name()
    out = []
    for stem in artifacts.available():
        # The CV+ calibration artifact (D022) sits in the same folder but is not a
        # scoring model; listing it as "incompatible" would mean nothing.
        if stem.startswith("conformal_"):
            continue
        if stem in RETIRED_MODELS and stem != active and not retired:
            continue
        try:
            m = load_model(stem)
        except Exception as e:  # noqa: BLE001 - a broken artifact must be listed, not hidden
            # The exception text can carry file paths and library internals; it goes to
            # the server log, the page only names the kind of failure (CodeQL
            # py/stack-trace-exposure).
            logger.warning("model artifact %s does not load", stem, exc_info=True)
            out.append(
                {
                    "name": stem,
                    "usable": False,
                    "error": f"Không nạp được tệp mô hình ({type(e).__name__})",
                }
            )
            continue
        # An artifact can load fine and still be unusable here: `ridge_v3` was
        # fitted on whole exam sittings and reports a higher correlation for a
        # different task. Saying so stops an administrator activating it.
        try:
            missing = getattr(build_scorer(stem), "missing_files", lambda: [])()
            compatible = not missing
            why = f"thiếu tệp mô hình văn bản: {missing}" if missing else None
        except IncompatibleModelError as e:
            compatible, why = False, str(e)
        out.append(
            {
                "name": stem,
                "usable": True,
                "model_version": m.get("model_version"),
                "feature_version": m.get("feature_version"),
                "calibration_version": m.get("calibration_version"),
                "unit_of_inference": m.get("unit_of_inference"),
                "cv_pcc": m.get("cv_pcc"),
                "cv_rmse": m.get("cv_rmse"),
                "train_n": m.get("train_n"),
                "compatible": compatible,
                "incompatible_reason": why,
                "active": stem == active,
            }
        )
    return out


@router.post("/api/v1/admin/models/{name}/activate", tags=["admin"])
def activate_model(name: str, account: Account = ADMIN_ONLY) -> dict:
    """Grade new responses with a different artifact. FR-36.

    It refuses an artifact that does not load or is not compatible, it does not
    touch results already stored, and it is audited. The speech service builds
    the new pipeline on the next job, since every job names its model.
    """
    from aicefr.scoring import artifacts
    from aicefr.scoring.factory import build_scorer
    from aicefr.scoring.scorer import IncompatibleModelError

    if name not in artifacts.available():
        raise HTTPException(404, f"không có tệp mô hình tên {name!r}")
    try:
        scorer = build_scorer(name)
    except IncompatibleModelError as e:
        raise HTTPException(409, f"mô hình không dùng được cho hệ thống này: {e}") from e
    except Exception as e:  # noqa: BLE001 - a broken artifact must be reported, not raised raw
        raise HTTPException(422, f"không nạp được mô hình: {e}") from e
    # A fusion model whose text weights are not on this machine would score
    # every response with Ridge alone while the admin believes otherwise.
    missing = getattr(scorer, "missing_files", lambda: [])()
    if missing:
        raise HTTPException(409, f"thiếu tệp mô hình văn bản trên máy chủ: {missing}")

    repo = svc().repo
    before = active_model_name()
    repo.set_config(ACTIVE_MODEL_KEY, name, scorer.model_version, account.account_id)
    repo.write_audit(account.account_id, "model.activate", name, f"truoc={before} sau={name}")
    count("model_activations_total")
    return {
        "active_model": name,
        "previous_model": before,
        "model_version": scorer.model_version,
        "calibration_version": scorer.calibration_version,
        "note": "Bài nộp mới sẽ chấm bằng mô hình này; bài đã chấm giữ nguyên điểm.",
    }


# ================================================================= QC thresholds (FR-08)


@router.get("/api/v1/admin/config", tags=["admin"])
def read_config(account: Account = ADMIN_ONLY) -> dict:
    """Thresholds currently in force, and which of them may be changed. FR-08."""
    t, version = active_qc()
    row = svc().repo.get_config(QC_CONFIG_KEY)
    return {
        "qc_config_version": version,
        "editable_here": True,
        "editable_fields": {k: {"min": lo, "max": hi} for k, (lo, hi) in QC_EDITABLE.items()},
        "candidate_thresholds": True,
        "changed_by": name_of(row.updated_by) if row else None,
        "changed_at": row.updated_at if row else None,
        "duration_s": {
            "reject_below": t.min_duration_s,
            "review_below": t.review_duration_s,
            "reject_above": t.max_duration_s,
        },
        "clipping_ratio": {
            "review_at": t.review_clipping_ratio,
            "reject_above": t.max_clipping_ratio,
        },
        "silence_ratio": {
            "review_at": t.review_silence_ratio,
            "reject_above": t.max_silence_ratio,
        },
        "snr_db": {"reject_below": t.min_snr_db, "review_below": t.review_snr_db},
        "max_bytes": audio_qc.MAX_BYTES,
    }


@router.post("/api/v1/admin/config", tags=["admin"])
def update_config(changes: dict[str, float], account: Account = ADMIN_ONLY) -> dict:
    """Change QC thresholds while the system runs. FR-08.

    Every change bumps the version, which every later report carries; ranges and
    the ordering of the three levels are checked, since a REVIEW band beneath the
    REJECT band silently disables the middle outcome.
    """
    unknown = sorted(set(changes) - set(QC_EDITABLE))
    if unknown:
        raise HTTPException(422, f"không sửa được ở đây: {unknown}")
    # SCRUM-182: nothing to change is not a new version; it would only add an audit line.
    if not changes:
        raise HTTPException(422, "chưa có ngưỡng nào thay đổi")

    current, _ = active_qc()
    merged = {k: getattr(current, k) for k in QC_EDITABLE}
    for key, value in changes.items():
        lo, hi = QC_EDITABLE[key]
        if not lo <= float(value) <= hi:
            raise HTTPException(422, f"{key}={value} nằm ngoài khoảng cho phép [{lo}, {hi}]")
        merged[key] = float(value)

    if not merged["min_duration_s"] <= merged["review_duration_s"] <= merged["max_duration_s"]:
        raise HTTPException(
            422,
            "thứ tự ngưỡng thời lượng sai: cần min_duration_s <= review_duration_s"
            " <= max_duration_s",
        )
    if merged["review_clipping_ratio"] > merged["max_clipping_ratio"]:
        raise HTTPException(422, "review_clipping_ratio phải nhỏ hơn hoặc bằng max_clipping_ratio")
    if merged["review_silence_ratio"] > merged["max_silence_ratio"]:
        raise HTTPException(422, "review_silence_ratio phải nhỏ hơn hoặc bằng max_silence_ratio")
    if merged["min_snr_db"] > merged["review_snr_db"]:
        raise HTTPException(422, "min_snr_db phải nhỏ hơn hoặc bằng review_snr_db")

    version = f"qc-{datetime.now(UTC).strftime('%Y%m%d%H%M%S')}"
    repo = svc().repo
    repo.set_config(QC_CONFIG_KEY, json.dumps(merged, sort_keys=True), version, account.account_id)
    repo.write_audit(
        account.account_id,
        "qc.config",
        version,
        " ".join(f"{k}={changes[k]}" for k in sorted(changes)),
    )
    count("qc_config_changes_total")
    return {"qc_config_version": version, "thresholds": merged}


# ================================================================= erasure (FR-35)


def _person(email: str) -> dict:
    who = svc().peers.identity.by_email(email=email.strip())
    if who is None:
        raise HTTPException(404, "không có tài khoản nào dùng email này")
    return who


@router.get("/api/v1/admin/erase", tags=["admin"])
def preview_erasure(email: str, account: Account = ADMIN_ONLY) -> dict:
    """What an erasure would remove. Changes nothing. FR-35."""
    s = svc()
    who = _person(email)
    preview = s.repo.erasure_preview(who["account_id"])
    preview["email"] = who["email"]
    preview["lesson_attempts"] = s.peers.learning.count_attempts(account_id=who["account_id"])
    return preview


@router.post("/api/v1/admin/erase", tags=["admin"])
def erase_participant(body: EraseRequest, account: Account = ADMIN_ONLY) -> dict:
    """Delete one participant's recordings and reports. Irreversible. FR-35.

    The email has to be sent twice and the two have to match: this deletes
    audio from disk and cannot be undone.
    """
    if body.email.strip().lower() != body.confirm_email.strip().lower():
        raise HTTPException(422, "hai lần nhập email không khớp")
    who = _person(body.email)
    result = erase_everywhere(who, account.account_id)
    result["cutoff_note"] = (
        "Đã xóa bản ghi và báo cáo. Dữ liệu đã dùng để huấn luyện các mô hình phát hành "
        "trước thời điểm này KHÔNG bị gỡ khỏi mô hình đó; việc gỡ chỉ áp dụng cho các "
        "lần huấn luyện sau."
    )
    return result


def erase_everywhere(who: dict, actor_id: str) -> dict:
    """Erase one person's recordings, reports and lessons wherever they are (FR-35).

    Shared by the administrator's erasure and the learner's own account
    deletion (D101). Raises a 502 when the learning service cannot be reached,
    so nothing is reported erased that is not.
    """
    s = svc()
    aid = who["account_id"]
    result = s.repo.erase_account_data(aid, actor_id)
    # Lesson attempts (D025) live in the learning service; erase them there,
    # recordings included.
    try:
        result["lesson_attempts"] = s.peers.learning.erase_account(account_id=aid)
    except RemoteError as e:
        logger.error("erasure did not reach the learning service: %s", e)
        raise HTTPException(
            502,
            "đã xoá bài đánh giá nhưng chưa xoá được bài học: dịch vụ bài học không trả lời."
            " Chạy lại thao tác xoá khi dịch vụ đã chạy.",
        ) from e
    if s.classrooms is not None:
        s.classrooms.forget_account(aid)
    if s.replays is not None:
        s.replays.forget_account(aid)
    if s.push is not None:  # D088: the browsers that took their notifications
        s.push.store.forget_account(aid)
    return result


class DeleteMeRequest(BaseModel):
    # The sign-in email, typed again.
    confirm: str = Field(min_length=1, max_length=254)


@router.post("/api/v1/me/delete-account", tags=["student"])
def delete_my_account(
    body: DeleteMeRequest, response: Response, account: Account = Depends(require_login)
) -> dict:
    """Delete my account and everything of mine, for good (D101, FR-103).

    Students only: a teacher's lessons and reviews are other people's work too,
    so an administrator removes those accounts. The person types their email
    again. The data goes first, then the account, so a failure
    half way leaves an account that can try again. Payments and the run ledger
    stay, as accounts must; they keep only the random account id.
    """
    if account.role is not Role.STUDENT:
        raise HTTPException(403, "tài khoản giảng viên hoặc quản trị viên do quản trị viên xoá")
    s = svc()
    who = s.peers.identity.account(account_id=account.account_id)
    if who is None:
        raise HTTPException(404, "không còn tài khoản này")
    if body.confirm.strip().lower() != who["email"]:
        raise HTTPException(422, "gõ lại đúng email đăng nhập của bạn để xác nhận")
    result = erase_everywhere(who, account.account_id)
    s.peers.identity.delete_account(account_id=account.account_id)
    count("accounts_self_deleted_total")
    response.delete_cookie(COOKIE_NAME, path="/")
    return {"deleted": True, "responses": result.get("responses", 0),
            "lesson_attempts": result.get("lesson_attempts", 0)}  # fmt: skip


@router.post("/api/v1/admin/accounts/{account_id}/delete", tags=["admin"])
def delete_account_as_admin(
    account_id: str, body: DeleteMeRequest, account: Account = ADMIN_ONLY
) -> dict:
    """An administrator deletes an account of any role, for good.

    The same path as a learner's own deletion (D101): the person's recordings,
    reports and lesson attempts go first, then the account and its sessions.
    The administrator types the account's email again, or its id when it has
    no email (FR-104). Payments and the run
    ledger stay with the random account id. What a teacher made for others
    (lessons, review decisions) stays; the account leaves every class.

    Not one's own account: whoever asks is an administrator, so the last
    administrator can never be deleted.
    """
    if account_id == account.account_id:
        raise HTTPException(409, "không tự xoá tài khoản đang dùng")
    s = svc()
    who = s.peers.identity.account(account_id=account_id)
    if who is None:
        raise HTTPException(404, "không tìm thấy tài khoản")
    expected = (who["email"] or who["account_id"]).lower()
    if body.confirm.strip().lower() != expected:
        raise HTTPException(422, "gõ lại đúng email của tài khoản này để xác nhận")
    result = erase_everywhere(who, account.account_id)
    s.peers.identity.delete_account(account_id=account_id, actor_id=account.account_id)
    count("accounts_deleted_by_admin_total")
    return {"deleted": True, "account_id": account_id, "email": who["email"],
            "responses": result.get("responses", 0),
            "lesson_attempts": result.get("lesson_attempts", 0)}  # fmt: skip


# ================================================================= health


def speech_health() -> dict:
    """What the speech service reports about its recogniser; empty when it does not answer."""
    try:
        return svc().bus.call(HEALTH_QUEUE, {}, timeout=5.0)
    except BusTimeout:
        return {}
    except Exception:  # noqa: BLE001 - a broker that is down is an answer, not a 500
        logger.exception("speech health check failed")
        return {}


@router.get("/api/v1/health", tags=["admin"])
def health(account: Account = Depends(require_login)) -> dict:
    from aicefr.scoring.scorer import load_model

    # The model that will grade the response: the duration the submission page
    # accepts is that model's, not the default's.
    m = load_model(active_model_name())
    speech = speech_health()
    return {
        "status": "ok",
        "asr_engine": speech.get("asr_engine"),
        "asr_is_real": bool(speech.get("asr_is_real")),
        # "fallback" or a fixed temperature; None for the fake engine.
        "asr_decoding": speech.get("asr_decoding"),
        "config_version": CONFIG_VERSION,
        "model_version": m["model_version"],
        "unit_of_inference": m["unit_of_inference"],
        "cv_pcc": m["cv_pcc"],
        # How long a recording this model can actually score, so the interface
        # can warn before a 94-second upload rather than after.
        "scorable_duration_s": scorable_duration(m),
        # FR-39: the interface hides the record button when this is false.
        "recording_enabled": bool(speech.get("recording_enabled")),
    }
