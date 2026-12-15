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


def submit_responses(server: LiveServer, email: str) -> None:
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
        for i in range(13)
    ]
    Repository(server.db_path).col("response").insert_many(rows)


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


def test_the_filter_fits_a_phone(context, live_server):
    email = live_server.account("student")
    spend_runs(live_server, email)
    page = context.new_page()
    page.set_viewport_size({"width": 375, "height": 812})
    login(page, live_server, email, "/credits")
    expect(page.locator("#panel-ledger .lf-pager")).to_be_visible()
    wide = page.evaluate("document.documentElement.scrollWidth > window.innerWidth")
    assert not wide, "the page scrolls sideways on a phone"
