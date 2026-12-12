"""Layer 3 -- E2E for the usability test run inside SpeakUp (SCRUM-209, TC2.7).

A participant opens the link, agrees and starts; the task panel then follows
them from page to page with one goal at a time, the hint only on request, and
moves on by itself when the data shows the task done. The administrator reads
the session on the "Thực nghiệm" tab. The flow and the figures are checked at
layer 2 in `tests/test_scrum209_usability.py`.

Run:  pytest -m e2e   (developer machines only; CI skips this layer)
"""

from __future__ import annotations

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


def test_a_participant_starts_and_the_panel_leads_them_task_by_task(context, live_server):
    page = context.new_page()
    login(page, live_server, live_server.account(), "/practice")
    page.goto("/usability?round=1")
    start = page.get_by_role("button", name="Bắt đầu")
    expect(start).to_be_disabled()
    page.get_by_label("Tôi đồng ý tham gia").check()
    start.click()

    # An account older than the session: S1 does not apply, the class comes first.
    page.wait_for_url("**/practice")
    panel = page.get_by_role("complementary", name="Việc thực nghiệm")
    expect(panel).to_contain_text("Việc 1/5")
    expect(panel).to_contain_text("Hãy vào lớp đó")
    expect(panel).not_to_contain_text("Mở mục Lớp của tôi")
    panel.get_by_role("button", name="Gợi ý").click()
    expect(panel).to_contain_text("Mở mục Lớp của tôi")

    # Giving up a task asks first, then why, and the next goal follows.
    page.once("dialog", lambda d: d.accept())
    panel.get_by_role("button", name="Bỏ qua").click()
    expect(panel).to_contain_text("Đã bỏ qua")
    panel.get_by_label("Vì sao?").fill("Không biết mã lớp ở đâu")
    panel.get_by_role("button", name="Gửi", exact=True).click()
    expect(panel).to_contain_text("Hãy làm một bài nói")

    # The panel follows to another page and can be folded out of the way.
    page.goto("/my-progress")
    expect(panel).to_contain_text("Hãy làm một bài nói")
    panel.get_by_role("button", name="Thu nhỏ khung việc").click()
    expect(panel).not_to_contain_text("Hãy làm một bài nói")
    panel.get_by_role("button", name="Mở khung việc").click()
    expect(panel).to_contain_text("Hãy làm một bài nói")


def test_the_administrator_reads_the_session(context, browser, live_server):
    page = context.new_page()
    login(page, live_server, live_server.account(), "/practice")
    page.goto("/usability?round=2")
    page.get_by_label("Tôi đồng ý tham gia").check()
    page.get_by_role("button", name="Bắt đầu").click()
    page.wait_for_url("**/practice")

    admin_ctx = browser.new_context(base_url=live_server.base_url, locale="vi-VN")
    try:
        admin = admin_ctx.new_page()
        login(admin, live_server, live_server.account("admin"), "/admin/usability")
        expect(admin.get_by_role("heading", name="Thực nghiệm", level=1)).to_be_visible()
        expect(admin.locator("#usability-rounds")).to_contain_text("Vòng 2")
        expect(admin.get_by_role("link", name="CSV SUS")).to_have_attribute(
            "href", "/api/v1/admin/usability/export?kind=sus"
        )
        # No panel on a staff page, even in a browser that once took part.
        expect(admin.get_by_role("complementary", name="Việc thực nghiệm")).to_have_count(0)
    finally:
        admin_ctx.close()
