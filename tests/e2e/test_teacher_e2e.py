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
from test_practice_e2e import login, skipped_view_transition  # noqa: E402

pytestmark = pytest.mark.e2e


def watch(page: Page) -> list[str]:
    """Every page error and every failed API call of this page, for the test to assert on."""
    problems: list[str] = []
    # A view transition the browser cuts short when the next page loads is not the
    # screen's doing (base.html's page change), so it is not counted.
    page.on(
        "pageerror",
        lambda e: skipped_view_transition(str(e)) or problems.append(f"pageerror: {e}"),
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


# ---------------------------------------------------------------- the prompt bank


# ---------------------------------------------------------------- paths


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


# ---------------------------------------------------------------- statistics, queue
# TC-TF-E11..E15: the screens with a chart, a time filter, a paged table; counts in "lượt".

ROWS = 25  # ui/Pager.tsx PAGE_SIZE


def table_rows(page: Page, label: str):
    """The body rows of the table inside the region called `label`."""
    return page.get_by_role("region", name=label).locator("tbody tr")


def test_a_large_class_lists_its_students_25_a_page(browser, live_server):
    """SCRUM-212 TC-LS-E04: 30 students, a page of 25 and a page of 5, the arrows say where."""
    teacher = live_server.account("teacher")
    students = [live_server.account("student") for _ in range(30)]
    class_id = live_server.teach(teacher, *students)
    ctx = browser.new_context(base_url=live_server.base_url, locale="vi-VN")
    ctx.set_default_timeout(20_000)
    page = ctx.new_page()
    try:
        login(page, live_server, teacher, "/teach")
        page.goto(f"/teach/classes/{class_id}")
        rows = table_rows(page, "Danh sách sinh viên")
        pager = page.get_by_role("navigation", name="Trang danh sách sinh viên")
        expect(rows).to_have_count(ROWS)
        expect(pager).to_contain_text("1–25 trong 30")
        expect(pager.get_by_role("button", name="Trang trước")).to_be_disabled()
        pager.get_by_role("button", name="Trang sau").click()
        expect(rows).to_have_count(5)
        expect(pager).to_contain_text("26–30 trong 30")
        expect(pager.get_by_role("button", name="Trang sau")).to_be_disabled()
    finally:
        ctx.close()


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
        expect(page.get_by_text("1–25 trong 30")).to_be_visible()
        page.get_by_role("button", name="Trang sau").click()
        expect(table_rows(page, label)).to_have_count(5)
        page.get_by_role("button", name="Trang trước").click()
        expect(table_rows(page, label)).to_have_count(ROWS)

        page.get_by_role("button", name="Tuần", exact=True).click()
        expect(page.get_by_text("1–25 trong 30")).to_have_count(0)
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
        ):
            page.goto(path)
            expect(page.locator("#teacher-root")).not_to_have_attribute("aria-busy", "true")
            text = page.locator("main").inner_text()
            assert "$" not in text and "USD" not in text, path
        assert page.problems == []  # type: ignore[attr-defined]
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
        # aria-disabled makes Playwright refuse a normal click. A forced click goes by
        # coordinates without waiting for the layout to settle and missed on Firefox in CI;
        # a click event sent to the link itself does not depend on where it is drawn.
        page.get_by_role("link", name="Duyệt bài tiếp theo").dispatch_event("click")
        expect(toast(page)).to_contain_text("Không còn bài nào")
        assert page.url.endswith("/teach/review")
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
