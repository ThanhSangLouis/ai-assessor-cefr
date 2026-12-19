"""Layer 3 -- E2E for accounts, sidebar counts, preparation and the band page (D028).

Each test walks a path as its user would: an administrator hands out accounts
on printed slips, a new user's first login asks for a password of their own, a
student prepares for thirty seconds before answering. Test case ids (TC-PC-Exx) are
listed in `docs/test/plans/TEST_PLAN_D028.md`.

Server, browser and login helpers come from `test_practice_e2e.py`, as in the
other E2E modules (its docstring says why there is no conftest.py here).

Run:  pytest -m e2e   (developer machines only; CI skips this layer)
"""

from __future__ import annotations

import re
from urllib.parse import urlparse

import pytest

pytest.importorskip("playwright.sync_api")

from playwright.sync_api import expect  # noqa: E402
from test_practice_e2e import (  # noqa: E402, F401  (fixtures are used by name)
    PASSWORD,
    browser,
    context,
    grant_microphone,
    live_server,
    login,
    wait_until,
)

pytestmark = pytest.mark.e2e

# Built from the fixture password so the secret scanner sees no new literal.
NEW_PASSWORD = PASSWORD + "-moi"
NEW_TEACHER = "e2e-gv-new@test.speakup.vn"
SLIP_CODE = re.compile(r"^[a-hj-km-np-z2-9]{4}-[a-hj-km-np-z2-9]{4}-[a-hj-km-np-z2-9]{4}$")


def fresh_context(browser, live_server):
    """A second person at another computer: separate cookies."""
    ctx = browser.new_context(
        base_url=live_server.base_url,
        locale="vi-VN",
        service_workers="block",  # D088
    )
    grant_microphone(ctx, live_server.base_url)
    ctx.set_default_timeout(15_000)
    return ctx


def test_an_administrator_hands_out_an_account_and_its_first_login_sets_a_password(
    context, browser, live_server
):
    admin = context.new_page()
    login(admin, live_server, live_server.account("admin"), "/admin/accounts")
    expect(admin.locator('#app-sidebar a[href="/admin/accounts"]')).to_have_attribute(
        "aria-current", "page"
    )
    # Adding accounts opens in a sheet above the list.
    admin.get_by_role("button", name="Thêm tài khoản").click()
    expect(admin.locator("#acc-create-dialog")).to_be_visible()
    admin.get_by_label("Vai trò", exact=True).select_option("teacher")
    admin.get_by_label("Email", exact=True).fill(NEW_TEACHER)
    expect(admin.locator("#acc-preview")).to_have_text("Sẽ tạo 1 tài khoản")
    admin.get_by_role("button", name="Tạo tài khoản").click()

    slip = admin.locator(".slip").filter(has_text=NEW_TEACHER)
    expect(slip).to_be_visible()
    temporary = slip.locator(".slip-code").nth(1).inner_text().strip()
    assert SLIP_CODE.match(temporary), temporary
    row = admin.locator("#accounts-body tr").filter(has_text=NEW_TEACHER)
    expect(row).to_contain_text("Chờ đổi mật khẩu tạm")
    # Hiding the slips asks first: the passwords cannot be shown again.
    expect(admin.locator("#acc-create-dialog")).to_be_hidden()
    admin.get_by_role("button", name="Ẩn phiếu").click()
    admin.locator("dialog.confirm-sheet").get_by_role("button", name="Ẩn phiếu").click()
    expect(admin.locator("#slips")).to_be_hidden()

    ctx = fresh_context(browser, live_server)
    try:
        page = ctx.new_page()
        page.goto("/login?next=/teach/stats")
        page.get_by_label("Email", exact=True).fill(NEW_TEACHER)
        page.get_by_label("Mật khẩu", exact=True).fill(temporary)
        page.get_by_role("button", name="Đăng nhập", exact=True).click()
        # Wherever it was heading, a temporary password goes to the account page.
        page.wait_for_url(lambda url: urlparse(url).path == "/account")
        expect(page.locator("#first-time")).to_be_visible()
        page.goto("/teach/review")
        page.wait_for_url(lambda url: urlparse(url).path == "/account")

        # The email form on this page has a similar label; aim at the password field.
        page.locator("#pw-current").fill(temporary)
        page.get_by_label("Mật khẩu mới", exact=True).fill(NEW_PASSWORD)
        expect(page.locator('#pw-rules [data-rule="length"]')).to_have_class("met")
        page.get_by_role("button", name="Đổi mật khẩu").click()
        page.wait_for_url(lambda url: urlparse(url).path == "/teach/review")
    finally:
        ctx.close()

    admin.reload()
    row = admin.locator("#accounts-body tr").filter(has_text=NEW_TEACHER)
    expect(row).not_to_contain_text("Chờ đổi mật khẩu tạm")


def test_thirty_seconds_of_preparation_then_the_answer_is_recorded(context, live_server):
    page = context.new_page()
    login(page, live_server, live_server.account(), "/")
    page.goto("/")
    # D093: choose the task first, then prepare and speak.
    page.get_by_role("button", name="Nói về đề này").click()
    prep = page.locator("#prep")
    expect(prep).to_be_visible()
    expect(page.locator("#prep-left")).to_have_text("30")

    page.get_by_role("button", name="Ghi âm sau 30 giây", exact=True).click()
    wait_until(page, "Number(document.getElementById('prep-left').textContent) < 30")
    expect(prep).to_have_attribute("data-state", "running")
    page.get_by_role("button", name="Huỷ").click()
    expect(page.locator("#prep-left")).to_have_text("30")

    page.get_by_role("button", name="Ghi âm sau 30 giây", exact=True).click()
    page.get_by_role("button", name="Nói ngay").click()
    expect(page.locator("#rec")).to_have_attribute("data-state", "recording")
    expect(prep).to_have_attribute("data-state", "ready")
    page.wait_for_timeout(1200)
    page.get_by_role("button", name="Dừng ghi âm").click()
    expect(page.locator("#rec")).to_have_attribute("data-state", "review")


def test_the_band_page_says_what_the_machine_does_not_measure(context, live_server):
    page = context.new_page()
    page.goto("/bands")
    expect(page.get_by_role("heading", name="Band A1 đến C2 nghĩa là gì")).to_be_visible()
    # D061: Coherence is measured indirectly; D062: five criteria, no Interaction.
    expect(page.locator(".aspect-card")).to_have_count(5)
    expect(page.locator('.aspect-card[data-provenance="not_measured"]')).to_have_count(1)
    expect(page.locator(".band-ladder li")).to_have_count(6)
    # Reached from every page, guests included.
    expect(page.locator(".site-footer a[href='/bands']").first).to_be_visible()
