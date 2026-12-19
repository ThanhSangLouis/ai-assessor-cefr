"""Layer 3 -- E2E: a run pack paid through payOS, in a real browser (D099).

payOS is a fake HTTP server on this machine (`AICEFR_PAYOS_API_URL`, started
by `test_billing_e2e.serve`): it opens
a payment link, shows a page with a "transferred" button, sends the browser
back the way payOS does and answers the read-back. The application under test
is the real one, with real money switched on. No request reaches payOS.

Test case ids (TC-PG-Exx) are listed in `docs/test/plans/TEST_PLAN_D099.md`.

Run:  pytest -m e2e   (developer machines only; CI skips this layer)
"""

from __future__ import annotations

import re
from collections.abc import Iterator

import pytest

pytest.importorskip("playwright.sync_api")

from playwright.sync_api import expect  # noqa: E402
from test_billing_e2e import serve  # noqa: E402
from test_practice_e2e import LiveServer, browser, login  # noqa: E402, F401

pytestmark = pytest.mark.e2e


@pytest.fixture(scope="module")
def payos_server(tmp_path_factory) -> Iterator[LiveServer]:
    yield from serve(tmp_path_factory.mktemp("e2e-payos"))


def test_a_learner_pays_through_payos_and_gets_a_receipt(browser, payos_server):  # noqa: F811
    """TC-PG-E01: buy -> payOS's page -> the success page -> the receipt -> the runs."""
    ctx = browser.new_context(
        base_url=payos_server.base_url, locale="vi-VN", service_workers="block"
    )
    ctx.set_default_timeout(20_000)
    page = ctx.new_page()
    login(page, payos_server, payos_server.account("student"), "/credits")
    expect(page.locator("#packs-note")).to_have_text("Không hết hạn")
    expect(page.locator(".cr-terms a")).to_have_attribute("href", "/payment-terms")

    page.locator(".cr-pack", has_text="49.000").locator("[data-runs]").click()

    page.wait_for_url(re.compile(r"/web/[0-9a-f]{32}$"))
    expect(page.locator(".amount")).to_have_text("49000")
    page.get_by_role("button", name="Đã chuyển khoản").click()
    page.wait_for_url(re.compile(r"/billing/return/payos\?"))
    expect(page.get_by_role("heading", name="Thanh toán thành công")).to_be_visible()
    expect(page.locator("#credit-value")).to_have_text("+10 lượt")
    page.get_by_role("link", name="Xem biên nhận").click()
    page.wait_for_url(re.compile(r"/receipt$"))
    expect(page.locator(".receipt-lines")).to_contain_text("49.000")
    page.locator(".receipt-toolbar").get_by_role("link", name="Lượt dùng của tôi").click()
    page.get_by_role("tab", name="Đơn mua lượt").click()
    expect(page.locator("#panel-orders")).to_contain_text("Đã thanh toán")
    expect(page.locator("#wallet")).to_contain_text("10")
    ctx.close()
