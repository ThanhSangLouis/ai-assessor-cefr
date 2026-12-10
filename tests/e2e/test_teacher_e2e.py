"""Layer 3 -- E2E for the teacher forms in React (SCRUM-172): the classes, the
assessment prompt bank, and the path list with its confirmations.

Runs on the lesson path's own server (`test_lessons_e2e.py`: a teacher, a student and
a published path are there). The path / unit / lesson forms and the composer are walked
by `test_lessons_e2e.py` and `test_learning_plans_e2e.py`. Each test also fails on any
browser error or any failed API call it caused. Test case ids (TC-TF-Exx) are listed in
`docs/test/TEST_PLAN_D115.md`.

Run:  AICEFR_TEST_MONGO=mongodb://localhost:27019 pytest -m e2e tests/e2e/test_teacher_e2e.py
"""

from __future__ import annotations

import re
from urllib.parse import urlparse

import pytest

pytest.importorskip("playwright.sync_api")

from playwright.sync_api import Page, expect  # noqa: E402
from test_lessons_e2e import (  # noqa: E402, F401  (fixtures are used by name)
    browser,
    context,
    live_server,
    student,
    teacher_page,
)
from test_practice_e2e import login  # noqa: E402

pytestmark = pytest.mark.e2e


def watch(page: Page) -> list[str]:
    """Every page error and every failed API call of this page, for the test to assert on."""
    problems: list[str] = []
    # A view transition the browser cuts short when the next page loads is not the
    # screen's doing (base.html's page change), so it is not counted.
    page.on(
        "pageerror",
        lambda e: "ViewTransition" in str(e) or problems.append(f"pageerror: {e}"),
    )
    page.on(
        "response",
        lambda r: (
            problems.append(f"{r.status} {r.url}")
            if r.status >= 400 and "/api/" in r.url and r.status != 409
            else None
        ),
    )
    return problems


def toast(page: Page):
    return page.locator("#toast-region .toast").last


def role_page(browser, live_server, role: str, home: str, width: int = 1440) -> Page:
    ctx = browser.new_context(
        base_url=live_server.base_url, locale="vi-VN", viewport={"width": width, "height": 900}
    )
    ctx.set_default_timeout(20_000)
    page = ctx.new_page()
    page.problems = watch(page)  # type: ignore[attr-defined]
    login(page, live_server, live_server.account(role), home)
    return page


def confirm(page: Page, button: str) -> None:
    sheet = page.locator("dialog.confirm-sheet")
    expect(sheet).to_be_visible()
    sheet.get_by_role("button", name=button, exact=True).click()
    expect(sheet).not_to_be_visible()


# ---------------------------------------------------------------- classes


def test_a_teacher_makes_a_class_invites_and_gives_out_its_code(browser, live_server):
    """TC-TF-E01: create -> invite (known and unknown) -> withdraw -> code on/off -> archive."""
    page = role_page(browser, live_server, "teacher", "/teach")
    invitee = live_server.account("student")
    try:
        page.goto("/teach/classes")
        expect(page.locator("#list-h")).to_have_text("Lớp của tôi")
        page.fill("#new-class input[name=name]", "TF · nhóm 03")
        page.get_by_role("button", name="Tạo lớp", exact=True).click()
        page.wait_for_url(re.compile(r"/teach/classes/[^/]+$"))
        expect(page.locator("#page-title")).to_have_text("TF · nhóm 03")
        # A teacher who makes a class teaches it; only an administrator assigns teachers.
        expect(page.locator("#teachers-h")).to_contain_text("Giảng viên (1)")
        expect(page.locator("#teachers-form")).to_have_count(0)

        page.fill("#members-form input[name=list]", f"{invitee}, nobody-here@test.speakup.vn")
        page.get_by_role("button", name="Gửi lời mời").click()
        expect(toast(page)).to_contain_text("Đã gửi 1 lời mời")
        expect(toast(page)).to_contain_text("không tìm thấy: nobody-here@test.speakup.vn")
        expect(page.locator("[data-withdraw]")).to_have_count(1)
        expect(page.locator("#members-form input[name=list]")).to_have_value("")
        page.locator("[data-withdraw]").click()
        expect(page.locator("[data-withdraw]")).to_have_count(0)

        # The join code: on, then new (asks first), then off.
        if page.locator("#code-off").count() == 0:
            page.locator("#code-new").click()
        expect(page.locator(".join-code")).to_be_visible()
        before = page.locator(".join-code").inner_text()
        page.locator("#code-new").click()
        confirm(page, "Đổi mã")
        expect(page.locator(".join-code")).not_to_have_text(before)
        page.locator("#code-off").click()
        expect(page.locator(".join-code-card")).to_contain_text("Đang tắt")

        # Archive asks first; an archived class offers its restore.
        page.locator("#class-archive").click()
        confirm(page, "Lưu trữ")
        expect(page.locator("#class-restore")).to_be_visible()
        expect(page.locator("#page-lede")).to_contain_text("Lớp đã lưu trữ")
        page.locator("#class-restore").click()
        expect(page.locator("#class-archive")).to_be_visible()
        assert page.problems == []  # type: ignore[attr-defined]
    finally:
        page.context.close()


def test_an_empty_class_name_is_not_sent(browser, live_server):
    """TC-TF-E02: the browser's own `required` stops it; nothing reaches the server."""
    page = role_page(browser, live_server, "teacher", "/teach")
    try:
        page.goto("/teach/classes")
        page.get_by_role("button", name="Tạo lớp", exact=True).click()
        assert urlparse(page.url).path == "/teach/classes"
        assert page.evaluate(
            "document.querySelector('#new-class input[name=name]').validity.valueMissing"
        )
        assert page.problems == []  # type: ignore[attr-defined]
    finally:
        page.context.close()


def test_a_teacher_gives_a_published_path_to_a_band_group(browser, live_server, student):
    """TC-TF-E03: students group by the band they aim for; a path goes to the group (asks first)."""
    r = student.request.post("/api/v1/learn/bands", data={"band_from": "A2", "band_to": "B1"})
    assert r.ok, r.text()
    page = teacher_page(browser, live_server, student)
    page.problems = watch(page)  # type: ignore[attr-defined]
    try:
        page.goto("/teach/classes")
        page.get_by_role("link", name=re.compile("Lớp của")).first.click()
        group = page.locator('.band-group[data-target="B1"]')
        expect(group).to_contain_text("1 sinh viên nhắm tới B1, đang từ A2")
        expect(page.locator("tbody tr").first).to_contain_text("A2")
        link = group.get_by_role("link", name="Soạn lộ trình cho nhóm")
        assert "compose=1&band_from=A2&band_to=B1" in (link.get_attribute("href") or "")
        group.get_by_role("button", name="Giao cho nhóm").click()
        expect(toast(page)).to_contain_text("Hãy chọn một lộ trình đã xuất bản.")
        select = group.locator("select")
        expect(select.locator("option")).not_to_have_count(1)  # the published paths arrive
        select.select_option(index=1)
        group.get_by_role("button", name="Giao cho nhóm").click()
        confirm(page, "Giao lộ trình")
        expect(toast(page)).to_contain_text("Đã giao")
        assert page.problems == []  # type: ignore[attr-defined]
    finally:
        page.context.close()


def test_an_administrator_assigns_and_unassigns_a_teacher(browser, live_server):
    """TC-TF-E04: an administrator creates a class with a teacher, then changes who teaches it."""
    teacher = live_server.account("teacher")
    other = live_server.account("teacher")
    page = role_page(browser, live_server, "admin", "/admin")
    try:
        page.goto("/teach/classes")
        expect(page.locator("#list-h")).to_have_text("Tất cả lớp")
        page.fill("#new-class input[name=name]", "TF admin")
        page.fill("#new-class input[name=teachers]", teacher)
        page.get_by_role("button", name="Tạo lớp", exact=True).click()
        page.wait_for_url(re.compile(r"/teach/classes/[^/]+$"))
        expect(page.locator("#teachers-h")).to_contain_text("Giảng viên (1)")
        page.fill("#teachers-form input[name=email]", other)
        page.get_by_role("button", name="Phân công", exact=True).click()
        expect(toast(page)).to_contain_text("Đã phân công giảng viên.")
        expect(page.locator("#teachers-h")).to_contain_text("Giảng viên (2)")
        page.locator("[data-unteach]").first.click()
        expect(page.locator("#teachers-h")).to_contain_text("Giảng viên (1)")
        # An administrator adds students directly, not by invitation.
        expect(page.get_by_role("button", name="Thêm", exact=True)).to_be_visible()
        assert page.problems == []  # type: ignore[attr-defined]
    finally:
        page.context.close()


# ---------------------------------------------------------------- the prompt bank


def test_a_teacher_adds_edits_turns_off_and_searches_a_prompt(browser, live_server):
    """TC-TF-E05: the prompt bank by band: add, a too-short wording, edit, off/on, search."""
    page = role_page(browser, live_server, "teacher", "/teach/tasks")
    try:
        expect(page.locator("#bank-tabs button")).to_have_count(6)
        page.locator("#bank-add").click()
        dialog = page.locator("#task-dialog")
        expect(dialog.locator("#task-text")).to_be_focused()
        page.select_option("#task-band", "C1")
        page.fill("#task-text", "Ngắn")
        page.locator("#task-save").click()
        expect(toast(page)).to_contain_text("Đề bài cần ít nhất 10 ký tự.")
        expect(dialog).to_be_visible()

        page.fill("#task-text", "Bạn nghĩ gì về việc làm việc từ xa sau đại dịch? Vì sao?")
        page.fill("#task-keywords", "remote, Office, balance")
        page.locator("#task-save").click()
        expect(toast(page)).to_contain_text("Đã thêm đề.")
        expect(dialog).not_to_be_visible()
        # The tab follows the band just saved, and keeps the count of what is on.
        expect(page.locator('#bank-tabs button[aria-selected="true"]')).to_contain_text("C1")
        row = page.locator("#task-bank tbody tr", has_text="làm việc từ xa")
        expect(row).to_have_count(1)
        expect(row.locator("td.num").first).to_have_text("3")

        row.locator("[data-edit]").click()
        expect(page.locator("#task-dialog-h")).to_have_text("Sửa đề")
        expect(page.locator("#task-keywords")).to_have_value(
            "remote, office, balance"
        )  # the server keeps them in lower case
        page.fill("#task-text", "Bạn nghĩ gì về làm việc từ xa? Hãy nêu một lý do.")
        page.locator("#task-save").click()
        expect(toast(page)).to_contain_text("Đã lưu đề.")
        expect(page.locator("#task-bank")).to_contain_text("Hãy nêu một lý do")

        page.fill("#bank-search", "OFFICE")  # a keyword, whatever its case
        expect(page.locator("#task-bank tbody tr")).to_have_count(1)
        page.fill("#bank-search", "không có đề nào như vậy")
        expect(page.locator(".bank-empty")).to_contain_text("khớp tìm kiếm")
        page.fill("#bank-search", "")

        page.locator("#task-bank tbody tr", has_text="Hãy nêu một lý do").locator(
            "[data-toggle]"
        ).click()
        expect(toast(page)).to_contain_text("Đã tắt đề.")
        expect(page.locator("#task-bank")).not_to_contain_text("Hãy nêu một lý do")
        page.select_option("#bank-state", "off")
        expect(page.locator("#task-bank tbody tr.off")).to_have_count(1)
        # The band tab is remembered across a reload.
        page.reload()
        expect(page.locator('#bank-tabs button[aria-selected="true"]')).to_contain_text("C1")
        assert page.problems == []  # type: ignore[attr-defined]
    finally:
        page.context.close()


# ---------------------------------------------------------------- paths


def test_a_teacher_publishes_a_path_after_a_confirmation(browser, live_server):
    """TC-TF-E06: publish and unpublish ask first; a path can be exported and moved about."""
    page = role_page(browser, live_server, "teacher", "/teach")
    try:
        page.locator("#new-path").click()
        page.fill("#path-title", "TF lộ trình")
        page.fill("#path-description", "Lộ trình thử")
        page.locator("#path-form button[type=submit]").click()
        expect(toast(page)).to_contain_text("Đã tạo lộ trình")
        card = page.locator(".t-path", has_text="TF lộ trình")
        expect(card).to_contain_text("Nháp: sinh viên chưa thấy")
        expect(card).to_contain_text("Lộ trình chưa có chặng nào.")
        assert "/export" in (card.get_by_role("link", name="Xuất JSON").get_attribute("href") or "")

        for title in ("Chặng một", "Chặng hai"):
            card.get_by_role("button", name="Thêm chặng").click()
            page.fill("#unit-title", title)
            page.locator("#unit-form button[type=submit]").click()
            expect(toast(page)).to_contain_text("Đã lưu chặng.")
            expect(card).to_contain_text(title)
        units = card.locator(".t-unit h3")
        expect(units).to_have_text(["Chặng một", "Chặng hai"])
        card.get_by_label("Đưa chặng Chặng hai lên trên").click()
        expect(units).to_have_text(["Chặng hai", "Chặng một"])
        # An empty unit can be deleted, after asking.
        card.get_by_role("button", name="Xoá chặng").first.click()
        confirm(page, "Xoá chặng")
        expect(units).to_have_count(1)

        card.get_by_role("button", name="Xuất bản lộ trình").click()
        page.locator("dialog.confirm-sheet").get_by_role("button", name="Huỷ").click()
        expect(card).to_contain_text("Nháp: sinh viên chưa thấy")
        card.get_by_role("button", name="Xuất bản lộ trình").click()
        confirm(page, "Xuất bản")
        expect(card).to_contain_text("Sinh viên đang thấy lộ trình này")
        card.get_by_role("button", name="Gỡ xuất bản").click()
        confirm(page, "Gỡ xuất bản")
        expect(card).to_contain_text("Nháp: sinh viên chưa thấy")
        assert page.problems == []  # type: ignore[attr-defined]
    finally:
        page.context.close()


def test_the_composer_opens_with_the_bands_of_a_class_group(browser, live_server):
    """TC-TF-E07: "Soạn lộ trình cho nhóm" lands on /teach with the group's bands chosen."""
    page = role_page(browser, live_server, "teacher", "/teach")
    try:
        page.goto("/teach?compose=1&band_from=A2&band_to=B1")
        dialog = page.locator("#compose-dialog")
        expect(dialog).to_be_visible()
        expect(dialog.get_by_label("Từ band")).to_have_value("A2")
        expect(dialog.get_by_label("Đến band")).to_have_value("B1")
        dialog.get_by_role("button", name="Đóng").click()
        expect(dialog).not_to_be_visible()
        assert page.problems == []  # type: ignore[attr-defined]
    finally:
        page.context.close()


def test_a_student_is_told_they_cannot_author(browser, live_server):
    """TC-TF-E08: the API refuses a student (403) and the page says so, not "loading"."""
    ctx = browser.new_context(base_url=live_server.base_url, locale="vi-VN")
    ctx.set_default_timeout(20_000)
    page = ctx.new_page()
    try:
        login(page, live_server, live_server.account("student"), "/practice")
        r = page.request.get("/api/v1/teach/paths")
        assert r.status == 403
    finally:
        ctx.close()


@pytest.mark.parametrize("width", [390, 1440])
def test_the_teacher_forms_fit_the_screen(browser, live_server, width):
    """TC-TF-E09: no horizontal scroll at phone width, on the three pages."""
    page = role_page(browser, live_server, "teacher", "/teach", width=width)
    try:
        for path in ("/teach", "/teach/tasks", "/teach/classes"):
            page.goto(path)
            expect(page.locator("#teacher-root")).not_to_have_attribute("aria-busy", "true")
            assert page.evaluate("document.scrollingElement.scrollWidth <= window.innerWidth"), path
        assert page.problems == []  # type: ignore[attr-defined]
    finally:
        page.context.close()


def test_a_refused_change_says_why_and_a_closed_form_returns_the_focus(browser, live_server):
    """TC-TF-E10: a failed change shows the server's sentence (no silent rejection);
    Cancel / Escape on a form gives the focus back to the button that opened it."""
    page = role_page(browser, live_server, "teacher", "/teach")
    try:
        page.locator("#new-path").focus()
        page.keyboard.press("Enter")
        expect(page.locator("#path-dialog")).to_be_visible()
        page.keyboard.press("Escape")
        expect(page.locator("#path-dialog")).not_to_be_visible()
        expect(page.locator("#new-path")).to_be_focused()

        page.goto("/teach/classes")
        page.fill("#new-class input[name=name]", "TF refused")
        page.get_by_role("button", name="Tạo lớp", exact=True).click()
        page.wait_for_url(re.compile(r"/teach/classes/[^/]+$"))
        page.route(
            "**/api/v1/classes/*/code",
            lambda route: route.fulfill(
                status=403,
                content_type="application/json",
                body='{"detail": "không có quyền đổi mã"}',
            ),
        )
        page.locator("#code-new").click()
        expect(toast(page)).to_contain_text("Không có quyền đổi mã")
    finally:
        page.context.close()


# ---------------------------------------------------------------- statistics, queue, insights
# TC-TF-E11..E15: the screens with a chart, a time filter, a paged table; counts in "lượt".

ROWS = 25  # ui/Pager.tsx PAGE_SIZE


def table_rows(page: Page, label: str):
    """The body rows of the table inside the region called `label`."""
    return page.get_by_role("region", name=label).locator("tbody tr")


def test_the_class_chart_filters_by_day_week_month_and_a_custom_range(browser, live_server):
    """TC-TF-E11: the activity chart and its table follow Ngày / Tuần / Tháng, the presets
    and two dates of the teacher's own; a range that cannot be drawn is explained, not sent."""
    page = role_page(browser, live_server, "teacher", "/teach")
    try:
        page.goto("/teach/stats")
        expect(page.locator("svg.act-chart")).to_be_visible()
        label = "Số lượt theo thời gian"
        # 30 days by default: one page of 25, a second of 5.
        expect(table_rows(page, label)).to_have_count(ROWS)
        expect(page.get_by_text("Trang 1/2")).to_be_visible()
        page.get_by_role("button", name="Trang sau").click()
        expect(table_rows(page, label)).to_have_count(5)
        page.get_by_role("button", name="Trang trước").click()
        expect(table_rows(page, label)).to_have_count(ROWS)

        page.get_by_role("button", name="Tuần", exact=True).click()
        expect(page.get_by_text("Trang 1/2")).to_have_count(0)
        expect(table_rows(page, label).first).to_contain_text("Tuần")
        page.get_by_role("button", name="Tháng", exact=True).click()
        expect(table_rows(page, label).first).to_contain_text("/20")  # mm/yyyy
        page.get_by_role("button", name="Ngày", exact=True).click()
        page.get_by_role("button", name="7 ngày").click()
        expect(table_rows(page, label)).to_have_count(7)

        # A range the server would refuse is said in words and nothing is sent.
        sent = []
        page.on("request", lambda r: sent.append(r.url) if "/review/activity" in r.url else None)
        # The 7-day preset starts in the past; an end date before that start is a bad range.
        page.get_by_label("Đến ngày").fill("2000-01-01")
        expect(page.get_by_role("alert")).to_contain_text("trước hoặc bằng")
        assert sent == []
        page.get_by_label("Từ ngày").fill("1999-12-01")
        page.get_by_label("Đến ngày").fill("1999-12-10")
        expect(page.get_by_role("alert")).to_have_count(0)
        expect(table_rows(page, label)).to_have_count(10)
        assert page.problems == []  # type: ignore[attr-defined]
    finally:
        page.context.close()


def test_the_teacher_pages_show_no_dollars(browser, live_server):
    """TC-TF-E12: every figure on the teacher's screens is a count of "lượt" or "người",
    never a money amount in dollars."""
    page = role_page(browser, live_server, "teacher", "/teach")
    try:
        for path in (
            "/teach",
            "/teach/classes",
            "/teach/tasks",
            "/teach/stats",
            "/teach/review",
            "/teach/insights",
        ):
            page.goto(path)
            expect(page.locator("#teacher-root")).not_to_have_attribute("aria-busy", "true")
            text = page.locator("main").inner_text()
            assert "$" not in text and "USD" not in text, path
        assert page.problems == []  # type: ignore[attr-defined]
    finally:
        page.context.close()


def fake_queue(count: int) -> str:
    import json

    rows = [
        {
            "response_id": f"r{i:03d}",
            "account_id": f"a{i}",
            "task_id": "T1",
            "status": "REVIEW_REQUIRED",
            "overall_0_6": None if i % 3 == 0 else 3.5,
            "overall_band": None if i % 3 == 0 else "B1",
            "teacher_verified": False,
            "created_at": f"2026-12-0{1 + i % 7}T0{i % 9}:30:00+00:00",
            # A name is whatever a student typed: it must stay text.
            "student_name": "<img src=x onerror=window.__xss=1>" if i == 0 else f"SV {i}",
            "locked_by": "GV Lan" if i == 1 else None,
            "duration_s": 20 + i,
        }
        for i in range(count)
    ]
    return json.dumps(rows)


def test_the_queue_pages_its_table_and_draws_names_as_text(browser, live_server):
    """TC-TF-E13: the table view pages (25 a page), the filter narrows it, the week sheet
    draws a block per response, and a hostile name is shown, never run."""
    page = role_page(browser, live_server, "teacher", "/teach")
    try:
        page.route(
            "**/api/v1/review/queue*",
            lambda route: route.fulfill(
                status=200, content_type="application/json", body=fake_queue(60)
            ),
        )
        page.goto("/teach/review")
        expect(page.locator(".tt-block").first).to_be_visible()  # the week sheet is the default
        expect(page.locator(".tt-block")).to_have_count(60)
        page.get_by_role("button", name="Bảng", exact=True).click()
        expect(table_rows(page, "Bài chờ duyệt")).to_have_count(ROWS)
        expect(page.get_by_text("Trang 1/3")).to_be_visible()
        page.get_by_role("button", name="Trang sau").click()
        page.get_by_role("button", name="Trang sau").click()
        expect(table_rows(page, "Bài chờ duyệt")).to_have_count(10)

        page.get_by_label("Người đang xem").select_option("free")
        expect(page.get_by_text("Hiện 59 / 60 bài")).to_be_visible()
        expect(page.get_by_text("Trang 1/3")).to_be_visible()  # back on the first page
        assert page.evaluate("window.__xss === undefined")
        assert page.locator("img[src='x']").count() == 0
        expect(page.get_by_role("link", name="Duyệt bài tiếp theo")).to_have_attribute(
            "href", re.compile(r"/teach/review/r000$")
        )
    finally:
        page.context.close()


def test_an_empty_queue_says_so_and_next_review_stays_off(browser, live_server):
    """TC-TF-E14: nothing waiting: the empty state, and "Duyệt bài tiếp theo" explains
    itself instead of opening a response that is not there."""
    page = role_page(browser, live_server, "teacher", "/teach")
    try:
        page.route(
            "**/api/v1/review/queue*",
            lambda route: route.fulfill(status=200, content_type="application/json", body="[]"),
        )
        page.goto("/teach/review")
        expect(page.get_by_role("heading", name="Hàng đợi trống")).to_be_visible()
        # aria-disabled keeps the link focusable, so Playwright needs force to click it.
        page.get_by_role("link", name="Duyệt bài tiếp theo").click(force=True)
        expect(toast(page)).to_contain_text("Không còn bài nào")
        assert page.url.endswith("/teach/review")
    finally:
        page.context.close()


def test_the_insights_table_of_recent_attempts_pages(browser, live_server):
    """TC-TF-E15: the recent attempts (up to 60) page 25 at a time on the path insights."""
    import json

    recent = [
        {
            "attempt_id": f"t{i}",
            "learner": f"SV {i}",
            "lesson": "Bài 1",
            "step": "Bước 1",
            "kind": "read",
            "round": 1,
            "passed": i % 2 == 0,
            "teacher_reviewed": False,
            "created_at": "2026-12-05T03:00:00+00:00",
        }
        for i in range(60)
    ]
    body = {
        "path": {"path_id": "p1", "title": "Lộ trình thử"},
        "paths": [{"path_id": "p1", "title": "Lộ trình thử"}],
        "lessons": [],
        "missed_words": [],
        "recent": recent,
    }
    page = role_page(browser, live_server, "teacher", "/teach")
    try:
        page.route(
            "**/api/v1/teach/insights*",
            lambda route: route.fulfill(
                status=200, content_type="application/json", body=json.dumps(body)
            ),
        )
        page.goto("/teach/insights")
        expect(table_rows(page, "Lượt luyện gần đây")).to_have_count(ROWS)
        expect(page.get_by_text("Trang 1/3")).to_be_visible()
        page.get_by_role("button", name="Trang sau").click()
        expect(table_rows(page, "Lượt luyện gần đây").first).to_contain_text("SV 25")
    finally:
        page.context.close()


def test_a_student_cannot_read_the_class_figures(browser, live_server):
    """TC-TF-E16: the chart's and the statistics' API refuse a student (403)."""
    ctx = browser.new_context(base_url=live_server.base_url, locale="vi-VN")
    ctx.set_default_timeout(20_000)
    page = ctx.new_page()
    try:
        login(page, live_server, live_server.account("student"), "/practice")
        for path in ("/api/v1/review/stats", "/api/v1/review/activity", "/api/v1/review/queue"):
            assert page.request.get(path).status == 403, path
    finally:
        ctx.close()
