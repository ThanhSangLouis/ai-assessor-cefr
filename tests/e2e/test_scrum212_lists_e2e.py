# ruff: noqa: F811
"""SCRUM-212: the student's lists in a real browser, a page at a time, filtered by day.

"Lượt dùng của tôi" (runs spent, drawn by credits.js) and "Bài của tôi" (responses, the
React screen): ten rows a page, Trang sau / Trang trước, and the periods Tất cả,
Hôm nay, Tuần này, Tháng này, Tuỳ chọn. Rows are written to the server's own
database: twelve today and one on 1 November 2026.
"""

from __future__ import annotations

from collections.abc import Iterator
from datetime import UTC, datetime

import pytest

pytest.importorskip("playwright.sync_api")

from playwright.sync_api import expect  # noqa: E402
from test_billing_e2e import serve  # noqa: E402
from test_practice_e2e import LiveServer, browser, login  # noqa: E402, F401  (fixtures by name)

pytestmark = pytest.mark.e2e

OLD = "2026-11-01T03:00:00+00:00"  # 10:00 on 1 November in Vietnam


@pytest.fixture(scope="module")
def live_server(tmp_path_factory) -> Iterator[LiveServer]:
    yield from serve(tmp_path_factory.mktemp("e2e-lists"))


@pytest.fixture
def context(browser, live_server):
    ctx = browser.new_context(
        base_url=live_server.base_url, locale="vi-VN", service_workers="block"
    )
    ctx.set_default_timeout(20_000)
    yield ctx
    ctx.close()


def owner_of(server: LiveServer, email: str) -> str:
    from aicefr.storage.auth_repository import AuthRepository

    return AuthRepository(server.db_path).get_by_email(email)["account_id"]


def spend_runs(server: LiveServer, email: str) -> None:
    from aicefr.storage.metering_repository import MeteredAction, MeteringRepository

    ledger = MeteringRepository(server.db_path)
    owner = owner_of(server, email)
    ledger.grant(owner, 100_000, "admin", f"seed-{owner}", None)
    for i in range(13):
        ledger.hold(owner, MeteredAction.ASSESSMENT, f"run-{owner}-{i}", 1000)
    ledger.col("run_ledger").update_one(
        {"charge_key": f"run-{owner}-0"}, {"$set": {"created_at": OLD}}
    )


def submit_responses(server: LiveServer, email: str, count: int = 13) -> list[str]:
    from aicefr.storage.repository import Repository

    owner = owner_of(server, email)
    now = datetime.now(UTC).isoformat(timespec="seconds")
    rows = [
        {
            "response_id": f"R{owner[:6]}{i:02d}",
            "account_id": owner,
            "task_id": "P3",
            "status": "COMPLETED",
            "overall_score": 3.0,
            "overall_band": "B1",
            "teacher_verified": False,
            "created_at": OLD if i == 0 else now,
        }
        for i in range(count)
    ]
    Repository(server.db_path).col("response").insert_many(rows)
    return [row["response_id"] for row in rows]


def pick_custom(page, scope, first: str, last: str) -> None:
    scope.get_by_role("button", name="Tuỳ chọn", exact=True).click()
    scope.get_by_label("Từ ngày").fill(first)
    scope.get_by_label("Đến ngày").fill(last)


def test_runs_spent_come_ten_a_page_and_filter_by_day(context, live_server):
    email = live_server.account("student")
    spend_runs(live_server, email)
    page = context.new_page()
    login(page, live_server, email, "/credits")
    panel = page.locator("#panel-ledger")
    filters = page.locator("#history-filter")
    expect(panel.locator(".cr-row")).to_have_count(10)
    expect(panel.locator(".lf-pager")).to_contain_text("1–10 trong 13")

    panel.get_by_role("button", name="Trang sau").click()
    expect(panel.locator(".cr-row")).to_have_count(3)
    expect(panel.locator(".lf-pager")).to_contain_text("11–13 trong 13")

    filters.get_by_role("button", name="Hôm nay", exact=True).click()
    expect(panel.locator(".lf-pager")).to_contain_text("1–10 trong 12")
    expect(filters.get_by_role("button", name="Hôm nay", exact=True)).to_have_attribute(
        "aria-pressed", "true"
    )

    pick_custom(page, filters, "2026-11-01", "2026-11-01")
    expect(panel.locator(".cr-row")).to_have_count(1)
    expect(panel.locator(".lf-pager")).to_have_count(0)

    pick_custom(page, filters, "2026-11-02", "2026-11-01")
    expect(filters.get_by_role("alert")).to_contain_text("Ngày bắt đầu phải trước")
    expect(panel.locator(".cr-row")).to_have_count(1)  # the last good range stays

    pick_custom(page, filters, "2026-10-01", "2026-10-31")
    expect(panel).to_contain_text("Không có mục nào trong khoảng này")


def test_responses_come_ten_a_page_and_filter_by_day(context, live_server):
    email = live_server.account("student")
    submit_responses(live_server, email)
    page = context.new_page()
    login(page, live_server, email, "/my-responses")
    expect(page.locator("#list-count")).to_have_text("13 bài nói")
    expect(page.locator(".lf-pager")).to_contain_text("1–10 trong 13")

    page.get_by_role("button", name="Trang sau").click()
    expect(page.locator(".lf-pager")).to_contain_text("11–13 trong 13")

    page.get_by_role("button", name="Hôm nay", exact=True).click()
    expect(page.locator("#list-count")).to_have_text("12 bài nói")
    expect(page.locator(".lf-pager")).to_contain_text("1–10 trong 12")

    pick_custom(page, page.locator(".lf-bar"), "2026-11-01", "2026-11-01")
    expect(page.locator("#list-count")).to_have_text("1 bài nói")
    expect(page.locator(".lf-pager")).to_have_count(0)

    pick_custom(page, page.locator(".lf-bar"), "2026-10-01", "2026-10-31")
    expect(page.locator("#list")).to_contain_text("Không có bài nào trong khoảng này")


def test_tc_history_b01_a_new_learner_sees_the_empty_history(context, live_server):
    page = context.new_page()
    login(page, live_server, live_server.account("student"), "/my-responses")
    expect(page.get_by_role("heading", name="Bạn chưa nộp bài nói nào")).to_be_visible()
    expect(page.get_by_role("link", name="Nộp bài đầu tiên")).to_be_visible()


@pytest.mark.parametrize(
    ("label", "path"),
    [
        pytest.param("Nộp bài đầu tiên", "/", id="TC_HISTORY_N02"),
        pytest.param("Học theo lộ trình trước", "/practice", id="TC_HISTORY_N03"),
    ],
)
def test_empty_history_links_open_the_right_page(context, live_server, label, path):
    page = context.new_page()
    login(page, live_server, live_server.account("student"), "/my-responses")
    page.get_by_role("link", name=label, exact=True).click()
    expect(page).to_have_url(live_server.url(path))


def test_tc_history_n04_a_history_row_opens_its_own_report(context, live_server):
    email = live_server.account("student")
    first, other = submit_responses(live_server, email, count=2)
    page = context.new_page()
    login(page, live_server, email, "/my-responses")
    chosen = page.locator("#list .rs-row").filter(has_text=first)
    expect(chosen).to_have_count(1)
    expect(page.locator("#list .rs-row").filter(has_text=other)).to_have_count(1)
    chosen.get_by_role("link", name="Báo cáo").click()
    expect(page).to_have_url(live_server.url(f"/responses/{first}"))


def test_tc_history_n05_history_groups_the_submissions_by_day(context, live_server):
    email = live_server.account("student")
    older, first, second = submit_responses(live_server, email, count=3)
    page = context.new_page()
    login(page, live_server, email, "/my-responses")
    groups = page.locator("#list .rs-day")
    expect(groups).to_have_count(2)
    expect(groups.nth(0)).to_contain_text("2 bài")
    expect(groups.nth(1)).to_contain_text("1 bài")
    expect(page.locator("#list .rs-row").nth(2)).to_contain_text(older)
    for rid in (first, second):
        expect(page.locator("#list .rs-row").filter(has_text=rid)).to_have_count(1)


def test_tc_history_b02_an_eleventh_submission_goes_to_the_next_page(context, live_server):
    email = live_server.account("student")
    older, *_ = submit_responses(live_server, email, count=11)
    page = context.new_page()
    login(page, live_server, email, "/my-responses")
    rows = page.locator("#list .rs-row")
    expect(rows).to_have_count(10)
    expect(rows.filter(has_text=older)).to_have_count(0)
    page.get_by_role("button", name="Trang sau").click()
    expect(rows).to_have_count(1)
    expect(rows.first).to_contain_text(older)


def test_tc_history_a01_empty_date_filter_can_be_cleared(context, live_server):
    email = live_server.account("student")
    submit_responses(live_server, email, count=2)
    page = context.new_page()
    login(page, live_server, email, "/my-responses")
    expect(page.locator("#list .rs-row")).to_have_count(2)
    pick_custom(page, page.locator(".lf-bar"), "2026-10-01", "2026-10-31")
    expect(page.get_by_role("heading", name="Không có bài nào trong khoảng này")).to_be_visible()
    page.get_by_role("link", name="Xem tất cả", exact=True).click()
    expect(page.locator("#list .rs-row")).to_have_count(2)


def test_tc_history_n07_history_shows_only_the_signed_in_learners_rows(context, live_server):
    other = live_server.account("student")
    submit_responses(live_server, other, count=2)
    page = context.new_page()
    login(page, live_server, live_server.account("student"), "/my-responses")
    expect(page.get_by_role("heading", name="Bạn chưa nộp bài nói nào")).to_be_visible()
    expect(page.locator("#list .rs-row")).to_have_count(0)


@pytest.fixture
def scored_progress(context, live_server):
    from aicefr.storage.repository import Repository

    email = live_server.account("student")
    response_ids = submit_responses(live_server, email, count=11)
    Repository(live_server.db_path).col("response").update_many(
        {"response_id": {"$in": response_ids}},
        {
            "$set": {
                "assessment": {"overall_score": 3.0, "overall_band": "B1"},
                "audio_quality": {"qc_status": "PASS"},
            }
        },
    )
    page = context.new_page()
    login(page, live_server, email, "/my-progress")
    return page, response_ids[0]


def test_tc_progress_b01_no_scores_hides_the_scored_rows(context, live_server):
    page = context.new_page()
    login(page, live_server, live_server.account("student"), "/my-progress")
    expect(page.get_by_role("heading", name="Chưa có bài nào được chấm")).to_be_visible()
    expect(page.locator("#progress-rows")).to_be_hidden()


def test_tc_progress_b02_and_n01_level_requires_three_distinct_prompts(context, live_server):
    from aicefr.storage.repository import Repository

    email = live_server.account("student")
    responses = Repository(live_server.db_path).col("response")
    rows = [
        {
            "response_id": f"qa-level-{email}-{i}",
            "account_id": owner_of(live_server, email),
            "task_id": f"P{i + 3}",
            "status": "COMPLETED",
            "created_at": datetime.now(UTC).isoformat(),
            "assessment": {"overall_score": 3.2, "overall_band": "B1"},
            "audio_quality": {"qc_status": "PASS"},
        }
        for i in range(3)
    ]
    responses.insert_many(rows[:2])
    page = context.new_page()
    login(page, live_server, email, "/my-progress")
    level = page.locator("#current-level")
    expect(level.get_by_role("img", name="Đã có 2 trên 3 đề")).to_be_visible()
    expect(level).not_to_have_attribute("data-band", "B1")

    responses.insert_one(rows[2])
    page.reload()
    expect(level).to_have_attribute("data-band", "B1")
    expect(level).to_contain_text("Trung bình 3 bài gần nhất")


def test_tc_progress_n02_and_b03_newer_scores_come_before_the_oldest(scored_progress):
    page, oldest = scored_progress
    results = page.locator("#progress-rows")
    rows = results.locator(".rs-row")
    expect(rows).to_have_count(10)
    expect(results.locator(f'a[href="/responses/{oldest}"]')).to_have_count(0)
    results.get_by_role("button", name="Trang sau").click()
    expect(rows).to_have_count(1)
    expect(rows.get_by_role("link", name="Báo cáo")).to_have_attribute(
        "href", f"/responses/{oldest}"
    )


def test_tc_progress_n03_and_n04_filter_then_open_the_selected_report(scored_progress):
    page, oldest = scored_progress
    results = page.locator("#progress-rows")
    results.get_by_role("button", name="Trang sau").click()
    pick_custom(page, results, "2026-11-01", "2026-11-01")
    expect(results.locator(".rs-row")).to_have_count(1)
    expect(results.get_by_role("button", name="Trang trước")).to_have_count(0)
    results.get_by_role("link", name="Báo cáo").click()
    expect(page).to_have_url(f"/responses/{oldest}")


def test_tc_progress_a01_empty_date_range_keeps_the_progress_summary(scored_progress):
    page, _ = scored_progress
    results = page.locator("#progress-rows")
    pick_custom(page, results, "2026-10-01", "2026-10-01")
    expect(results.get_by_text("Không có bài nào trong khoảng này")).to_be_visible()
    expect(page.locator("#progress-panel")).to_contain_text("Bài đã có điểm")


def test_the_filter_fits_a_phone(context, live_server):
    email = live_server.account("student")
    spend_runs(live_server, email)
    page = context.new_page()
    page.set_viewport_size({"width": 375, "height": 812})
    login(page, live_server, email, "/credits")
    expect(page.locator("#panel-ledger .lf-pager")).to_be_visible()
    wide = page.evaluate("document.documentElement.scrollWidth > window.innerWidth")
    assert not wide, "the page scrolls sideways on a phone"
