"""Layer 3 -- E2E for buying a pack of runs (D053, D075), in a real browser.

A server of its own with payments and the metered channel on, and payOS as
the gateway, its API and payment page a fake HTTP server on this machine
(D135: the in-app sandbox gateway is gone). A learner buys runs the way a
person would -- the "Lượt dùng của tôi" page, the gateway's page, the return page,
the receipt -- and a cancelled payment credits nothing. D075 removed the
institution's plans this layer used to buy.

Test case ids (TC-TL-Exx) are listed in `docs/test/plans/TEST_PLAN_D075.md`.

Run:  pytest -m e2e   (developer machines only; CI skips this layer)
"""

from __future__ import annotations

import json
import os
import re
import subprocess
import sys
import threading
import time
import urllib.request
from collections.abc import Iterator
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from urllib.parse import urlencode

import pytest

pytest.importorskip("playwright.sync_api")

from playwright.sync_api import expect  # noqa: E402
from test_practice_e2e import (  # noqa: E402, F401  (fixtures are used by name)
    LiveServer,
    _free_port,
    browser,
    e2e_store,
    login,
)

pytestmark = pytest.mark.e2e


class FakePayos(BaseHTTPRequestHandler):
    """payOS's API and its payment page, as far as SpeakUp uses them, on 127.0.0.1.

    POST /v2/payment-requests opens a link; GET /v2/payment-requests/{id} reads
    it back; /web/{id} is the page where the payer "transfers".
    """

    links: dict[str, dict] = {}

    def log_message(self, *args) -> None:  # quiet
        pass

    def _send(self, status: int, body: bytes, kind: str = "application/json", **headers) -> None:
        self.send_response(status)
        self.send_header("Content-Type", kind)
        for k, v in headers.items():
            self.send_header(k, v)
        self.end_headers()
        self.wfile.write(body)

    def _ok(self, data: dict) -> None:
        self._send(200, json.dumps({"code": "00", "desc": "success", "data": data}).encode())

    def do_POST(self) -> None:
        length = int(self.headers.get("content-length") or 0)
        sent = json.loads(self.rfile.read(length) or b"{}")
        if self.path == "/v2/payment-requests":
            assert self.headers["x-client-id"] == "client-e2e"
            link_id = f"{len(self.links) + 1:032x}"
            self.links[link_id] = {
                "id": link_id, "orderCode": sent["orderCode"], "amount": sent["amount"],
                "amountPaid": 0, "status": "PENDING", "returnUrl": sent["returnUrl"],
                "cancelUrl": sent["cancelUrl"],
            }  # fmt: skip
            base = f"http://127.0.0.1:{self.server.server_port}"
            return self._ok({"checkoutUrl": f"{base}/web/{link_id}", "paymentLinkId": link_id})
        if self.path.startswith("/web/"):  # /web/{id}/{pay|fail|cancel}: the payer's choice
            _, _, link_id, choice = self.path.split("/")
            link = self.links[link_id]
            if choice == "cancel":  # payOS sends a payer who cancels to the cancel address
                link.update(status="CANCELLED")
                return self._send(303, b"", Location=link["cancelUrl"])
            status = {"pay": "PAID", "fail": "FAILED"}[choice]
            link.update(status=status, amountPaid=link["amount"] if status == "PAID" else 0)
            query = {"code": "00", "id": link_id, "cancel": "false", "status": status,
                     "orderCode": link["orderCode"]}  # fmt: skip
            return self._send(303, b"", Location=f"{link['returnUrl']}?{urlencode(query)}")
        return self._send(404, b"{}")

    def do_GET(self) -> None:
        if self.path.startswith("/v2/payment-requests/"):
            link = self.links.get(self.path.rsplit("/", 1)[1])
            return self._ok(link) if link else self._send(200, b'{"code":"101"}')
        if self.path.startswith("/web/"):
            link = self.links[self.path.split("/")[2]]
            page = (
                f"<!doctype html><meta charset=utf-8><title>payOS</title>"
                f"<h1>Quét mã VietQR</h1><p class=amount>{link['amount']}</p>"
                f"<form method=post action=/web/{link['id']}/pay>"
                f"<button>Đã chuyển khoản</button></form>"
                f"<form method=post action=/web/{link['id']}/fail>"
                f"<button>Giao dịch lỗi</button></form>"
                f"<form method=post action=/web/{link['id']}/cancel>"
                f"<button>Huỷ</button></form>"
            )
            return self._send(200, page.encode(), "text/html; charset=utf-8")
        return self._send(404, b"{}")


def serve(root, **settings: str) -> Iterator[LiveServer]:
    """A server of its own, payments and runs on through a fake payOS, `settings` on top."""
    fake = ThreadingHTTPServer(("127.0.0.1", 0), FakePayos)
    threading.Thread(target=fake.serve_forever, daemon=True).start()
    try:
        yield from _serve(root, fake.server_port, **settings)
    finally:
        fake.shutdown()


def _serve(root, payos_port: int, **settings: str) -> Iterator[LiveServer]:
    db = e2e_store("billing")
    port = _free_port()
    env = {k: v for k, v in os.environ.items() if not k.startswith("AICEFR_")}
    env.update(
        AICEFR_DB=str(db),
        AICEFR_UPLOADS=str(root / "uploads"),
        AICEFR_JOB_MODE="inline",
        # The synthetic scoring artifacts tests/conftest.py points at (W7-S01).
        AICEFR_MODEL_DIR=os.environ["AICEFR_MODEL_DIR"],
        AICEFR_MODEL_PINS=os.environ["AICEFR_MODEL_PINS"],
        AICEFR_LOGIN_RATE="1000",
        AICEFR_BILLING="on",
        AICEFR_METERING="on",
        AICEFR_CREDIT_PACKS="10:49000,30:129000",
        AICEFR_PAYMENT_GATEWAYS="payos",
        AICEFR_PAYMENTS_LIVE="on",
        AICEFR_PAYOS_CLIENT_ID="client-e2e",
        AICEFR_PAYOS_API_KEY="api-key-e2e",
        AICEFR_PAYOS_CHECKSUM_KEY="checksum-e2e",
        AICEFR_PAYOS_API_URL=f"http://127.0.0.1:{payos_port}",
    )
    env.update(settings)
    proc = subprocess.Popen(
        [
            sys.executable,
            "-m",
            "uvicorn",
            "aicefr.api.main:app",
            "--host",
            "127.0.0.1",
            "--port",
            str(port),
            "--log-level",
            "warning",
        ],
        env=env,
        stdout=subprocess.DEVNULL,
        stderr=subprocess.PIPE,
    )
    base = f"http://127.0.0.1:{port}"
    deadline = time.time() + 60
    while time.time() < deadline:
        if proc.poll() is not None:
            raise RuntimeError(f"E2E server exited early: {proc.stderr.read().decode()[-2000:]}")
        try:
            with urllib.request.urlopen(base + "/healthz", timeout=1) as r:
                if r.status == 200:
                    break
        except OSError:
            time.sleep(0.3)
    else:
        proc.terminate()
        raise RuntimeError("E2E server not ready after 60 seconds")
    files = root / "files"
    files.mkdir()
    try:
        yield LiveServer(base, db, files)
    finally:
        proc.terminate()
        proc.wait(timeout=10)


@pytest.fixture(scope="module")
def live_server(tmp_path_factory) -> Iterator[LiveServer]:
    yield from serve(tmp_path_factory.mktemp("e2e-billing"))


@pytest.fixture
def context(browser, live_server):
    ctx = browser.new_context(
        base_url=live_server.base_url,
        locale="vi-VN",
        service_workers="block",  # D088
    )
    ctx.set_default_timeout(20_000)
    yield ctx
    ctx.close()


def runs_page(context, live_server):
    page = context.new_page()
    login(page, live_server, live_server.account("student"), "/credits")
    expect(page.locator("#packs-card")).to_be_visible()
    return page


def test_a_learner_buys_a_pack_and_gets_a_receipt(context, live_server):
    page = runs_page(context, live_server)
    expect(page.locator("#packs-note")).to_have_text("Không hết hạn")
    expect(page.locator(".cr-pack")).to_have_count(2)

    page.locator(".cr-pack", has_text="49.000").locator("[data-runs]").click()

    page.wait_for_url(re.compile(r"/web/[0-9a-f]{32}$"))
    expect(page.locator(".amount")).to_have_text("49000")
    page.get_by_role("button", name="Đã chuyển khoản").click()
    page.wait_for_url(re.compile(r"/billing/return/payos\?"))
    expect(page.get_by_role("heading", name="Thanh toán thành công")).to_be_visible()
    expect(page.locator("#credit-value")).to_have_text("+10 lượt")
    assert page.request.get("/api/v1/me/credits").json()["wallet_runs"] == 10
    page.reload()
    expect(page.get_by_role("heading", name="Thanh toán thành công")).to_be_visible()
    assert page.request.get("/api/v1/me/credits").json()["wallet_runs"] == 10
    page.get_by_role("link", name="Xem biên nhận").click()
    page.wait_for_url(re.compile(r"/receipt$"))
    expect(page.locator(".receipt-lines")).to_contain_text("49.000")
    expect(page.locator(".receipt-note")).to_contain_text("không phải hoá đơn")
    page.locator(".receipt-toolbar").get_by_role("link", name="Lượt dùng của tôi").click()
    page.get_by_role("tab", name="Đơn mua lượt").click()
    expect(page.locator("#panel-orders")).to_contain_text("Đã thanh toán")


def test_a_learner_buys_a_monthly_plan_and_sees_it_running(context, live_server):
    # D114: the plan card React draws on /credits; paying it puts the plan on the wallet.
    page = runs_page(context, live_server)
    expect(page.locator("#plans-card")).to_be_visible()
    expect(page.locator("#plans .cr-plan")).to_have_count(2)

    page.locator("#plans [data-plan='plus']").click()

    page.wait_for_url(re.compile(r"/web/[0-9a-f]{32}$"))
    page.get_by_role("button", name="Đã chuyển khoản").click()
    page.wait_for_url(re.compile(r"/billing/return/payos\?"))
    expect(page.get_by_role("heading", name="Thanh toán thành công")).to_be_visible()

    page.goto(live_server.base_url + "/credits")
    expect(page.locator("#plan-now .cr-now")).to_be_visible()
    expect(page.locator("#plan-now h3")).to_contain_text("Plus")
    expect(page.locator("#plans-note")).to_have_text("Đang dùng")


def test_a_cancelled_payment_credits_nothing(context, live_server):
    page = runs_page(context, live_server)
    page.locator(".cr-pack", has_text="129.000").locator("[data-runs]").click()
    page.wait_for_url(re.compile(r"/web/[0-9a-f]{32}$"))
    link_id = page.url.rsplit("/", 1)[1]

    page.get_by_role("button", name="Huỷ").click()

    # payOS sends a payer who cancels to the cancel address, marked `left=1`.
    page.wait_for_url(re.compile(r"/billing/return/payos\?left=1"))
    expect(page.get_by_role("heading", name="Bạn đã rời trang thanh toán")).to_be_visible()
    expect(page.locator("main")).to_contain_text("Chưa trả gì qua payOS")
    page.goto(f"/billing/return/payos?code=00&id={link_id}&cancel=false&status=PAID")
    expect(page.get_by_role("heading", name="Thanh toán thành công")).to_have_count(0)
    assert page.request.get("/api/v1/me/credits").json()["wallet_runs"] == 0
    page.goto("/credits")
    page.get_by_role("tab", name="Đơn mua lượt").click()
    expect(page.locator("#panel-orders")).not_to_contain_text("129.000")


def test_the_runs_page_fits_a_phone(context, live_server):
    page = runs_page(context, live_server)
    page.set_viewport_size({"width": 390, "height": 844})
    page.reload()
    expect(page.locator(".cr-pack").first).to_be_visible()
    assert page.evaluate("document.documentElement.scrollWidth") <= 390
