"""Layer 3 -- E2E: the four billing screens in a real browser.

/credits (buy a pack), payOS's outcomes on the result page (payOS a fake server,
`test_billing_e2e.serve`), the receipt,
and the payment terms. Every page must render without JavaScript errors, and
the phone width must not scroll sideways.

Run:  pytest -m e2e tests/e2e/test_billing_screens_e2e.py
"""

from __future__ import annotations

import re
from collections.abc import Iterator

import pytest

pytest.importorskip("playwright.sync_api")

from playwright.sync_api import expect  # noqa: E402
from test_billing_e2e import serve  # noqa: E402
from test_practice_e2e import browser, login, skipped_view_transition  # noqa: E402, F401

pytestmark = pytest.mark.e2e

PHONE = {"width": 390, "height": 844}


@pytest.fixture(scope="module")
def live_server(tmp_path_factory, request) -> Iterator:
    settings = getattr(request, "param", {})
    yield from serve(tmp_path_factory.mktemp("e2e-billing-screens"), **settings)


@pytest.fixture
def screen(browser, live_server):  # noqa: F811
    """A page of its own, and the list of JavaScript errors it raised."""
    ctx = browser.new_context(
        base_url=live_server.base_url, locale="vi-VN", service_workers="block"
    )
    ctx.set_default_timeout(15_000)
    page = ctx.new_page()
    errors: list[str] = []
    page.on("pageerror", lambda e: errors.append(f"pageerror: {e}"))
    page.on(
        "console",
        lambda m: (
            errors.append(f"console: {m.text}")
            if m.type == "error" and not skipped_view_transition(m.text)
            else None
        ),
    )
    yield page, errors
    ctx.close()


def buy_pack(page, live_server, price: str = "49.000") -> None:
    """Log in as a learner and start buying the pack at `price`; stops on payOS's page."""
    login(page, live_server, live_server.account("student"), "/credits")
    expect(page.locator("#packs-card")).to_be_visible()
    page.locator(".cr-pack", has_text=price).locator("[data-runs]").click()
    page.wait_for_url(re.compile(r"/web/[0-9a-f]{32}$"))


@pytest.mark.parametrize(
    "button, heading, words",
    [
        ("Đã chuyển khoản", "Thanh toán thành công", "+10 lượt"),
        ("Giao dịch lỗi", "Thanh toán không thành công", "Ví lượt không thay đổi"),
        ("Huỷ", "Bạn đã rời trang thanh toán", "Bạn đặt lại được ngay"),
    ],
)
def test_each_payos_outcome_lands_on_its_result_page(screen, live_server, button, heading, words):
    page, errors = screen
    buy_pack(page, live_server)
    page.get_by_role("button", name=button, exact=True).click()
    page.wait_for_url(re.compile(r"/billing/return/payos\?"))
    expect(page.locator("#result-title")).to_contain_text(heading)
    page.set_viewport_size({"width": 320, "height": 800})
    back = page.locator("#wallet-back").bounding_box()
    assert back and back["x"] + back["width"] <= 320
    # A signed-in buyer sees no notice since D135 (it named the sandbox); when one
    # shows (session expired), it sits beside the back link, not under it.
    if page.locator("#notice").count():
        notice = page.locator("#notice").bounding_box()
        assert notice and back["x"] + back["width"] <= notice["x"]
    assert page.evaluate("document.documentElement.scrollWidth <= innerWidth")
    # No placeholder from the template leaks into the page.
    expect(page.locator("main")).not_to_contain_text("{{")
    expect(page.locator("main")).to_contain_text(words)
    if button == "Đã chuyển khoản":
        expect(page.locator("#credit-value")).to_have_text("+10 lượt")
        for width in (901, 1366):
            page.set_viewport_size({"width": width, "height": 860})
            actions = page.locator("#actions").bounding_box()
            support = page.locator("#support").bounding_box()
            art = page.locator("#support-art").bounding_box()
            assert actions and support and art
            assert actions["y"] + actions["height"] <= min(support["y"], art["y"])
    assert errors == [], errors


def test_the_receipt_shows_the_amount_and_fits_a_phone(screen, live_server):
    page, errors = screen
    buy_pack(page, live_server)
    page.get_by_role("button", name="Đã chuyển khoản").click()
    page.wait_for_url(re.compile(r"/billing/return/payos\?"))
    page.get_by_role("link", name="Xem biên nhận").click()
    page.wait_for_url(re.compile(r"/receipt$"))
    expect(page.locator(".receipt-lines")).to_contain_text("49.000")
    expect(page.locator(".receipt-note")).to_contain_text("không phải hoá đơn")
    expect(page.locator("main")).to_have_css("max-width", "none")
    page.set_viewport_size(PHONE)
    expect(page.locator("main")).to_have_css("padding-top", "56px")
    assert page.evaluate("document.documentElement.scrollWidth") <= PHONE["width"]
    assert errors == [], errors


def test_payment_terms_renders_and_fits_a_phone(screen, live_server):
    page, errors = screen
    page.goto("/payment-terms")
    expect(page.get_by_role("heading", level=1)).to_be_visible()
    expect(page.locator("main")).not_to_contain_text("{{")
    page.set_viewport_size(PHONE)
    assert page.evaluate("document.documentElement.scrollWidth") <= PHONE["width"]
    assert errors == [], errors


@pytest.mark.parametrize("live_server", [{"AICEFR_METERING": "off"}], indirect=True)
def test_unmetered_wallet_has_no_checkout_or_ledger(screen, live_server):
    page, errors = screen
    login(page, live_server, live_server.account("student"), "/credits")
    expect(page.locator("#wallet")).to_contain_text("Bản triển khai này không tính lượt")
    expect(page.locator("#history-card")).to_be_hidden()
    expect(page.locator("[data-order]")).to_have_count(0)
    assert errors == [], errors


def test_student_can_read_terms_and_return_to_wallet(screen, live_server):
    page, errors = screen
    login(page, live_server, live_server.account("student"), "/credits")
    page.locator("#packs-card a[href='/payment-terms']").click()
    expect(page.locator(".terms-student")).to_be_visible()
    expect(page.locator("#pending-minutes")).to_have_text(re.compile(r"\d+"))
    expect(page.locator("#passage-runs")).to_have_text(re.compile(r"\d+"))
    page.set_viewport_size(PHONE)
    page.locator("#metering-ok").click()
    # The fixed mobile header must not cover the back link after dismissing the notice.
    header = page.locator(".mobile-topbar").bounding_box()
    back = page.locator(".terms-back").bounding_box()
    assert header and back and back["y"] >= header["y"] + header["height"]
    page.locator(".terms-back").click()
    expect(page.locator("#packs-card")).to_be_visible()
    assert errors == [], errors


def test_wallet_history_pages_and_resets_on_period_change(screen, live_server):
    page, errors = screen
    entry = {
        "action": "assessment",
        "state": "committed",
        "created_at": "2026-12-12T01:00:00Z",
        "charged_runs": 1,
        "held_runs": 1,
    }

    def history(route):
        url = route.request.url
        if "from=" in url:
            body = {"items": [], "total": 0}
        elif "offset=10" in url:
            body = {"items": [entry], "total": 11}
        else:
            body = {"items": [entry] * 10, "total": 11}
        route.fulfill(json=body)

    login(page, live_server, live_server.account("student"), "/practice")
    # Leaving /practice while its lazy screen still loads makes Firefox report the
    # aborted import as a page error, so let that load finish first.
    page.wait_for_load_state("networkidle")
    page.route("**/api/v1/me/credits/history?*", history)
    page.goto("/credits")
    rows = page.locator("#panel-ledger .cr-row")
    expect(rows).to_have_count(10)
    page.get_by_role("button", name="Trang sau").click()
    expect(rows).to_have_count(1)
    with page.expect_request(
        lambda req: "from=" in req.url and "/credits/history?" in req.url
    ) as filtered:
        page.get_by_role("button", name="Hôm nay", exact=True).click()
    assert "offset=0" in filtered.value.url
    expect(page.locator("#panel-ledger")).to_contain_text("Không có mục nào trong khoảng này.")
    assert errors == [], errors
