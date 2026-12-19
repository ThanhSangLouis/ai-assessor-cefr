"""Layer 3 -- E2E for self sign-up and the forgotten password (D065, D081).

A visitor opens an account from the login page and goes straight on to
practise: no recovery code is handed out any more (D081). The forgotten
password page, with email off on this server, says whom to ask. Resetting by
a code sent by email is covered by `tests/test_d079_email.py`. Server, browser
and login helpers come from `test_practice_e2e.py`, as in the other E2E modules.

Run:  pytest -m e2e   (developer machines only; CI skips this layer)
"""

from __future__ import annotations

import re

import pytest

pytest.importorskip("playwright.sync_api")

from playwright.sync_api import expect  # noqa: E402
from test_practice_e2e import (  # noqa: E402, F401  (fixtures are used by name)
    browser,
    context,
    live_server,
    login,
)

pytestmark = pytest.mark.e2e

PASSWORD = "mot-cau-de-nho-123"


@pytest.mark.parametrize(
    ("email", "password", "field", "message"),
    [
        pytest.param("", PASSWORD, "email", "Hãy nhập email.", id="TC_LOGIN_A01"),
        pytest.param(
            "hocvien.example.test",
            PASSWORD,
            "email",
            "Hãy nhập một email hợp lệ.",
            id="TC_LOGIN_A02",
        ),
        pytest.param(
            "student@example.test", "", "password", "Hãy nhập mật khẩu.", id="TC_LOGIN_A03"
        ),
    ],
)
def test_login_form_explains_invalid_input(context, live_server, email, password, field, message):
    page = context.new_page()
    page.goto("/login")
    page.get_by_label("Email", exact=True).fill(email)
    page.get_by_label("Mật khẩu", exact=True).fill(password)
    page.get_by_role("button", name="Đăng nhập", exact=True).click()
    error = page.locator(f"#{field}-error")
    expect(error).to_be_visible()
    expect(error).to_have_text(message)
    expect(page).to_have_url(re.compile(r"/login$"))


def test_tc_login_a04_wrong_password_keeps_the_learner_on_login(context, live_server):
    page = context.new_page()
    page.goto("/login")
    page.get_by_label("Email", exact=True).fill(live_server.account("student"))
    page.get_by_label("Mật khẩu", exact=True).fill("incorrect-qa-password")
    page.get_by_role("button", name="Đăng nhập", exact=True).click()
    expect(page.locator("#auth-alert")).to_contain_text("email hoặc mật khẩu không đúng")
    expect(page).to_have_url(re.compile(r"/login$"))


def test_tc_login_n03_password_visibility_preserves_the_input(context, live_server):
    page = context.new_page()
    page.goto("/login")
    password = page.locator("#password")
    password.fill(PASSWORD)
    page.get_by_role("button", name="Hiện mật khẩu", exact=True).click()
    expect(password).to_have_attribute("type", "text")
    page.get_by_role("button", name="Ẩn mật khẩu", exact=True).click()
    expect(password).to_have_attribute("type", "password")
    expect(password).to_have_value(PASSWORD)


def test_tc_login_e01_expired_session_explains_why_login_is_needed(context, live_server):
    page = context.new_page()
    page.goto("/login?expired=1")
    expect(page.get_by_text(re.compile("phiên.*hết hạn", re.I))).to_be_visible()
    expect(page.get_by_role("button", name="Đăng nhập", exact=True)).to_be_enabled()


@pytest.mark.parametrize(
    ("field", "value", "message"),
    [
        pytest.param("email", "", "Hãy nhập email.", id="TC_SIGNUP_A01"),
        pytest.param(
            "email", "hocvien.example.test", "Hãy nhập một email hợp lệ.", id="TC_SIGNUP_A02"
        ),
        pytest.param("full-name", "", "Hãy nhập họ và tên.", id="TC_SIGNUP_A03"),
        pytest.param(
            "again",
            "a-different-qa-password",
            "Hai lần nhập mật khẩu chưa khớp nhau.",
            id="TC_SIGNUP_A04",
        ),
    ],
)
def test_signup_form_explains_invalid_input(context, live_server, field, value, message):
    page = context.new_page()
    page.goto("/signup")
    values = {
        "email": "validation.qa@example.edu.vn",
        "full-name": "Học viên QA",
        "password": PASSWORD,
        "again": PASSWORD,
    }
    values[field] = value
    for key, text in values.items():
        page.locator(f"#{key}").fill(text)
    page.get_by_role("button", name="Tạo tài khoản", exact=True).click()
    expect(page.get_by_text(message, exact=True)).to_be_visible()
    expect(page).to_have_url(re.compile(r"/signup$"))


def test_tc_signup_n01_password_confirmation_has_its_own_visibility(context, live_server):
    page = context.new_page()
    page.goto("/signup")
    password = page.locator("#password")
    confirmation = page.locator("#again")
    password.fill(PASSWORD)
    confirmation.fill(PASSWORD)
    page.get_by_role("button", name="Hiện mật khẩu nhập lại", exact=True).click()
    expect(confirmation).to_have_attribute("type", "text")
    expect(password).to_have_attribute("type", "password")
    page.get_by_role("button", name="Ẩn mật khẩu nhập lại", exact=True).click()
    expect(confirmation).to_have_attribute("type", "password")
    expect(confirmation).to_have_value(PASSWORD)


def test_tc_signup_n02_sign_in_link_opens_the_login_page(context, live_server):
    page = context.new_page()
    page.goto("/signup")
    page.get_by_role("link", name="Đăng nhập", exact=True).click()
    expect(page).to_have_url(re.compile(r"/login$"))
    expect(page.get_by_role("heading", name="Đăng nhập")).to_be_visible()


def test_tc_signup_e01_signed_in_learner_returns_to_their_home(context, live_server):
    page = context.new_page()
    login(page, live_server, live_server.account("student"), "/practice")
    page.goto("/signup")
    expect(page).to_have_url("/practice")


def test_a_visitor_signs_up_and_a_forgotten_password_names_whom_to_ask(context, live_server):
    page = context.new_page()
    page.goto("/login")
    page.locator("#signup-link").click()
    expect(page).to_have_url(re.compile(r"/signup$"))
    # D071: the email to sign in with and the name a teacher reads.
    page.locator("#email").fill("hoc.vien.e2e@example.edu.vn")
    page.locator("#full-name").fill("Nguyễn Văn An")
    page.locator("#password").fill(PASSWORD)
    page.locator("#again").fill(PASSWORD)
    page.get_by_role("button", name="Tạo tài khoản").click()

    expect(page.locator("#done")).to_be_visible()
    page.locator("#go").click()
    expect(page).to_have_url(re.compile(r"/practice"))

    # Forgotten, with email off: no form, only whom to ask.
    # A fresh tab: the old /practice tab, signed out by the cleared cookies, may redirect
    # itself to /login at the same moment and abort this navigation (net::ERR_ABORTED).
    context.clear_cookies()
    page.close()
    page = context.new_page()
    page.goto("/login")
    page.locator("#forgot-link").click()
    expect(page).to_have_url("/forgot-password")
    expect(page.locator(".auth-card")).to_contain_text("mật khẩu tạm")
    expect(page.locator("#code")).to_have_count(0)
