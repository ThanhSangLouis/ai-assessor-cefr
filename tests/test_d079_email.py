"""Email (D079): a code for a forgotten password, verifying the address, study reminders.

* signing up sends a code; the code verifies the address, once;
* a forgotten password: the same answer for any address, a code that lasts ten
  minutes and is spent once, a new password and every other session ended;
* with email off, the page says to ask an administrator for a temporary password;
* the daily reminder: only to a verified address with reminders on, only when
  the learner has not spoken today and has a reason, once a day, and the link
  in it turns reminders off without signing in.
"""

from __future__ import annotations

import re
from datetime import UTC, datetime
from pathlib import Path

import pytest
from fastapi.testclient import TestClient
from react_bundle import bundle_text, page_json
from test_billing import boot

from aicefr.notify import reminders
from aicefr.notify.email import outbox
from aicefr.notify.messages import code_email, reminder_email, unsubscribe_token
from aicefr.services.core.identity import email_api

FORGOT = (
    Path(__file__).resolve().parents[1] / "frontend" / "src" / "public" / "Forgot.tsx"
).read_text(encoding="utf-8")

# Test passwords, written as words so a secret scanner does not take them for keys.
PASSWORD = "-".join(["mot", "cau", "dai", "de", "nho", "123"])
NEW_PASSWORD = "-".join(["mot", "cau", "khac", "hoan", "toan", "456"])
EMAIL = "hoc.vien@example.edu.vn"


def _code() -> str:
    return re.search(r"\b(\d{6})\b", outbox().sent[-1].text).group(1)


@pytest.fixture
def m(tmp_path, monkeypatch):
    outbox().sent.clear()
    return boot(tmp_path, monkeypatch, AICEFR_EMAIL_PROVIDER="outbox")


def _signup(m) -> TestClient:
    c = TestClient(m.app)
    r = c.post(
        "/api/v1/auth/signup", json={"email": EMAIL, "full_name": "Nguyễn An", "password": PASSWORD}
    )
    assert r.status_code == 200, r.text
    assert r.json()["email_verification"] == "sent"
    return c


@pytest.mark.unit
def test_the_messages_say_what_they_are_for():
    code = code_email(EMAIL, "reset", "123456", 10)
    assert "123456" in code.subject and "10 phút" in code.text and "bỏ qua" in code.text
    stop = "https://x.vn/api/v1/email/unsubscribe?t=abc"
    note = reminder_email(EMAIL, "An", ["Chuỗi 3 ngày."], "https://x.vn", stop)
    assert note.headers["List-Unsubscribe"] == f"<{stop}>" and stop in note.text


@pytest.mark.unit
def test_every_email_is_the_same_branded_card():
    """Owner, 07/11/2026: the emails looked bare. Codes, reminders and receipts
    share one card: tables and inline styles only (mail clients drop <style> and
    classes), the logo linked from the site, a preheader for the inbox line."""
    site, stop = "https://speakup.fit", "https://speakup.fit/api/v1/email/unsubscribe?t=abc"
    verify = code_email(EMAIL, "verify", "482913", 10, site, "<i>An</i>")
    reset = code_email(EMAIL, "reset", "705126", 10)
    note = reminder_email(EMAIL, "An", ["Chuỗi 3 ngày."], site, stop)

    for email in (verify, reset, note):
        assert "<style" not in email.html and "class=" not in email.html
        assert "<table" in email.html and "Speak" in email.html
    assert "Mã của bạn: 482913" in verify.html  # readable from the inbox list
    assert f'src="{site}/static/favicon.png"' in verify.html
    # The name stands beside the logo: a client that blocks pictures must not
    # print it twice. A mail client cannot fetch a picture from the sender's own
    # machine, so a local site gets a drawn tile and no broken picture.
    assert 'alt=""' in verify.html and 'alt="SpeakUp"' not in verify.html
    for local in ("http://localhost:8031", "http://127.0.0.1:8000", "http://[::1]:8000"):
        assert "<img" not in code_email(EMAIL, "verify", "482913", 10, local).html
    assert "&lt;i&gt;An&lt;/i&gt;" in verify.html and "<i>An</i>" not in verify.html
    assert "Đặt lại mật khẩu" in reset.html and "<img" not in reset.html  # no site, no logo
    assert f'href="{site}/practice"' in note.html and f'href="{stop}"' in note.html
    # The plain-text parts and subjects are those of before.
    assert verify.subject == "Mã xác minh email: 482913" and "10 phút" in verify.text


@pytest.mark.integration
def test_signing_up_sends_a_code_that_verifies_the_address_once(m):
    c = _signup(m)
    assert c.get("/api/v1/me/email").json() == {
        "email": EMAIL,
        "verified": False,
        "reminders": True,
        "reminder_hour": 19,
        "reminder_hours": [7, 12, 17, 19, 21],
        "sending": True,
    }
    code = _code()
    assert c.post("/api/v1/me/email/verify", json={"code": "000000"}).status_code == 422
    assert c.post("/api/v1/me/email/verify", json={"code": code}).json() == {"verified": True}
    assert c.post("/api/v1/me/email/verify", json={"code": code}).status_code == 422  # spent
    assert c.get("/api/v1/me/email").json()["verified"] is True


@pytest.mark.integration
def test_a_forgotten_password_is_replaced_with_a_code_from_the_email(m):
    old = _signup(m)
    outbox().sent.clear()
    anon = TestClient(m.app)
    unknown = anon.post("/api/v1/auth/forgot/email", json={"email": "nobody@example.edu.vn"})
    known = anon.post("/api/v1/auth/forgot/email", json={"email": EMAIL})
    assert unknown.json() == known.json()  # nobody learns who has an account
    assert [e.to for e in outbox().sent] == [EMAIL]
    code = _code()
    # A second request within the minute sends nothing new.
    anon.post("/api/v1/auth/forgot/email", json={"email": EMAIL})
    assert len(outbox().sent) == 1

    body = {"email": EMAIL, "code": "999999", "new_password": NEW_PASSWORD}
    assert anon.post("/api/v1/auth/forgot/email/reset", json=body).status_code == 401
    done = anon.post("/api/v1/auth/forgot/email/reset", json={**body, "code": code})
    assert done.status_code == 200, done.text
    assert anon.get("/api/v1/me").status_code == 200  # signed in
    assert old.get("/api/v1/me").status_code == 401  # every other session ended
    again = anon.post("/api/v1/auth/forgot/email/reset", json={**body, "code": code})
    assert again.status_code == 401  # spent
    fresh = TestClient(m.app)
    login = fresh.post("/api/v1/auth/login", json={"email": EMAIL, "password": NEW_PASSWORD})
    assert login.status_code == 200
    assert fresh.get("/api/v1/me/email").json()["verified"] is True


@pytest.mark.integration
def test_with_email_off_the_page_names_whom_to_ask(tmp_path, monkeypatch):
    m = boot(tmp_path, monkeypatch)
    anon = TestClient(m.app)
    refused = anon.post("/api/v1/auth/forgot/email", json={"email": EMAIL})
    assert refused.status_code == 503 and "mật khẩu tạm" in refused.json()["detail"]
    page = anon.get("/forgot-password").text
    # D136: the screen draws the form only when the server says email is on.
    assert page_json(page, "auth-props")["emailOn"] is False
    assert "mật khẩu tạm" in bundle_text() and "khôi phục" not in FORGOT


@pytest.mark.integration
def test_the_forgot_page_offers_the_email_code_first(m):
    page = TestClient(m.app).get("/forgot-password").text
    assert page_json(page, "auth-props")["emailOn"] is True
    assert 'id="fe"' in FORGOT and "khôi phục" not in FORGOT


class Learning:
    def __init__(self, practiced: bool = False, streak: int = 3, reviews: int = 0) -> None:
        self.practiced, self.streak, self.reviews = practiced, streak, reviews

    def daily(self, account_id: str, goal_seconds: int) -> dict:
        return {"practiced_today": self.practiced, "streak": self.streak}

    def reviews_due(self, account_id: str) -> int:
        return self.reviews


EVENING = datetime(2026, 11, 2, 13, 0, tzinfo=UTC)  # 20:00 in Vietnam
MORNING = datetime(2026, 11, 2, 2, 0, tzinfo=UTC)  # 09:00


@pytest.mark.integration
def test_the_daily_reminder_goes_once_to_who_needs_it_and_stops_on_request(m):
    c = _signup(m)
    auth = m.app.state.auth_repo
    secret = b"k" * 32
    send = lambda learning, now=EVENING: reminders.send_due(  # noqa: E731
        now, 19, auth, learning, outbox(), "https://x.vn", secret
    )
    code = _code()  # sent with the account
    outbox().sent.clear()
    assert send(Learning()) == 0  # the address is not verified yet
    assert c.post("/api/v1/me/email/verify/send").json() == {"status": "wait"}  # within a minute
    c.post("/api/v1/me/email/verify", json={"code": code})
    outbox().sent.clear()

    assert send(Learning(), now=MORNING) == 0  # before the hour
    assert send(Learning(practiced=True)) == 0  # spoke today
    assert send(Learning(streak=0, reviews=0)) == 0  # no reason
    assert send(Learning()) == 1 and "Chuỗi 3 ngày" in outbox().sent[-1].text
    assert send(Learning()) == 0  # once a day

    account_id = c.get("/api/v1/me").json()["account_id"]
    link = f"/api/v1/email/unsubscribe?t={unsubscribe_token(email_api.svc().secret, account_id)}"
    assert "Đã tắt nhắc học" in TestClient(m.app).get(link).text
    assert c.get("/api/v1/me/email").json()["reminders"] is False
    forged = TestClient(m.app).get("/api/v1/email/unsubscribe?t=" + account_id + ".beef")
    assert "không hợp lệ" in forged.text


@pytest.mark.integration
def test_a_learner_chooses_the_hour_of_the_reminder(m):
    """SCRUM-172: the hour is the learner's own; the deployment's hour is only the default."""
    c = _signup(m)
    auth = m.app.state.auth_repo
    account_id = c.get("/api/v1/me").json()["account_id"]
    c.post("/api/v1/me/email/verify", json={"code": _code()})
    outbox().sent.clear()
    send = lambda now: reminders.send_due(  # noqa: E731
        now, 19, auth, Learning(), outbox(), "https://x.vn", b"k" * 32
    )

    # Off and on again keeps working as before, and says the hour in force.
    off = c.put("/api/v1/me/email/reminders", json={"on": False})
    assert off.json() == {"reminders": False, "reminder_hour": 19}
    assert send(EVENING) == 0
    # A morning hour: stored on the account document, read back by the API.
    r = c.put("/api/v1/me/email/reminders", json={"on": True, "hour": 7})
    assert r.status_code == 200 and r.json() == {"reminders": True, "reminder_hour": 7}
    assert auth.get(account_id)["reminder_hour"] == 7
    assert c.get("/api/v1/me/email").json()["reminder_hour"] == 7
    assert [row["reminder_hour"] for row in auth.reminder_candidates("2026-11-02")] == [7]
    assert send(datetime(2026, 11, 1, 23, 30, tzinfo=UTC)) == 0  # 06:30, too early
    assert send(MORNING) == 1  # 09:00: past seven, long before the deployment's 19:00
    assert send(EVENING) == 0  # once a day

    # A later hour than the deployment's waits for its own hour.
    c.put("/api/v1/me/email/reminders", json={"on": True, "hour": 21})
    auth.col("account").update_one({"account_id": account_id}, {"$set": {"reminder_sent_on": None}})
    assert send(EVENING) == 0  # 20:00
    assert send(datetime(2026, 11, 2, 14, 5, tzinfo=UTC)) == 1  # 21:05

    # Only the offered hours; a refused hour changes nothing.
    for bad in (3, 24, -1):
        assert (
            c.put("/api/v1/me/email/reminders", json={"on": True, "hour": bad}).status_code == 422
        )
    assert auth.get(account_id)["reminder_hour"] == 21
    # Turning it off leaves the hour where it was.
    c.put("/api/v1/me/email/reminders", json={"on": False})
    assert auth.get(account_id)["reminder_hour"] == 21


# ================================================================= a code belongs to one address

OTHER_EMAIL = "dia.chi.moi@example.edu.vn"


def _move(c: TestClient, email: str = OTHER_EMAIL) -> None:
    r = c.patch("/api/v1/me/contact", json={"email": email, "current_password": PASSWORD})
    assert r.status_code == 200, r.text


@pytest.mark.integration
def test_a_code_sent_to_the_old_address_cannot_verify_the_new_one(m):
    """SEC-01: the code went to the first mailbox; it proves nothing about the second."""
    c = _signup(m)
    old_code = _code()
    _move(c)
    refused = c.post("/api/v1/me/email/verify", json={"code": old_code})
    assert refused.status_code == 422
    assert c.get("/api/v1/me/email").json()["verified"] is False
    # Changing the address dropped the old code, so a new one goes out at once,
    # to the new address, and that one verifies it.
    assert c.post("/api/v1/me/email/verify/send").json() == {"status": "sent"}
    assert outbox().sent[-1].to == OTHER_EMAIL
    assert c.post("/api/v1/me/email/verify", json={"code": _code()}).json() == {"verified": True}
    assert c.get("/api/v1/me/email").json() == {
        "email": OTHER_EMAIL,
        "verified": True,
        "reminders": True,
        "reminder_hour": 19,
        "reminder_hours": [7, 12, 17, 19, 21],
        "sending": True,
    }


@pytest.mark.integration
def test_a_reset_code_sent_to_the_old_address_dies_with_the_change(m):
    c = _signup(m)
    anon = TestClient(m.app)
    anon.post("/api/v1/auth/forgot/email", json={"email": EMAIL})
    reset_code = _code()
    _move(c)
    body = {"email": OTHER_EMAIL, "code": reset_code, "new_password": NEW_PASSWORD}
    assert anon.post("/api/v1/auth/forgot/email/reset", json=body).status_code == 401
    assert c.get("/api/v1/me/email").json()["verified"] is False
    login = TestClient(m.app).post(
        "/api/v1/auth/login", json={"email": OTHER_EMAIL, "password": PASSWORD}
    )
    assert login.status_code == 200  # the password was not replaced


@pytest.mark.integration
def test_a_code_bound_to_another_address_or_late_is_refused(m):
    """Bound even if the codes were not dropped: the check is at spending time, too."""
    c = _signup(m)
    auth = m.app.state.auth_repo
    aid = c.get("/api/v1/me").json()["account_id"]
    accounts = auth.col("account")
    accounts.update_one({"account_id": aid}, {"$unset": {"email_codes": ""}})
    code = auth.issue_email_code(aid, "verify")
    # The address changes behind the code's back, as a racing request would.
    accounts.update_one({"account_id": aid}, {"$set": {"email": OTHER_EMAIL}})
    assert auth.verify_email(aid, code) is False
    accounts.update_one({"account_id": aid}, {"$set": {"email": EMAIL}})
    late = "2000-01-01T00:00:00+00:00"
    accounts.update_one({"account_id": aid}, {"$set": {"email_codes.verify.expires_at": late}})
    assert auth.verify_email(aid, code) is False  # late
    assert auth.get(aid)["email_verified"] == 0
    accounts.update_one({"account_id": aid}, {"$unset": {"email_codes": ""}})
    fresh = auth.issue_email_code(aid, "verify")
    assert auth.verify_email(aid, fresh) is True
    assert auth.verify_email(aid, fresh) is False  # spent


@pytest.mark.integration
def test_a_code_is_never_sent_to_an_address_the_account_has_left(m):
    """Codex review: the row `send_code` holds may be older than the account.

    The address changes between reading the row and issuing the code, as a
    racing change of contact would: no code may go to the old mailbox, since
    whoever reads it there could spend it on the new address.
    """
    c = _signup(m)
    auth = m.app.state.auth_repo
    aid = c.get("/api/v1/me").json()["account_id"]
    accounts = auth.col("account")
    accounts.update_one({"account_id": aid}, {"$unset": {"email_codes": ""}})
    stale = auth.get(aid)
    assert stale["email"] == EMAIL
    accounts.update_one({"account_id": aid}, {"$set": {"email": OTHER_EMAIL}})
    before = len(outbox().sent)
    email_api.send_code(stale, "verify")
    assert [e.to for e in outbox().sent[before:]] == []
    held = accounts.find_one({"account_id": aid}, {"email_codes": 1}).get("email_codes") or {}
    assert "verify" not in held
