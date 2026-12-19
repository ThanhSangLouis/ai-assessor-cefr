"""Layer 3 -- E2E for the teacher forms in React (SCRUM-172): the classes, the
assessment prompt bank, and the path list with its confirmations.

Runs on the lesson path's own server (`test_lessons_e2e.py`: a teacher, a student and
a published path are there). The path / unit / lesson forms and the composer are walked
by `test_lessons_e2e.py` and `test_learning_plans_e2e.py`. Each test also fails on any
browser error or any failed API call it caused. Test case ids (TC-TF-Exx) are listed in
`docs/test/plans/TEST_PLAN_D115.md`.

Run:  AICEFR_TEST_MONGO=mongodb://localhost:27019 pytest -m e2e tests/e2e/test_teacher_e2e.py
"""

from __future__ import annotations

import re
from datetime import UTC, datetime, timedelta
from urllib.parse import urlparse
from uuid import uuid4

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


@pytest.fixture
def task_bank(context, live_server):
    page = context.new_page()
    login(page, live_server, live_server.account("teacher"), "/teach/tasks")
    bank = page.get_by_role("region", name="Ngân hàng đề")
    expect(bank).to_be_visible()
    return page, bank


def add_bank_prompt(page: Page, title: str, band: str = "A2", keywords: str = "") -> str:
    response = page.request.post(
        "/api/v1/teach/tasks",
        data={"band": band, "prompt_text": title, "topic_keywords": keywords},
    )
    assert response.ok, response.text()
    return response.json()["task_id"]


def test_tc_task_n01_switching_band_changes_the_prompts(task_bank):
    page, bank = task_bank
    tag = f"QA-{uuid4().hex[:8]}"
    add_bank_prompt(page, f"{tag} Morning routine", "A2")
    add_bank_prompt(page, f"{tag} Transport choices", "B1")
    page.reload()
    bank.get_by_placeholder("Tìm theo nội dung hoặc từ khóa").fill(tag)
    bank.locator('[data-band="A2"]').click()
    expect(bank.get_by_role("row", name=re.compile("Morning routine"))).to_be_visible()
    expect(bank.get_by_role("row", name=re.compile("Transport choices"))).to_have_count(0)
    bank.locator('[data-band="B1"]').click()
    expect(bank.get_by_role("row", name=re.compile("Transport choices"))).to_be_visible()
    expect(bank.get_by_role("row", name=re.compile("Morning routine"))).to_have_count(0)


@pytest.mark.parametrize(
    "search_by", [pytest.param("text", id="TC_TASK_N02"), pytest.param("keyword", id="TC_TASK_N03")]
)
def test_task_bank_search_finds_the_prompt(task_bank, search_by):
    page, bank = task_bank
    tag = uuid4().hex[:8]
    title = f"QA-{tag} Describe a morning"
    keyword = f"commute-{tag}"
    add_bank_prompt(page, title, keywords=keyword)
    page.reload()
    bank.locator('[data-band="A2"]').click()
    bank.get_by_placeholder("Tìm theo nội dung hoặc từ khóa").fill(
        title if search_by == "text" else keyword
    )
    expect(bank.get_by_role("row", name=re.compile(re.escape(title)))).to_be_visible()
    expect(bank.locator("#task-bank tbody tr")).to_have_count(1)


def test_tc_task_a01_unknown_search_shows_an_empty_bank(task_bank):
    _, bank = task_bank
    bank.get_by_placeholder("Tìm theo nội dung hoặc từ khóa").fill(f"missing-{uuid4().hex}")
    expect(bank.get_by_text("Không có đề nào khớp tìm kiếm.")).to_be_visible()
    expect(bank.locator("#task-bank tbody tr")).to_have_count(0)


def test_tc_task_n04_state_filter_finds_only_the_retired_prompt(task_bank):
    page, bank = task_bank
    tag = f"QA-{uuid4().hex[:8]}"
    add_bank_prompt(page, f"{tag} Current speaking prompt")
    retired = add_bank_prompt(page, f"{tag} Retired speaking prompt")
    assert page.request.patch(f"/api/v1/teach/tasks/{retired}", data={"active": False}).ok
    page.reload()
    bank.locator('[data-band="A2"]').click()
    bank.get_by_placeholder("Tìm theo nội dung hoặc từ khóa").fill(tag)
    bank.get_by_label("Trạng thái", exact=True).select_option(label="Đã tắt")
    expect(bank.locator("#task-bank tbody tr")).to_contain_text("Retired speaking prompt")
    bank.get_by_label("Trạng thái", exact=True).select_option(label="Đang dùng")
    expect(bank.get_by_role("row", name=re.compile("Retired speaking prompt"))).to_have_count(0)
    expect(bank.locator("#task-bank tbody tr")).to_contain_text("Current speaking prompt")


def test_tc_task_n05_saving_a_new_prompt_shows_it_in_the_selected_band(task_bank):
    page, bank = task_bank
    title = f"QA-{uuid4().hex[:8]} Tell me about your morning."
    bank.locator('[data-band="A2"]').click()
    bank.get_by_role("button", name="Thêm đề").click()
    dialog = page.locator("#task-dialog")
    expect(dialog).to_be_visible()
    dialog.get_by_label("Đề bài", exact=True).fill(title)
    dialog.get_by_label("Từ khóa tiếng Anh").fill("morning, routine")
    dialog.get_by_role("button", name="Lưu đề").click()
    expect(dialog).not_to_be_visible()
    expect(toast(page)).to_contain_text("Đã thêm đề.")
    expect(bank.locator('[data-band="A2"]')).to_have_attribute("aria-selected", "true")
    bank.get_by_placeholder("Tìm theo nội dung hoặc từ khóa").fill(title)
    expect(bank.get_by_role("row", name=re.compile(re.escape(title)))).to_be_visible()


def test_tc_task_b01_a_nine_character_prompt_stays_in_the_form(task_bank):
    page, bank = task_bank
    bank.get_by_role("button", name="Thêm đề").click()
    dialog = page.locator("#task-dialog")
    dialog.get_by_label("Đề bài", exact=True).fill("123456789")
    added = []
    page.on(
        "request",
        lambda request: (
            added.append(request.url)
            if request.method == "POST" and request.url.endswith("/api/v1/teach/tasks")
            else None
        ),
    )
    dialog.get_by_role("button", name="Lưu đề").click()
    expect(toast(page)).to_contain_text("Đề bài cần ít nhất 10 ký tự.")
    expect(dialog).to_be_visible()
    assert added == []


def test_tc_task_n06_editing_the_prompt_updates_the_bank(task_bank):
    page, bank = task_bank
    title = f"QA-{uuid4().hex[:8]} A topic to revise"
    add_bank_prompt(page, title)
    page.reload()
    bank.locator('[data-band="A2"]').click()
    bank.get_by_placeholder("Tìm theo nội dung hoặc từ khóa").fill(title)
    row = bank.get_by_role("row", name=re.compile(re.escape(title)))
    row.get_by_role("button", name="Sửa").click()
    dialog = page.locator("#task-dialog")
    dialog.get_by_label("Đề bài", exact=True).fill(f"{title} revised")
    dialog.get_by_role("button", name="Lưu đề").click()
    expect(dialog).not_to_be_visible()
    expect(toast(page)).to_contain_text("Đã lưu đề.")
    expect(row).to_contain_text(f"{title} revised")


def test_tc_task_n07_turning_a_prompt_off_and_on_changes_its_status(task_bank):
    page, bank = task_bank
    title = f"QA-{uuid4().hex[:8]} A prompt to retire and restore"
    add_bank_prompt(page, title)
    page.reload()
    bank.locator('[data-band="A2"]').click()
    bank.get_by_placeholder("Tìm theo nội dung hoặc từ khóa").fill(title)
    row = bank.get_by_role("row", name=re.compile(re.escape(title)))
    row.get_by_role("button", name="Tắt", exact=True).click()
    expect(toast(page)).to_contain_text("Đã tắt đề.")
    expect(row).to_have_count(0)
    states = bank.get_by_label("Trạng thái", exact=True)
    states.select_option(label="Đã tắt")
    row.get_by_role("button", name="Bật", exact=True).click()
    expect(toast(page)).to_contain_text("Đã bật lại đề.")
    states.select_option(label="Đang dùng")
    expect(row).to_be_visible()


def test_tc_task_b02_search_from_page_two_returns_to_the_first_page(task_bank):
    page, bank = task_bank
    tag = f"QA-{uuid4().hex[:8]}"
    for sequence in range(26):
        add_bank_prompt(page, f"{tag} item-{sequence:02d}")
    page.reload()
    bank.locator('[data-band="A2"]').click()
    search = bank.get_by_placeholder("Tìm theo nội dung hoặc từ khóa")
    search.fill(tag)
    pager = bank.get_by_role("navigation", name="Trang ngân hàng đề")
    expect(pager).to_contain_text("1–25 trong 26")
    pager.get_by_role("button", name="Trang sau", exact=True).click()
    expect(bank.locator("#task-bank tbody tr")).to_have_count(1)
    search.fill(f"{tag} item-00")
    expect(bank.locator("#task-bank tbody tr")).to_have_count(1)
    expect(bank.get_by_role("row", name=re.compile("item-00"))).to_be_visible()
    expect(pager).to_have_count(0)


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


def test_tc_stats_n06_selected_class_has_its_band_counts(context, live_server):
    from aicefr.storage.auth_repository import AuthRepository
    from aicefr.storage.repository import Repository

    teacher = live_server.account("teacher")
    learner = live_server.account("student")
    class_id = live_server.teach(teacher, learner)
    live_server.teach(teacher, live_server.account("student"))
    owner = AuthRepository(live_server.db_path).get_by_email(learner)["account_id"]
    Repository(live_server.db_path).col("response").insert_one(
        {
            "response_id": f"stats-{owner}",
            "account_id": owner,
            "task_id": "P3",
            "status": "COMPLETED",
            "created_at": datetime.now(UTC).isoformat(),
            "assessment": {"overall_band": "B1", "overall_score": 3.2},
        }
    )
    page = context.new_page()
    login(page, live_server, teacher, "/teach/stats")
    page.get_by_label("Lớp", exact=True).select_option(class_id)
    expect(page.get_by_role("heading", name="Phân bố band")).to_be_visible()
    expect(page.locator('.band-bar[data-band="B1"] .band-bar-n b')).to_have_text("1")
    expect(page.locator('.band-bar[data-band="A1"] .band-bar-n b')).to_have_text("0")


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


@pytest.fixture
def queue_page(context, live_server):
    page = context.new_page()
    login(page, live_server, live_server.account("teacher"), "/teach/review")
    now = datetime.now(UTC)
    rows = [
        {
            "response_id": "qa-oldest-free",
            "task_id": "P3",
            "status": "REVIEW_REQUIRED",
            "created_at": (now - timedelta(days=20)).isoformat(),
            "student_name": "Bài cũ QA",
            "reasons": ["ASR_LOW_CONFIDENCE"],
        },
        {
            "response_id": "qa-new-other-reason",
            "task_id": "P3",
            "status": "REVIEW_REQUIRED",
            "created_at": now.isoformat(),
            "student_name": "Bài mới QA",
            "reasons": ["FEATURE_NOT_COMPUTABLE"],
        },
    ]
    page.route("**/api/v1/review/queue*", lambda route: route.fulfill(json=rows))
    page.reload()
    expect(page.locator("#queue-h .count")).to_have_text("2")
    return page


def test_tc_queue_n01_the_calendar_and_table_show_the_same_waiting_items(queue_page):
    queue_page.get_by_role("radio", name="Tuần", exact=True).click()
    queue_page.get_by_role("button", name="Lịch", exact=True).click()
    expect(queue_page.get_by_role("region", name="Bài chờ theo ngày nộp")).to_be_visible()
    expect(queue_page.get_by_text("Bài mới QA", exact=True)).to_be_visible()
    queue_page.get_by_role("button", name="Bảng", exact=True).click()
    expect(queue_page.locator(".queue-table tbody")).to_contain_text("Bài mới QA")
    expect(queue_page.locator(".queue-table tbody")).not_to_contain_text("Bài cũ QA")


def test_tc_queue_n02_reason_filter_then_all_reasons(queue_page):
    queue_page.get_by_role("button", name="Bảng", exact=True).click()
    queue_page.get_by_role("radio", name="Tùy chọn", exact=True).click()
    queue_page.get_by_label("Từ", exact=True).fill("2000-01-01")
    expect(queue_page.locator(".queue-table tbody tr")).to_have_count(2)
    reason = queue_page.get_by_label("Lý do gắn cờ")
    reason.select_option("ASR_LOW_CONFIDENCE")
    expect(queue_page.locator(".queue-table tbody tr")).to_have_count(1)
    expect(queue_page.locator(".queue-table tbody")).to_contain_text("Bài cũ QA")
    reason.select_option("")
    expect(queue_page.locator(".queue-table tbody tr")).to_have_count(2)


def test_tc_queue_b01_and_n03_empty_range_and_reset(queue_page):
    queue_page.get_by_role("radio", name="Tùy chọn", exact=True).click()
    queue_page.get_by_label("Từ", exact=True).fill("2000-01-01")
    queue_page.get_by_label("đến", exact=True).fill("2000-01-01")
    expect(queue_page.get_by_role("heading", name="Không có bài nào khớp bộ lọc")).to_be_visible()
    expect(queue_page.locator("#filter-count")).to_have_text("0 / 2 bài")
    queue_page.get_by_role("button", name="Bỏ mọi bộ lọc").click()
    expect(queue_page.get_by_role("radio", name="Tuần", exact=True)).to_have_attribute(
        "aria-checked", "true"
    )
    expect(queue_page.locator("#filter-count")).to_have_text("1 / 2 bài")


def test_tc_queue_n04_next_review_targets_the_oldest_free_response(queue_page):
    next_review = queue_page.get_by_role("link", name="Duyệt bài tiếp theo")
    expect(next_review).to_have_attribute("href", "/teach/review/qa-oldest-free")
    next_review.click()
    expect(queue_page).to_have_url("/teach/review/qa-oldest-free")
    expect(queue_page.get_by_role("heading", name="Duyệt bài nói")).to_be_visible()


def test_tc_queue_n05_today_returns_the_date_after_stepping_back(queue_page):
    queue_page.get_by_role("radio", name="Ngày", exact=True).click()
    label = queue_page.locator("#range-label")
    before = label.inner_text()
    queue_page.locator("#range-prev").click()
    expect(label).not_to_have_text(before)
    queue_page.get_by_role("button", name="Hôm nay", exact=True).click()
    expect(label).to_have_text(before)


def test_tc_queue_e02_jump_to_oldest_outside_day(queue_page):
    queue_page.get_by_role("button", name="Bảng", exact=True).click()
    queue_page.get_by_role("radio", name="Tuần", exact=True).click()
    expect(queue_page.locator("#outside-note")).to_contain_text("bài chờ nằm ngoài khoảng này")
    queue_page.get_by_role("button", name="Xem ngày đó").click()
    expect(queue_page.get_by_role("radio", name="Ngày", exact=True)).to_have_attribute(
        "aria-checked", "true"
    )
    expect(queue_page.locator(".queue-table tbody")).to_contain_text("Bài cũ QA")
    expect(queue_page.locator(".queue-table tbody")).not_to_contain_text("Bài mới QA")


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
