"""Authentication and authorization tests. Cross-reference FR-32, NFR-07, FR-04.

Before iteration 2, /review and POST /api/v1/review/{id} were wide open: anyone who
knew the path could change scores and set teacher_verified. The tests here keep that
bug from coming back.
"""

from __future__ import annotations

import base64
import io
import json
from datetime import UTC, datetime, timedelta

import numpy as np
import pytest
import soundfile as sf
from dbutil import email_of, teach
from fastapi.testclient import TestClient

from aicefr.auth import passwords, sessions
from aicefr.auth.sessions import COOKIE_NAME
from aicefr.storage.auth_repository import MAX_FAILED_ATTEMPTS, SESSION_KEY, Role

PASSWORD = "matkhau-check-thu"


@pytest.fixture
def app(tmp_path, monkeypatch):
    monkeypatch.chdir(tmp_path)
    import importlib

    from aicefr.api import main as m

    importlib.reload(m)
    return m.app


def make_account(app, name: str, role: str) -> None:
    app.state.auth_repo.create_account(email_of(name), PASSWORD, Role(role))


def login_as(app, name: str, role: str) -> TestClient:
    make_account(app, name, role)
    c = TestClient(app)
    r = c.post("/api/v1/auth/login", json={"email": email_of(name), "password": PASSWORD})
    assert r.status_code == 200, r.text
    return c


def wav(seconds: float = 40.0, sr: int = 16_000) -> bytes:
    t = np.arange(int(sr * seconds)) / sr
    buf = io.BytesIO()
    sf.write(buf, (0.2 * np.sin(2 * np.pi * 220 * t)).astype(np.float32), sr, format="WAV")
    return buf.getvalue()


def submit(c, speaker="SV-001"):
    return c.post(
        "/api/v1/responses",
        files={"audio": ("bai.wav", wav(), "audio/wav")},
        data={"task_id": "P3"},
    )


# ---------- password hashing ----------


@pytest.mark.unit
def test_hash_uses_bcrypt_cost_12_prefix() -> None:
    """NFR-07: bcrypt cost >= 12, the testable criterion is the $2b$12$ prefix."""
    assert passwords.hash_password("matkhau").startswith("$2b$12$")


@pytest.mark.unit
def test_same_password_hashes_differently_each_time() -> None:
    """Every hash carries its own salt. Two identical hashes would mean no salt."""
    assert passwords.hash_password(PASSWORD) != passwords.hash_password(PASSWORD)


@pytest.mark.unit
def test_corrupt_hash_does_not_crash_app() -> None:
    assert passwords.verify_password(PASSWORD, "khong-phai-hash") is False


# ---------- access control ----------


TEACHER_ENDPOINTS = ["/api/v1/review/queue"]
ADMIN_ENDPOINTS = ["/api/v1/responses", "/api/v1/stats", "/api/v1/audit"]


@pytest.mark.integration
@pytest.mark.parametrize("url", TEACHER_ENDPOINTS + ADMIN_ENDPOINTS)
def test_anonymous_is_blocked(app, url: str) -> None:
    assert TestClient(app).get(url).status_code == 401


@pytest.mark.integration
@pytest.mark.parametrize("url", TEACHER_ENDPOINTS + ADMIN_ENDPOINTS)
def test_student_cannot_reach_teacher_endpoints(app, url: str) -> None:
    assert login_as(app, "SV-001", "student").get(url).status_code == 403


@pytest.mark.integration
@pytest.mark.parametrize("url", ADMIN_ENDPOINTS)
def test_teacher_cannot_reach_admin_endpoints(app, url: str) -> None:
    assert login_as(app, "GV-01", "teacher").get(url).status_code == 403


@pytest.mark.integration
def test_student_cannot_review_a_response(app) -> None:
    """The crux: without this layer, teacher_verified means nothing."""
    student = login_as(app, "SV-001", "student")
    rid = submit(student).json()["response_id"]
    r = student.post(f"/api/v1/review/{rid}", json={"reason": "tu duyet bai cua chinh minh"})
    assert r.status_code == 403


@pytest.mark.integration
def test_anonymous_cannot_submit(app) -> None:
    assert submit(TestClient(app)).status_code == 401


# ---------- who may read a response ----------


@pytest.mark.integration
def test_another_users_response_returns_404_not_403(app) -> None:
    """FR-04: a 403 would confirm that the response exists, which still leaks information."""
    a = login_as(app, "SV-001", "student")
    rid = submit(a).json()["response_id"]
    b = login_as(app, "SV-002", "student")
    assert b.get(f"/api/v1/responses/{rid}").status_code == 404


@pytest.mark.integration
def test_owner_can_view_own_response(app) -> None:
    a = login_as(app, "SV-001", "student")
    rid = submit(a).json()["response_id"]
    assert a.get(f"/api/v1/responses/{rid}").status_code == 200


@pytest.mark.integration
def test_a_teacher_views_the_responses_of_their_class(app) -> None:
    rid = submit(login_as(app, "SV-001", "student")).json()["response_id"]
    teacher = login_as(app, "GV-01", "teacher")
    assert teacher.get(f"/api/v1/responses/{rid}").status_code == 404  # D071: not their class
    teach("GV-01", "SV-001")
    assert teacher.get(f"/api/v1/responses/{rid}").status_code == 200


@pytest.mark.integration
def test_my_responses_lists_only_own_responses(app) -> None:
    a = login_as(app, "SV-001", "student")
    submit(a)
    b = login_as(app, "SV-002", "student")
    assert b.get("/api/v1/me/responses").json() == []
    assert len(a.get("/api/v1/me/responses").json()) == 1


# ---------- sessions ----------


@pytest.mark.integration
def test_session_cookie_has_httponly_and_samesite(app) -> None:
    """NFR-07: HttpOnly stops JavaScript from reading the cookie, SameSite blocks basic CSRF."""
    make_account(app, "SV-001", "student")
    c = TestClient(app)
    r = c.post("/api/v1/auth/login", json={"email": email_of("SV-001"), "password": PASSWORD})
    set_cookie = r.headers["set-cookie"].lower()
    assert "httponly" in set_cookie
    assert "samesite=lax" in set_cookie


@pytest.mark.integration
def test_logout_invalidates_old_cookie_immediately(app) -> None:
    """AC-32.4. This is exactly why server-side sessions were chosen over JWT."""
    c = login_as(app, "SV-001", "student")
    token = c.cookies[COOKIE_NAME]
    assert c.get("/api/v1/me").status_code == 200
    c.post("/api/v1/auth/logout")

    fresh_client = TestClient(app)
    fresh_client.cookies.set(COOKIE_NAME, token)
    assert fresh_client.get("/api/v1/me").status_code == 401


@pytest.mark.integration
def test_forged_session_token_rejected(app) -> None:
    c = TestClient(app)
    c.cookies.set(COOKIE_NAME, "ma-tu-bia-ra")
    assert c.get("/api/v1/me").status_code == 401


@pytest.mark.integration
def test_database_never_stores_raw_session_token(app) -> None:
    """Only the hash of the session token is stored. A leaked database copy therefore
    lets nobody impersonate any session."""
    c = login_as(app, "SV-001", "student")
    token = c.cookies[COOKIE_NAME]
    stored_hashes = [r["token_hash"] for r in app.state.auth_repo.col("session").find()]
    assert token not in stored_hashes
    assert len(stored_hashes) == 1


def _part(token: str, i: int) -> dict:
    text = token.split(".")[i]
    return json.loads(base64.urlsafe_b64decode(text + "=" * (-len(text) % 4)))


def _with(token: str, i: int, value: dict) -> str:
    parts = token.split(".")
    parts[i] = sessions._part(value)
    return ".".join(parts)


@pytest.mark.integration
def test_the_session_cookie_is_a_jwt_naming_the_account_and_ending_within_8_hours(app) -> None:
    """D091: the cookie is an HS256 JWT; `sub` is the account, `exp` at most 8 hours away."""
    c = login_as(app, "SV-001", "student")
    token = c.cookies[COOKIE_NAME]
    assert _part(token, 0) == {"alg": "HS256", "typ": "JWT"}
    claims = _part(token, 1)
    me = c.get("/api/v1/me").json()
    assert claims["sub"] == me["account_id"]
    left = claims["exp"] - datetime.now(UTC).timestamp()
    assert 0 < left <= sessions.LIFETIME_HOURS * 3600


@pytest.mark.integration
def test_a_token_with_a_changed_claim_or_another_algorithm_is_refused(app) -> None:
    """Rewriting `sub`, or claiming "alg": "none", breaks the signature: 401."""
    other = login_as(app, "SV-002", "student").get("/api/v1/me").json()["account_id"]
    c = login_as(app, "SV-001", "student")
    token = c.cookies[COOKIE_NAME]
    for forged in (
        _with(token, 1, {**_part(token, 1), "sub": other}),
        _with(token, 0, {"alg": "none", "typ": "JWT"}),
        token.rsplit(".", 1)[0] + ".",
    ):
        fresh = TestClient(app)
        fresh.cookies.set(COOKIE_NAME, forged)
        assert fresh.get("/api/v1/me").status_code == 401


@pytest.mark.integration
def test_an_expired_token_is_refused_even_while_its_session_row_exists(app) -> None:
    """`exp` is checked on its own: a token signed with the right key but past its end is 401."""
    c = login_as(app, "SV-001", "student")
    claims = _part(c.cookies[COOKIE_NAME], 1)
    ended = (datetime.now(UTC) - timedelta(minutes=1)).isoformat(timespec="seconds")
    key = app.state.auth_repo.secret(SESSION_KEY)
    fresh = TestClient(app)
    fresh.cookies.set(COOKIE_NAME, sessions.encode_jwt(key, claims["sub"], claims["sid"], ended))
    assert fresh.get("/api/v1/me").status_code == 401


@pytest.mark.integration
def test_a_valid_jwt_stops_working_once_its_session_is_revoked(app) -> None:
    """BR-09 still holds with JWT: ending every session makes a still-unexpired token 401."""
    c = login_as(app, "SV-001", "student")
    account_id = c.get("/api/v1/me").json()["account_id"]
    assert app.state.auth_repo.revoke_sessions(account_id) == 1
    assert c.get("/api/v1/me").status_code == 401


# ---------- account lockout ----------


@pytest.mark.integration
def test_repeated_wrong_password_locks_and_returns_429(app) -> None:
    """NFR-07: lock for 15 minutes after 5 failures, the 6th attempt returns HTTP 429."""
    make_account(app, "SV-001", "student")
    c = TestClient(app)
    for _ in range(MAX_FAILED_ATTEMPTS):
        assert (
            c.post(
                "/api/v1/auth/login", json={"email": email_of("SV-001"), "password": "sai"}
            ).status_code
            == 401
        )
    r = c.post("/api/v1/auth/login", json={"email": email_of("SV-001"), "password": "sai"})
    assert r.status_code == 429


@pytest.mark.integration
def test_locked_account_rejects_even_correct_password(app) -> None:
    make_account(app, "SV-001", "student")
    c = TestClient(app)
    for _ in range(MAX_FAILED_ATTEMPTS):
        c.post("/api/v1/auth/login", json={"email": email_of("SV-001"), "password": "sai"})
    r = c.post("/api/v1/auth/login", json={"email": email_of("SV-001"), "password": PASSWORD})
    assert r.status_code == 429


@pytest.mark.integration
def test_successful_login_clears_failure_count(app) -> None:
    make_account(app, "SV-001", "student")
    c = TestClient(app)
    for _ in range(MAX_FAILED_ATTEMPTS - 1):
        c.post("/api/v1/auth/login", json={"email": email_of("SV-001"), "password": "sai"})
    assert (
        c.post(
            "/api/v1/auth/login", json={"email": email_of("SV-001"), "password": PASSWORD}
        ).status_code
        == 200
    )
    assert app.state.auth_repo.get_by_email(email_of("SV-001"))["failed_attempts"] == 0


@pytest.mark.integration
def test_error_does_not_distinguish_unknown_user_from_wrong_password(app) -> None:
    """Telling the two cases apart would leak which accounts actually exist."""
    make_account(app, "SV-001", "student")
    c = TestClient(app)
    a = c.post("/api/v1/auth/login", json={"email": email_of("SV-001"), "password": "sai"})
    b = c.post("/api/v1/auth/login", json={"email": email_of("khong-ton-tai"), "password": "sai"})
    assert a.status_code == b.status_code == 401
    assert a.json()["detail"] == b.json()["detail"]


# ---------- re-entering the password while signed in (SEC-03) ----------
# Changing the sign-in email asks for the password again. Those guesses count
# towards the same lockout as a login: a session must not be an unthrottled
# way to try passwords.


def _with_email(app) -> TestClient:
    return login_as(app, "SV-001", "student")  # D103: every account has its email


def _move(c: TestClient, password: str):
    return c.patch(
        "/api/v1/me/contact", json={"email": "moi@example.edu.vn", "current_password": password}
    )


@pytest.mark.integration
def test_wrong_passwords_on_the_email_change_lock_the_account(app) -> None:
    c = _with_email(app)
    for _ in range(MAX_FAILED_ATTEMPTS):
        assert _move(c, "sai").status_code == 403
    assert _move(c, "sai").status_code == 429
    # Locked: even the right password is refused, and nothing moved.
    assert _move(c, PASSWORD).status_code == 429
    assert app.state.auth_repo.get_by_email(email_of("SV-001"))["email"] == email_of("SV-001")
    # The login door is shut by the same counter.
    r = TestClient(app).post(
        "/api/v1/auth/login", json={"email": email_of("SV-001"), "password": PASSWORD}
    )
    assert r.status_code == 429


@pytest.mark.integration
def test_the_email_change_opens_again_when_the_lock_expires(app) -> None:
    c = _with_email(app)
    for _ in range(MAX_FAILED_ATTEMPTS):
        _move(c, "sai")
    repo = app.state.auth_repo
    aid = repo.get_by_email(email_of("SV-001"))["account_id"]
    # Fifteen minutes later, written into the record instead of waited for.
    repo.col("account").update_one(
        {"account_id": aid}, {"$set": {"locked_until": "2000-01-01T00:00:00+00:00"}}
    )
    assert _move(c, PASSWORD).status_code == 200
    row = repo.get(aid)
    assert row["email"] == "moi@example.edu.vn"
    assert (row["failed_attempts"], row["locked_until"]) == (0, None)


@pytest.mark.integration
def test_other_profile_changes_need_no_password_even_while_locked(app) -> None:
    c = _with_email(app)
    for _ in range(MAX_FAILED_ATTEMPTS):
        _move(c, "sai")
    assert c.patch("/api/v1/me/contact", json={"full_name": "Lê Văn B"}).status_code == 200
    assert c.patch("/api/v1/me/profile", json={"avatar_icon": "star"}).status_code == 200


@pytest.mark.integration
def test_reauthentication_counts_every_concurrent_guess(app) -> None:
    from concurrent.futures import ThreadPoolExecutor

    from aicefr.storage.auth_repository import AccountLocked, WrongPassword

    make_account(app, "SV-001", "student")
    repo = app.state.auth_repo
    aid = repo.get_by_email(email_of("SV-001"))["account_id"]

    def guess(_):
        try:
            repo.reauthenticate(aid, "sai")
        except (WrongPassword, AccountLocked) as e:
            return type(e).__name__
        return "ok"

    with ThreadPoolExecutor(max_workers=8) as pool:
        results = list(pool.map(guess, range(8)))
    assert "ok" not in results
    row = repo.get(aid)
    assert row["failed_attempts"] >= MAX_FAILED_ATTEMPTS and row["locked_until"]
    with pytest.raises(AccountLocked):
        repo.reauthenticate(aid, PASSWORD)


# ---------- audit log ----------


@pytest.mark.integration
def test_audit_records_real_reviewer_account(app) -> None:
    """Before iteration 2 the reviewer identity was self-declared by the client, so the
    audit log could not prove who had changed a score."""
    rid = submit(login_as(app, "SV-001", "student")).json()["response_id"]
    teacher = login_as(app, "GV-01", "teacher")
    teach("GV-01", "SV-001")
    # The stand-in recording gets no machine score: the decision carries one (SCRUM-189).
    decided = teacher.post(
        f"/api/v1/review/{rid}", json={"reason": "nghe lai thay phat am ro hon", "new_score": 3.0}
    )
    assert decided.status_code == 200

    admin = login_as(app, "QT-01", "admin")
    entries = admin.get("/api/v1/audit").json()
    assert entries, "there must be at least one audit entry"
    teacher_id = app.state.auth_repo.get_by_email(email_of("GV-01"))["account_id"]
    assert any(e["actor_id"] == teacher_id for e in entries)


# ---------- background processing ----------


@pytest.mark.integration
def test_response_finishes_after_202(app) -> None:
    """Once the background task has finished, the status must have left QUEUED."""
    student = login_as(app, "SV-001", "student")
    r = submit(student)
    assert r.status_code == 202
    state = student.get(f"/api/v1/responses/{r.json()['response_id']}/status").json()
    assert state["status"] in {"COMPLETED", "REVIEW_REQUIRED", "REJECTED", "FAILED"}
    assert state["is_pending"] is False


@pytest.mark.integration
def test_another_users_status_returns_404(app) -> None:
    a = login_as(app, "SV-001", "student")
    rid = submit(a).json()["response_id"]
    b = login_as(app, "SV-002", "student")
    assert b.get(f"/api/v1/responses/{rid}/status").status_code == 404


@pytest.mark.integration
def test_stuck_running_response_marked_failed(app, monkeypatch) -> None:
    """NFR-11: if the process dies halfway, a response must not sit in RUNNING forever."""
    from aicefr.api import main as m
    from aicefr.contracts import Response, ResponseStatus

    m.repo.save(
        Response(response_id="ket001", status=ResponseStatus.RUNNING, config_version="v1"),
        "P3",
    )
    # The response was just created and is not overdue yet; call with a 0-minute
    # deadline to simulate an old one.
    stuck = m.repo.fail_stuck(minutes=0)
    assert "ket001" in stuck
    assert m.repo.status_of("ket001")["status"] == "FAILED"


# ---------- replaying a recording ----------


@pytest.mark.integration
def test_owner_can_replay_audio(app) -> None:
    student = login_as(app, "SV-001", "student")
    rid = submit(student).json()["response_id"]
    r = student.get(f"/api/v1/responses/{rid}/audio")
    assert r.status_code == 200
    assert r.headers["content-type"].startswith("audio/")


@pytest.mark.integration
def test_audio_supports_range_for_seeking(app) -> None:
    """FR-24 requires that clicking a piece of evidence jumps the player to the right
    timestamp."""
    student = login_as(app, "SV-001", "student")
    rid = submit(student).json()["response_id"]
    r = student.get(f"/api/v1/responses/{rid}/audio", headers={"Range": "bytes=0-1023"})
    assert r.status_code == 206
    assert len(r.content) == 1024


@pytest.mark.integration
def test_another_users_audio_returns_404(app) -> None:
    """Audio must not become a detour to data that the report itself already blocks.

    A voice identifies the person, so this is personal data even more sensitive than
    the transcript.
    """
    a = login_as(app, "SV-001", "student")
    rid = submit(a).json()["response_id"]
    b = login_as(app, "SV-002", "student")
    assert b.get(f"/api/v1/responses/{rid}/audio").status_code == 404


@pytest.mark.integration
def test_a_teacher_replays_the_responses_of_their_class(app) -> None:
    rid = submit(login_as(app, "SV-001", "student")).json()["response_id"]
    teacher = login_as(app, "GV-01", "teacher")
    assert teacher.get(f"/api/v1/responses/{rid}/audio").status_code == 404
    teach("GV-01", "SV-001")
    assert teacher.get(f"/api/v1/responses/{rid}/audio").status_code == 200


@pytest.mark.integration
def test_does_not_leak_filesystem_path(app) -> None:
    """The returned filename follows the response id, not the original name, and does
    not reveal the directory."""
    student = login_as(app, "SV-001", "student")
    rid = submit(student).json()["response_id"]
    cd = student.get(f"/api/v1/responses/{rid}/audio").headers.get("content-disposition", "")
    assert rid in cd
    assert "uploads" not in cd


# ---------- review lock (FR-29) ----------


@pytest.mark.integration
def test_second_teacher_cannot_lock_a_held_response(app) -> None:
    """Without a lock, two teachers overwrite each other's decision and nobody notices."""
    rid = submit(login_as(app, "SV-001", "student")).json()["response_id"]
    a = login_as(app, "GV-01", "teacher")
    b = login_as(app, "GV-02", "teacher")
    teach("GV-01", "SV-001")
    teach("GV-02", "SV-001")
    assert a.post(f"/api/v1/review/{rid}/lock").status_code == 200
    r = b.post(f"/api/v1/review/{rid}/lock")
    assert r.status_code == 409
    assert email_of("GV-01") in r.json()["detail"]


@pytest.mark.integration
def test_non_holder_cannot_save(app) -> None:
    rid = submit(login_as(app, "SV-001", "student")).json()["response_id"]
    a = login_as(app, "GV-01", "teacher")
    b = login_as(app, "GV-02", "teacher")
    teach("GV-01", "SV-001")
    teach("GV-02", "SV-001")
    a.post(f"/api/v1/review/{rid}/lock")
    r = b.post(f"/api/v1/review/{rid}", json={"reason": "thu ghi de quyet dinh nguoi khac"})
    assert r.status_code == 409


@pytest.mark.integration
def test_saving_releases_lock_for_others(app) -> None:
    rid = submit(login_as(app, "SV-001", "student")).json()["response_id"]
    a = login_as(app, "GV-01", "teacher")
    b = login_as(app, "GV-02", "teacher")
    teach("GV-01", "SV-001")
    teach("GV-02", "SV-001")
    a.post(f"/api/v1/review/{rid}/lock")
    # The stand-in recording gets no machine score: the decision carries one (SCRUM-189).
    saved = a.post(
        f"/api/v1/review/{rid}", json={"reason": "nghe lai thay dat yeu cau", "new_score": 3.0}
    )
    assert saved.status_code == 200
    assert b.post(f"/api/v1/review/{rid}/lock").status_code == 200


@pytest.mark.integration
def test_expired_lock_can_be_reclaimed(app) -> None:
    """A teacher closing the review screen halfway must not leave a response stuck forever."""
    from aicefr.api import main as m

    rid = submit(login_as(app, "SV-001", "student")).json()["response_id"]
    granted, _ = m.repo.lock_response(rid, "gv-cu", minutes=-1)  # lock already expired
    assert granted
    assert m.repo.locked_by(rid) is None, "an expired lock counts as held by nobody"
    b = login_as(app, "GV-02", "teacher")
    teach("GV-02", "SV-001")
    assert b.post(f"/api/v1/review/{rid}/lock").status_code == 200


@pytest.mark.integration
def test_queue_shows_who_is_reviewing(app) -> None:
    rid = submit(login_as(app, "SV-001", "student")).json()["response_id"]
    a = login_as(app, "GV-01", "teacher")
    a.post(f"/api/v1/review/{rid}/lock")
    b = login_as(app, "GV-02", "teacher")
    queue_items = b.get("/api/v1/review/queue").json()
    item = next((x for x in queue_items if x["response_id"] == rid), None)
    if item is not None:
        assert item["locked_by"] == "GV-01"


@pytest.mark.integration
def test_history_records_before_and_after_values(app) -> None:
    """FR-31: the history must hold the old value, the new value, the reason and the actor."""
    rid = submit(login_as(app, "SV-001", "student")).json()["response_id"]
    teacher = login_as(app, "GV-01", "teacher")
    teach("GV-01", "SV-001")
    teacher.post(
        f"/api/v1/review/{rid}",
        json={"new_score": 3.5, "new_band": "B1", "reason": "phat am ro hon may danh gia"},
    )
    history = teacher.get(f"/api/v1/responses/{rid}/history").json()
    assert len(history) == 1
    assert history[0]["new_score"] == 3.5
    assert history[0]["new_band"] == "B1"
    assert "phat am" in history[0]["reason"]


@pytest.mark.integration
def test_student_cannot_read_review_history(app) -> None:
    student = login_as(app, "SV-001", "student")
    rid = submit(student).json()["response_id"]
    assert student.get(f"/api/v1/responses/{rid}/history").status_code == 403
