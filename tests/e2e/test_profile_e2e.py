"""Layer 3 -- E2E for the profile, sessions and account administration (D029).

A learner picks an avatar and a daily goal and the path page follows, uploads
a photo from their machine and sets the hour of the study reminder (SCRUM-172);
changing the password ends the session on another device; an administrator
opens an account and changes its role. Test case ids (TC-PF-Exx) are listed in
`docs/test/plans/TEST_PLAN_D029.md`. Sign-in with Google is covered at layer 2 with a
stand-in for Google's token endpoint: a browser test would need Google itself.

Server, browser and login helpers come from `test_practice_e2e.py`, as in the
other E2E modules (its docstring says why there is no conftest.py here).

Run:  pytest -m e2e   (developer machines only; CI skips this layer)
"""

from __future__ import annotations

import base64
import re
from urllib.parse import urlparse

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


def fresh_context(browser, live_server):
    """A second device: separate cookies."""
    ctx = browser.new_context(base_url=live_server.base_url, locale="vi-VN")
    ctx.set_default_timeout(15_000)
    return ctx


def test_a_learner_picks_an_avatar_and_a_daily_goal_and_the_path_follows(context, live_server):
    page = context.new_page()
    login(page, live_server, live_server.account(), "/account")
    page.locator("#avatar-edit").click()
    page.locator(".ac-modes button").last.click()
    page.get_by_label("Biểu tượng chiếc lá").check()
    page.get_by_label("Màu xanh mực").check()
    page.locator("#avatar-save").click()
    small = page.locator(".account-button .avatar")
    expect(small).to_have_class(re.compile(r"avatar-education"))
    for prop in ("color", "backgroundColor"):
        css = "(el, prop) => getComputedStyle(el)[prop]"
        assert small.evaluate(css, prop) == page.locator("#avatar-preview").evaluate(css, prop)
    expect(small.locator("use")).to_have_attribute("href", re.compile(r"#i-leaf$"))

    # D068: the goal is picked on the practice page's Today card.
    page.goto("/practice")
    page.locator("#goal-select").select_option("300")
    expect(page.locator(".toast").last).to_contain_text("5 phút")
    expect(page.locator(".today-card")).to_contain_text("/300")
    page.reload()
    expect(page.locator(".today-card")).to_contain_text("/300")


def test_changing_the_password_ends_the_session_on_another_device(context, browser, live_server):
    """SCRUM-172: the account page lists no sessions any more; a new password ends the others."""
    name = live_server.account()
    here = context.new_page()
    login(here, live_server, name, "/account")
    ctx = fresh_context(browser, live_server)
    try:
        there = ctx.new_page()
        login(there, live_server, name, "/practice")
        here.goto("/account#security")
        expect(here.locator("#session-list, #activity-list")).to_have_count(0)
        here.locator("#pw-current").fill(live_server.password)
        # Typed once, and read back with the eye instead of typed twice.
        here.locator("#pw-new").fill("mot cau moi de nho")
        expect(here.locator("#pw-new")).to_have_attribute("type", "password")
        here.locator("#pw-show").click()
        expect(here.locator("#pw-new")).to_have_attribute("type", "text")
        expect(here.locator("#pw-rules li.met")).to_have_count(3)
        here.locator("#pw-save").click()
        expect(here.locator(".toast").last).to_contain_text("đăng xuất 1 thiết bị khác")
        there.goto("/my-responses")
        there.wait_for_url(lambda url: urlparse(url).path == "/login")
        # This device stays signed in.
        here.goto("/practice")
        assert urlparse(here.url).path == "/practice"
    finally:
        ctx.close()


# A real picture, 3 by 2 pixels: the page has to decode it to cut its square.
PHOTO = base64.b64decode(
    "iVBORw0KGgoAAAANSUhEUgAAAAMAAAACCAIAAAASFvFNAAAAEElEQVR4nGM4EaABQQxwFgBO1AeBToSARAAAAABJRU5ErkJggg=="
)


def test_a_learner_uploads_a_photo_from_their_machine_and_removes_it(context, live_server):
    page = context.new_page()
    login(page, live_server, live_server.account(), "/account")
    page.locator("#avatar-edit").click()
    expect(page.locator("#avatar-remove")).to_be_hidden()
    page.locator("#avatar-file").set_input_files(
        {"name": "toi.png", "mimeType": "image/png", "buffer": PHOTO}
    )
    page.locator("#avatar-save").click()
    big = page.locator("#avatar-preview img")
    small = page.locator(".account-button .avatar img")
    expect(big).to_have_attribute("src", re.compile(r"^/api/v1/me/avatar\?v=[0-9a-f]{16}$"))
    expect(small).to_have_attribute("src", re.compile(r"^/api/v1/me/avatar\?v="))
    # What the server holds is the square the page cut, not the file as picked.
    held = page.request.get("/api/v1/me/avatar")
    assert held.headers["content-type"] == "image/jpeg" and held.body()[:3] == b"\xff\xd8\xff"
    assert page.evaluate(
        "() => { const i = document.querySelector('#avatar-preview img');"
        " return i.decode().then(() => [i.naturalWidth, i.naturalHeight]); }"
    ) == [256, 256]
    # With a photo there is nothing to pick among the icons.
    expect(page.locator("#avatar-icons")).to_be_hidden()
    page.goto("/practice")
    expect(page.locator(".account-button .avatar img")).to_be_visible()

    page.goto("/account")
    page.locator("#avatar-edit").click()
    page.locator("#avatar-remove").click()
    expect(page.locator("#avatar-preview img")).to_have_count(1)
    page.locator("#avatar-save").click()
    expect(page.locator("#avatar-preview img")).to_have_count(0)
    expect(page.locator(".account-button .avatar use")).to_have_count(1)
    expect(page.locator("#avatar-preview use")).to_have_count(1)
    assert page.request.get("/api/v1/me/avatar").status == 404

    page.locator("#avatar-edit").click()
    page.locator("#avatar-file").set_input_files(
        {"name": "toi.png", "mimeType": "image/png", "buffer": b"khong phai anh"}
    )
    expect(page.locator(".ac-editor [role=alert]")).to_contain_text("Không đọc được ảnh")
    assert page.request.get("/api/v1/me/avatar").status == 404


def test_a_learner_turns_the_reminder_on_and_picks_its_hour(context, live_server):
    """The test server sends no email, so the page is told it does and that the
    address is verified; every other field, and both saves, are the server's own."""
    page = context.new_page()

    def as_if_sending(route):
        answer = route.fetch()
        route.fulfill(response=answer, json={**answer.json(), "verified": True, "sending": True})

    page.route("**/api/v1/me/email", as_if_sending)
    login(page, live_server, live_server.account(), "/account")
    switch = page.locator("#reminders")
    hour = page.locator("#reminder-hour")
    expect(page.locator("#reminder-row")).to_be_visible()
    expect(hour.locator("option")).to_have_text(
        ["Sáng, 7 giờ", "Trưa, 12 giờ", "Chiều, 17 giờ", "Tối, 19 giờ", "Tối, 21 giờ"]
    )
    held = lambda: page.request.get("/api/v1/me/email").json()  # noqa: E731
    was_on = held()["reminders"]
    page.locator("label[for=reminders] .ac-switch-track").click()
    expect(page.locator(".toast").last).to_contain_text("Đã tắt" if was_on else "Đã bật")
    assert held()["reminders"] is (not was_on)
    if was_on:  # leave it on for the hour
        page.locator("label[for=reminders] .ac-switch-track").click()
        expect(switch).to_be_checked()
    hour.select_option("7", force=True)
    expect(page.locator(".toast").last).to_contain_text("lúc 7 giờ")
    assert held()["reminder_hour"] == 7 and held()["reminders"] is True
    page.reload()
    expect(hour).to_have_value("7")
    expect(switch).to_be_checked()


def test_an_administrator_opens_an_account_and_changes_its_role(context, live_server):
    target = live_server.account()
    admin = context.new_page()
    login(admin, live_server, live_server.account("admin"), "/admin/accounts")
    admin.get_by_label("Tìm theo tên, email hoặc mã").fill(target)
    admin.get_by_role("button", name=f"Xem chi tiết {target}").click()
    dialog = admin.locator("#account-dialog")
    expect(dialog).to_be_visible()
    expect(dialog.get_by_role("heading", name=target)).to_be_visible()
    # The role is one field of the sheet's form: pick it, then the single save.
    dialog.get_by_role("button", name="Vai trò: Sinh viên").click()
    admin.get_by_role("listbox").get_by_role("option", name="Giảng viên").click()
    dialog.get_by_role("button", name="Lưu thay đổi").click()
    admin.locator("dialog.confirm-sheet").get_by_role("button", name="Lưu thay đổi").click()
    expect(dialog).to_contain_text("Giảng viên")
    expect(dialog.locator(".activity-list")).to_contain_text("Đổi vai trò")
