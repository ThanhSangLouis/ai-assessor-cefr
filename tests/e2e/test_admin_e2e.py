"""Layer 3 -- E2E for everything an administrator can do (D115, the React admin screen).

Every page an administrator reaches from the sidebar, and every action of the seven
admin tabs, walked in a real browser against a real server: the row menu, the bulk
bar, the account drawer (profile, role, runs, erase, delete),
prices, orders, the language-model tab and the operations tab. Each test also fails
on any browser error or any failed API call it caused, so a feature that "looks fine"
but logs an error is caught too. Test case ids (TC-AD-Exx) are listed in
`docs/test/plans/TEST_PLAN_D115.md`.

The server here counts runs (AICEFR_METERING=1) and sells run packs in test mode
(AICEFR_BILLING=on), as production does, so granting runs and the orders tab have
something to act on. It is a server of its own: the shared one in
test_practice_e2e.py runs without metering.

Run:  AICEFR_TEST_MONGO=mongodb://localhost:27019 pytest -m e2e tests/e2e/test_admin_e2e.py
"""

from __future__ import annotations

import itertools
import os
import re
import subprocess
import sys
import threading
import time
import urllib.request
from collections.abc import Iterator
from dataclasses import dataclass, field
from http.server import ThreadingHTTPServer
from pathlib import Path
from urllib.parse import parse_qs, urlparse

import pytest

pytest.importorskip("playwright.sync_api")

from dbutil import email_of  # noqa: E402
from playwright.sync_api import Page, expect  # noqa: E402
from test_billing_e2e import FakePayos  # noqa: E402
from test_practice_e2e import (  # noqa: E402, F401  (fixtures are used by name)
    COH_TEXT,
    PASSWORD,
    _free_port,
    browser,
    e2e_store,
    skipped_view_transition,
)

pytestmark = pytest.mark.e2e

_counter = itertools.count(1)

# The pages an administrator reaches from the sidebar and the account menu.
# /docs is FastAPI's own Swagger page, not the app's.
SKIP_PAGES = {"/docs", "/logout"}


# ---------------------------------------------------------------- server and browser


@dataclass
class AdminServer:
    base_url: str
    db_path: str

    def account(self, role: str = "student", tag: str = "") -> str:
        """A fresh account for one test; `tag` groups the accounts a test searches for."""
        from aicefr.storage.auth_repository import AuthRepository, Role

        email = email_of(f"AD{tag}-{role[:2].upper()}-{next(_counter):03d}")
        AuthRepository(self.db_path).create_account(email, PASSWORD, Role(role))
        return email


@pytest.fixture(scope="module")
def admin_server(tmp_path_factory) -> Iterator[AdminServer]:
    root = tmp_path_factory.mktemp("e2e-admin")
    db = e2e_store("admin")
    payos = ThreadingHTTPServer(("127.0.0.1", 0), FakePayos)  # D135: payOS is the only gateway
    threading.Thread(target=payos.serve_forever, daemon=True).start()
    port = _free_port()
    env = {k: v for k, v in os.environ.items() if not k.startswith("AICEFR_")}
    env.update(
        AICEFR_DB=str(db),
        AICEFR_UPLOADS=str(root / "uploads"),
        AICEFR_JOB_MODE="inline",
        AICEFR_MODEL_DIR=os.environ["AICEFR_MODEL_DIR"],
        AICEFR_MODEL_PINS=os.environ["AICEFR_MODEL_PINS"],
        AICEFR_FAKE_TRANSCRIPT=COH_TEXT,
        AICEFR_LOGIN_RATE="1000",
        AICEFR_METERING="1",
        AICEFR_BILLING="on",
        AICEFR_PAYMENT_GATEWAYS="payos",
        AICEFR_PAYMENTS_LIVE="on",
        AICEFR_PAYOS_CLIENT_ID="client-e2e",
        AICEFR_PAYOS_API_KEY="api-key-e2e",
        AICEFR_PAYOS_CHECKSUM_KEY="checksum-e2e",
        AICEFR_PAYOS_API_URL=f"http://127.0.0.1:{payos.server_port}",
    )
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
    try:
        yield AdminServer(base, db)
    finally:
        proc.terminate()
        proc.wait(timeout=10)
        payos.shutdown()


@dataclass
class Problems:
    """Browser errors and failed API calls seen while a test ran."""

    seen: list[str] = field(default_factory=list)
    # Answers a test provokes on purpose (a refused grant, a 404 preview...).
    allowed: set[tuple[str, int]] = field(default_factory=set)

    def watch(self, page: Page) -> None:
        page.on("pageerror", lambda e: self.seen.append(f"pageerror: {e}"))
        # Chrome also logs every failed request as "Failed to load resource"; the
        # response check below judges those, with the answers a test allows.
        page.on(
            "console",
            lambda m: (
                m.type == "error"
                and not m.text.startswith("Failed to load resource")
                and not skipped_view_transition(m.text)
                and self.seen.append(f"console: {m.text}")
            ),
        )

        def on_response(r) -> None:
            path = urlparse(r.url).path
            if (
                r.status >= 400
                and path.startswith("/api/")
                and (path, r.status) not in self.allowed
            ):
                self.seen.append(f"{r.request.method} {path} -> {r.status}")

        page.on("response", on_response)


@pytest.fixture
def page(browser, admin_server) -> Iterator[Page]:  # noqa: F811  (the imported fixture)
    """An administrator signed in on /admin. The test fails on any error the page logged."""
    ctx = browser.new_context(
        base_url=admin_server.base_url,
        locale="vi-VN",
        service_workers="block",
        accept_downloads=True,
    )
    ctx.set_default_timeout(15_000)
    p = ctx.new_page()
    problems = Problems()
    problems.watch(p)
    p.problems = problems  # type: ignore[attr-defined]
    p.admin_email = admin_server.account("admin")  # type: ignore[attr-defined]
    p.goto("/login?next=/admin/accounts")
    p.get_by_label("Email", exact=True).fill(p.admin_email)  # type: ignore[attr-defined]
    p.get_by_label("Mật khẩu", exact=True).fill(PASSWORD)
    p.get_by_role("button", name="Đăng nhập", exact=True).click()
    p.wait_for_url(lambda url: urlparse(url).path == "/admin/accounts")
    expect(p.locator("#accounts-body tr").first).to_be_visible()
    yield p
    seen = problems.seen
    ctx.close()
    assert not seen, "lỗi trên trình duyệt hoặc API thất bại:\n" + "\n".join(seen)


# ---------------------------------------------------------------- helpers


def confirm(page: Page, ok: str) -> None:
    page.locator("dialog.confirm-sheet").get_by_role("button", name=ok, exact=True).click()
    expect(page.locator("dialog.confirm-sheet")).to_be_hidden()


def toast(page: Page, text: str) -> None:
    expect(page.locator("#toast-region .toast").filter(has_text=text).first).to_be_visible()


def find(page: Page, query: str) -> None:
    """Search the accounts list. Reloads first: accounts the test made after the page
    loaded are on the server, not in the list the page already holds."""
    page.reload()
    expect(page.locator("#accounts-body tr").first).to_be_visible()
    page.get_by_label("Tìm theo tên, email hoặc mã").fill(query)


def row(page: Page, email: str):
    return page.locator("#accounts-body tr").filter(has_text=email)


def menu(page: Page, email: str, item: str) -> None:
    page.get_by_role("button", name=f"Thao tác với {email}").click()
    page.get_by_role("menuitem", name=item).click()


def area_link(page: Page, key: str):
    """The sidebar entry of one admin area (the six areas live under "Quản trị")."""
    href = "/admin" if key == "overview" else f"/admin/{key}"
    return page.locator(f'#app-sidebar a[data-admin-tab][href="{href}"]')


def expect_area(page: Page, name: str, key: str) -> None:
    expect(area_link(page, key)).to_have_attribute("aria-current", "page")
    expect(page.locator("#app-sidebar a[data-admin-tab][aria-current]")).to_have_count(1)
    expect(page.locator("#admin-root h1")).to_have_text(name)
    expect(page.locator(f"#panel-{key}")).to_be_visible()


AREAS = (
    ("Tổng quan", "overview"),
    ("Tài khoản", "accounts"),
    ("Đơn hàng", "orders"),
    ("AI viết lại", "ai"),
    ("Mô hình", "models"),
    ("Cấu hình", "config"),
)

# Fields, rows and controls whose right edge passes the inner edge of the card or the
# group (fieldset) they sit in. Tables that scroll in their own box are left out.
LEAVES_ITS_FRAME = """(() => {
  const out = [];
  const scrolls = el => {
    for (let p = el.parentElement; p && p !== document.body; p = p.parentElement)
      if (/(auto|scroll)/.test(getComputedStyle(p).overflowX)) return true;
    return false;
  };
  const picked = 'input, button, select, .unit-input, .adm-select, li, .adm-price-field';
  for (const el of document.querySelectorAll(`#admin-root :is(${picked})`)) {
    const r = el.getBoundingClientRect();
    if (!r.width || scrolls(el) || el.closest('.visually-hidden, [hidden], .adm-bars')) continue;
    const frame = el.parentElement.closest('fieldset, .adm-card');
    if (!frame) continue;
    const f = frame.getBoundingClientRect(), s = getComputedStyle(frame);
    const right = f.right - parseFloat(s.borderRightWidth) - parseFloat(s.paddingRight);
    if (r.right > right + 1) {
      out.push((el.id || el.className || el.tagName) + ' +' + Math.round(r.right - right));
    }
  }
  return out;
})()"""


def open_tab(page: Page, name: str, key: str) -> None:
    link = area_link(page, key)
    expect(link).to_have_text(name)
    link.click()
    expect_area(page, name, key)
    expected = "/admin" if key == "overview" else f"/admin/{key}"
    assert page.evaluate("location.pathname") == expected


# ---------------------------------------------------------------- every page


def test_every_page_an_administrator_reaches_loads_without_errors(page):
    """TC-AD-E01: every sidebar and account-menu link answers 200, renders, logs nothing."""
    links = page.evaluate(
        """[...document.querySelectorAll('aside a[href^="/"], .site-header a[href^="/"]')]
             .map(a => new URL(a.href).pathname)"""
    )
    paths = sorted({p for p in links if p not in SKIP_PAGES} | {"/admin", "/account"})
    assert {"/admin", "/teach/review", "/teach"} <= set(paths), paths
    print("trang đã quét:", " ".join(paths))
    for path in paths:
        response = page.goto(path)
        assert response is not None and response.status == 200, path
        page.wait_for_load_state("networkidle")
        expect(page.locator("main")).to_be_visible()
        assert page.locator("main").inner_text().strip(), f"{path} hiện trang trống"
        assert page.evaluate("document.scrollingElement.scrollWidth <= window.innerWidth + 1"), (
            f"{path} cuộn ngang"
        )


def test_every_admin_tab_loads_its_data(page):
    """TC-AD-E02: the six sidebar areas open at /admin/<area> without a page load and fill
    their panel without an error."""
    tabs = [
        ("Mô hình", "models", ".models-table tbody tr"),
        ("Cấu hình", "config", "#cfg-min_duration_s"),
        ("Đơn hàng", "orders", "#panel-orders .adm-stat"),
        ("AI viết lại", "ai", "#panel-ai .adm-gauge"),
        ("Tổng quan", "overview", "#stats-body .adm-stat"),
        ("Tài khoản", "accounts", "#accounts-body tr"),
    ]
    for name, key, ready in tabs:
        open_tab(page, name, key)
        expect(page.locator(ready).first).to_be_visible()
        expect(page.locator(f"#panel-{key} .adm-error")).to_have_count(0)
    # The config area holds two cards, both loaded; the Google sign-in card is gone.
    open_tab(page, "Cấu hình", "config")
    for card in ("#config-body", "#prices"):
        expect(page.locator(f"{card} .skeleton")).to_have_count(0)
    expect(page.locator("#google-setup")).to_have_count(0)
    # The areas are sidebar links, not a tab bar; the page names the open one.
    expect(page.get_by_role("tab")).to_have_count(0)
    expect(page).to_have_title("Cấu hình · Quản trị · SpeakUp")
    # Moving between areas keeps the page (no reload), and a reload keeps the area.
    page.evaluate("window.__same_page = true")
    open_tab(page, "Đơn hàng", "orders")
    assert page.evaluate("window.__same_page === true")
    page.reload()
    expect_area(page, "Đơn hàng", "orders")


def test_each_tab_has_its_own_address_and_the_back_button_follows(page):
    """TC-AD-E16: /admin/<area> opens that area; back and forward step through the areas
    opened; an old #hash link lands on its area under the new address."""
    page.goto("/admin/config")
    expect_area(page, "Cấu hình", "config")
    expect(page.locator("#cfg-min_duration_s")).to_be_visible()
    open_tab(page, "Tổng quan", "overview")
    page.go_back()
    expect_area(page, "Cấu hình", "config")
    assert page.evaluate("location.pathname") == "/admin/config"
    page.go_forward()
    expect_area(page, "Tổng quan", "overview")

    # Erasing moved into the account sheet: the old tab's links land on Tài khoản.
    page.goto("/admin#erase")
    expect_area(page, "Tài khoản", "accounts")
    assert page.evaluate("location.pathname + location.hash") == "/admin/accounts"
    page.goto("/admin/erasure")
    expect_area(page, "Tài khoản", "accounts")
    assert page.evaluate("location.pathname") == "/admin/accounts"


# ---------------------------------------------------------------- accounts


def test_creating_accounts_checks_what_was_typed(page):
    """TC-AD-E03: nothing typed is refused; emails become tags, once each; Huỷ closes the sheet."""
    page.get_by_role("button", name="Thêm tài khoản").click()
    sheet = page.locator("#acc-create-dialog")
    expect(sheet).to_be_visible()
    box = sheet.get_by_label("Email", exact=True)
    expect(box).to_be_focused()
    sheet.get_by_role("button", name="Tạo tài khoản").click()
    toast(page, "Hãy nhập ít nhất một email.")

    # A space or a comma closes an address: it leaves the box and becomes a tag.
    box.fill("a@x.vn, B@x.vn a@x.vn ")
    tags = sheet.locator(".adm-tag")
    expect(tags).to_have_text(["a@x.vn", "b@x.vn"])
    expect(box).to_have_value("")
    expect(page.locator("#acc-preview")).to_have_text("Sẽ tạo 2 tài khoản")
    # An address still in the box counts; what is not an email stops the form.
    box.fill("c@x.vn")
    expect(page.locator("#acc-preview")).to_have_text("Sẽ tạo 3 tài khoản")
    box.fill("khong-phai")
    sheet.get_by_role("button", name="Tạo tài khoản").click()
    toast(page, '"khong-phai" chưa phải email.')
    expect(sheet).to_be_visible()

    # Backspace in the empty box takes the last tag back; the cross removes one by name.
    box.fill("")
    box.press("Backspace")
    expect(tags).to_have_text(["a@x.vn"])
    sheet.get_by_role("button", name="Bỏ a@x.vn").click()
    expect(tags).to_have_count(0)
    expect(page.locator("#acc-preview")).to_have_text("")
    sheet.get_by_role("button", name="Huỷ").click()
    expect(sheet).to_be_hidden()


def test_the_row_menu_resets_signs_out_disables_and_enables(page, admin_server):
    """TC-AD-E04: each action of a row's menu asks first, then changes the row."""
    who = admin_server.account("teacher")
    find(page, who)
    expect(row(page, who)).to_have_count(1)

    menu(page, who, "Cấp mật khẩu tạm")
    confirm(page, "Cấp mật khẩu tạm")
    expect(page.locator(".slip").filter(has_text=who)).to_be_visible()
    expect(row(page, who)).to_contain_text("Chờ đổi mật khẩu tạm")
    page.get_by_role("button", name="Ẩn phiếu").click()
    confirm(page, "Ẩn phiếu")
    expect(page.locator("#slips")).to_be_hidden()

    menu(page, who, "Đăng xuất mọi thiết bị")
    confirm(page, "Đăng xuất")
    toast(page, "Đã đăng xuất")

    menu(page, who, "Tắt tài khoản")
    confirm(page, "Tắt tài khoản")
    expect(row(page, who)).to_contain_text("Đã tắt")
    menu(page, who, "Bật lại tài khoản")
    expect(row(page, who)).to_contain_text("Đang dùng")


def test_tc_op_n02_disabling_an_account_ends_its_session_until_it_is_enabled(page, admin_server):
    who = admin_server.account("student")
    with page.context.browser.new_context(base_url=admin_server.base_url) as user:
        credentials = {"email": who, "password": PASSWORD}
        assert user.request.post("/api/v1/auth/login", data=credentials).ok
        assert user.request.get("/api/v1/me").ok
        find(page, who)
        menu(page, who, "Tắt tài khoản")
        confirm(page, "Tắt tài khoản")
        expect(row(page, who)).to_contain_text("Đã tắt")
        assert user.request.get("/api/v1/me").status == 401

        menu(page, who, "Bật lại tài khoản")
        expect(row(page, who)).to_contain_text("Đang dùng")
        assert user.request.post("/api/v1/auth/login", data=credentials).ok
        assert user.request.get("/api/v1/me").ok


def test_the_bulk_bar_acts_on_every_ticked_account(page, admin_server):
    """TC-AD-E05: tick two rows, then disable, enable, change role and download them."""
    tag = f"B{next(_counter)}"
    a, b = admin_server.account("student", tag), admin_server.account("student", tag)
    find(page, f"ad{tag.lower()}-")
    expect(page.locator("#accounts-body tbody tr")).to_have_count(2)
    bar = page.get_by_role("region", name="Thao tác hàng loạt")

    def tick_both() -> None:
        page.get_by_label(f"Chọn {a}").check()
        page.get_by_label(f"Chọn {b}").check()
        expect(bar).to_contain_text("Đã chọn 2 tài khoản")

    tick_both()
    with page.expect_download() as got:
        bar.get_by_role("button", name="Tải CSV").click()
    assert got.value.suggested_filename == "tai-khoan-da-chon.csv"
    text = Path(got.value.path()).read_text(encoding="utf-8-sig")
    assert a in text and b in text and "mat_khau_tam" not in text

    bar.get_by_role("button", name="Tắt", exact=True).click()
    confirm(page, "Tắt tài khoản")
    expect(bar).to_be_hidden()
    for e in (a, b):
        expect(row(page, e)).to_contain_text("Đã tắt")

    tick_both()
    bar.get_by_role("button", name="Bật lại").click()
    confirm(page, "Bật lại")
    for e in (a, b):
        expect(row(page, e)).to_contain_text("Đang dùng")

    tick_both()
    choose(page, bar.get_by_label("Vai trò mới"), "Giảng viên")
    confirm(page, "Đổi vai trò")
    for e in (a, b):
        expect(row(page, e)).to_contain_text("Giảng viên")


def choose(page: Page, trigger, option: str) -> None:
    """Pick an option of the admin's own dropdown (ui/Select.tsx), as a person does."""
    trigger.click()
    page.get_by_role("listbox").get_by_role("option", name=option).click()
    expect(page.get_by_role("listbox")).to_have_count(0)


def test_the_list_filters_sorts_and_downloads(page, admin_server):
    """TC-AD-E06: role, state and search narrow the list; a header sorts; the CSV is UTF-8."""
    teacher = admin_server.account("teacher")
    # The list was read when the page opened, before this teacher existed. It used to
    # pass only because an earlier test in the module had made teachers (SCRUM-210:
    # with the tests split over runners, that test may run elsewhere).
    page.reload()
    page.get_by_role("group", name="Lọc theo vai trò").get_by_role(
        "button", name="Giảng viên"
    ).click()
    # Waits for the filtered list: reading it at once raced the refetch on a slow runner.
    tags = page.locator("#accounts-body tbody .role-tag")
    expect(tags.filter(has_not_text="Giảng viên")).to_have_count(0)
    expect(tags).not_to_have_count(0)
    find(page, teacher)
    expect(page.locator("#accounts-body tbody tr")).to_have_count(1)
    choose(page, page.get_by_label("Lọc theo trạng thái"), "Đã tắt")
    expect(page.locator("#accounts-body")).to_contain_text("Không có tài khoản nào khớp")
    page.get_by_role("button", name="Bỏ lọc").click()
    expect(page.get_by_label("Tìm theo tên, email hoặc mã")).to_have_value("")

    head = page.locator("th").filter(has_text="Người dùng")
    expect(head).to_have_attribute("aria-sort", "ascending")
    head.get_by_role("button").click()
    expect(head).to_have_attribute("aria-sort", "descending")

    with page.expect_download() as got:
        page.locator("#panel-accounts .adm-card-actions").get_by_role(
            "button", name="Tải CSV"
        ).click()
    raw = Path(got.value.path()).read_bytes()
    assert raw.startswith(b"\xef\xbb\xbf"), "thiếu BOM: Excel đọc sai tiếng Việt"
    assert raw.decode("utf-8-sig").splitlines()[0].startswith('"ma_tai_khoan","email"')


def test_the_account_drawer_edits_the_profile_grants_runs_and_deletes(page, admin_server):
    """TC-AD-E07: one save button, awake only after a change, saves the name and the
    granted runs together; runs are granted once per reason; deleted after its email is typed."""
    learner = admin_server.account("student")
    find(page, learner)
    page.get_by_role("button", name=f"Xem chi tiết {learner}").click()
    drawer = page.locator("#account-dialog")
    expect(drawer.get_by_role("heading", name=learner)).to_be_visible()
    # One-click actions live in the row menu only, not again in the sheet.
    expect(drawer.get_by_role("button", name="Cấp mật khẩu tạm")).to_have_count(0)

    save = drawer.get_by_role("button", name="Lưu thay đổi")
    expect(save).to_be_disabled()
    drawer.get_by_label("Họ và tên").fill("Nguyễn Kiểm Thử")
    expect(save).to_be_enabled()
    drawer.get_by_role("button", name="Hoàn tác").click()
    expect(save).to_be_disabled()

    reason = f"E2E bù lượt {next(_counter)}"
    drawer.get_by_label("Họ và tên").fill("Nguyễn Kiểm Thử")
    drawer.get_by_label("Số lượt").fill("3")
    drawer.get_by_label("Lý do hoặc số chứng từ").fill(reason)
    save.click()
    expect(page.locator("dialog.confirm-sheet")).to_contain_text("Lưu 2 thay đổi")
    confirm(page, "Lưu thay đổi")
    toast(page, "Đã lưu hồ sơ, 3 lượt")
    expect(drawer.get_by_role("heading", name="Nguyễn Kiểm Thử")).to_be_visible()
    expect(save).to_be_disabled()

    drawer.get_by_label("Số lượt").fill("3")
    drawer.get_by_label("Lý do hoặc số chứng từ").fill(reason)
    save.click()
    confirm(page, "Lưu thay đổi")
    toast(page, "đã cộng trước đó")

    drawer.locator("summary").filter(has_text="Xoá tài khoản").click()
    remove = drawer.get_by_role("button", name="Xoá vĩnh viễn")
    expect(remove).to_be_disabled()
    drawer.locator("#delete-confirm").fill(learner)
    expect(remove).to_be_enabled()
    remove.click()
    expect(drawer).to_be_hidden()
    toast(page, "Đã xoá tài khoản")
    expect(page.locator("#accounts-body")).to_contain_text("Không có tài khoản nào khớp")


def test_an_administrator_is_not_offered_actions_on_their_own_account(page):
    """TC-AD-E08: the own row has no box and no menu; the own drawer only points to /account."""
    me = page.admin_email
    find(page, me)
    mine = row(page, me)
    expect(mine).to_contain_text("Bạn")
    expect(mine.locator("input[type=checkbox]")).to_have_count(0)
    expect(mine.get_by_role("button", name=f"Thao tác với {me}")).to_have_count(0)
    page.get_by_role("button", name=f"Xem chi tiết {me}").click()
    drawer = page.locator("#account-dialog")
    expect(drawer).to_contain_text("Đây là tài khoản của bạn")
    expect(drawer.get_by_role("button", name="Tắt tài khoản")).to_have_count(0)
    page.keyboard.press("Escape")
    expect(drawer).to_be_hidden()


# ---------------------------------------------------------------- erasure, config, orders, ai, ops


def test_the_erase_step_lives_in_the_account_sheet_with_one_way_in(page, admin_server):
    """TC-AD-E09: what the sheet edits (role, runs, the two deletions) has one way in,
    "Xem và sửa"; the erase step there shows what would go, and erasing needs this
    learner's email typed again, not anyone else's."""
    learner = admin_server.account("student")
    find(page, learner)
    row(page, learner).get_by_role("button", name=f"Thao tác với {learner}").click()
    for gone in ("Đổi vai trò", "Tặng lượt", "Xoá dữ liệu bài nói…", "Xoá tài khoản…"):
        expect(page.get_by_role("menuitem", name=gone)).to_have_count(0)
    page.get_by_role("menuitem", name="Xem và sửa").click()
    zone = page.locator("#account-dialog #erase-zone")
    expect(zone).not_to_have_attribute("open", "")
    zone.locator("summary").click()
    expect(zone).to_have_attribute("open", "")
    expect(zone.locator("#preview-body")).to_contain_text("Bài nói")
    erase = zone.locator("#erase-button")
    expect(erase).to_be_disabled()
    zone.locator("#erase-email-again").fill("nguoi-khac@x.vn")
    expect(erase).to_be_disabled()
    zone.locator("#erase-email-again").fill(learner)
    expect(erase).to_be_enabled()
    erase.click()
    expect(zone.locator("#erase-message")).to_contain_text("Đã xoá")
    toast(page, "Đã xoá dữ liệu bài nói")
    expect(zone.locator("#erase-email-again")).to_have_value("")


def test_the_account_sheet_holds_the_delete_step_and_staff_have_no_erase_step(page, admin_server):
    """TC-AD-E10: the delete step lives in the sheet, closed until asked for; a teacher's
    sheet has no speaking data to erase, so it has no erase step."""
    teacher = admin_server.account("teacher")
    find(page, teacher)
    menu(page, teacher, "Xem và sửa")
    drawer = page.locator("#account-dialog")
    expect(drawer.locator("#erase-zone")).to_have_count(0)
    drawer.locator("#delete-zone summary").click()
    expect(drawer.locator("#delete-zone")).to_have_attribute("open", "")
    expect(drawer.get_by_role("button", name="Xoá vĩnh viễn")).to_be_disabled()


def picked(page, label: str):
    """The tags of the React tag box (PeoplePicker) whose combobox is named `label`."""
    box = page.get_by_role("combobox", name=label, exact=True)
    return page.locator(".people-field").filter(has=box).locator(".people-tag")


def test_classes_pick_teachers_and_students_as_tags(page, admin_server):
    """TC-AD-E18: on /teach/classes an administrator picks people instead of typing
    emails: the search lists only accounts of the wanted role, a pick becomes a tag,
    and a full email typed becomes a tag too. People already in the class are not offered."""
    teacher, other_teacher = admin_server.account("teacher"), admin_server.account("teacher")
    learner = admin_server.account("student")
    page.goto("/teach/classes")
    page.get_by_label("Tên lớp").fill(f"Lớp E2E {next(_counter)}")
    pick = page.get_by_role("combobox", name="Giảng viên", exact=True)
    # A student is not a teacher: the search does not offer them.
    pick.fill(learner)
    expect(page.get_by_role("listbox", name="Giảng viên", exact=True)).to_contain_text(
        "Không có giảng viên nào khớp"
    )
    pick.fill(teacher.split("@")[0])
    page.get_by_role("option", name=teacher).click()
    expect(picked(page, "Giảng viên")).to_have_text([teacher])
    page.get_by_role("button", name="Tạo lớp", exact=True).click()
    page.wait_for_url(re.compile(r"/teach/classes/[^/]+$"))
    teachers = page.locator('section[aria-labelledby="teachers-h"]')
    expect(teachers.locator(".assign-row")).to_have_count(1)
    expect(teachers).to_contain_text(teacher)

    # The teacher who already teaches the class is not offered again.
    more = page.get_by_role("combobox", name="Phân công giảng viên")
    more.click()
    expect(page.get_by_role("option", name=other_teacher)).to_be_visible()
    expect(page.get_by_role("option", name=teacher)).to_have_count(0)
    page.get_by_role("option", name=other_teacher).click()
    page.get_by_role("button", name="Phân công", exact=True).click()
    toast(page, "Đã phân công 1 giảng viên.")
    expect(teachers.locator(".assign-row")).to_have_count(2)

    # A student by search, and an unknown email typed in full: both are tags.
    members = page.get_by_role("combobox", name="Thêm sinh viên")
    members.fill(learner.split("@")[0])
    members.press("Enter")
    members.type("khong-co@truong.edu.vn,")
    expect(picked(page, "Thêm sinh viên")).to_have_text([learner, "khong-co@truong.edu.vn"])
    # Backspace on the empty box takes the last tag back.
    members.press("Backspace")
    expect(picked(page, "Thêm sinh viên")).to_have_count(1)
    page.get_by_role("button", name="Thêm", exact=True).click()
    toast(page, "Đã thêm 1")
    expect(page.locator('section[aria-labelledby="members-h"] tbody tr')).to_have_text(
        [re.compile(re.escape(learner))]
    )

    # SCRUM-182: a student who chose no band is a group too, and gets a path from
    # here; the question is the app's own sheet, not the browser's grey box.
    group = page.locator('.band-group[data-target="none"]')
    expect(group).to_contain_text("1 sinh viên chưa chọn band")
    hint = page.locator("#bands-h + .hint")
    hint.focus()
    expect(hint.locator(".hint-tip")).to_be_visible()
    group.locator("select").select_option(index=1)
    group.get_by_role("button", name="Giao", exact=True).click()
    sheet = page.locator("dialog.confirm-sheet")
    expect(sheet).to_contain_text("Giao lộ trình cho 1 sinh viên?")
    sheet.get_by_role("button", name="Giao lộ trình").click()
    toast(page, "cho 1 sinh viên.")
    expect(page.locator('section[aria-labelledby="members-h"] tbody tr')).to_contain_text(
        "giảng viên giao"
    )
    expect(page.locator('.band-group[data-target="none"]')).to_have_count(0)

    # The class opens from its whole row in the list, and the page leads back.
    page.locator("a.back-link").click()
    page.wait_for_url(lambda url: urlparse(url).path == "/teach/classes")
    row = page.locator("a.open-row").first
    expect(row.locator(".open-row-count")).to_contain_text("sinh viên")
    row.click()
    page.wait_for_url(re.compile(r"/teach/classes/[^/]+$"))


def test_a_teacher_invites_students_by_email_tags(browser, admin_server):  # noqa: F811
    """TC-AD-E19: a teacher has no directory of accounts. Their box takes emails only:
    each full email is a tag, and a name left untyped as an email is refused."""
    teacher, learner = admin_server.account("teacher"), admin_server.account("student")
    ctx = browser.new_context(
        base_url=admin_server.base_url, locale="vi-VN", service_workers="block"
    )
    ctx.set_default_timeout(15_000)
    page = ctx.new_page()
    asked: list[str] = []
    page.on("request", lambda r: asked.append(urlparse(r.url).path))
    page.goto("/login?next=/teach/classes")
    page.get_by_label("Email", exact=True).fill(teacher)
    page.get_by_label("Mật khẩu", exact=True).fill(PASSWORD)
    page.get_by_role("button", name="Đăng nhập", exact=True).click()
    page.wait_for_url(lambda url: urlparse(url).path == "/teach/classes")
    expect(page.get_by_role("combobox", name="Giảng viên")).to_have_count(0)
    page.get_by_label("Tên lớp").fill(f"Lớp GV {next(_counter)}")
    page.get_by_role("button", name="Tạo lớp", exact=True).click()
    page.wait_for_url(re.compile(r"/teach/classes/[^/]+$"))
    box = page.get_by_role("combobox", name="Mời sinh viên theo email", exact=True)
    box.fill("nguyen van a")
    page.get_by_role("button", name="Gửi lời mời", exact=True).click()
    toast(page, "Hãy nhập đủ email của từng sinh viên.")
    box.fill(learner)
    box.press("Enter")
    expect(picked(page, "Mời sinh viên theo email")).to_have_text([learner])
    page.get_by_role("button", name="Gửi lời mời", exact=True).click()
    toast(page, "Đã gửi 1 lời mời")
    # The accounts list is the administrator's: a teacher's page never asks for it.
    assert "/api/v1/admin/accounts" not in asked
    ctx.close()


def test_class_statistics_are_read_one_class_at_a_time(browser, admin_server):  # noqa: F811
    """TC-AD-E21: on /teach/stats a teacher of one class has nothing to pick and reads
    that class by name; with a second class a picker appears, the class picked is in
    the address, and a reload opens the same class."""
    teacher = admin_server.account("teacher")
    ctx = browser.new_context(
        base_url=admin_server.base_url, locale="vi-VN", service_workers="block"
    )
    ctx.set_default_timeout(15_000)
    page = ctx.new_page()
    problems = Problems()
    problems.watch(page)
    page.goto("/login?next=/teach/stats")
    page.get_by_label("Email", exact=True).fill(teacher)
    page.get_by_label("Mật khẩu", exact=True).fill(PASSWORD)
    page.get_by_role("button", name="Đăng nhập", exact=True).click()
    page.wait_for_url(lambda url: urlparse(url).path == "/teach/stats")

    first, second = f"Lớp thống kê {next(_counter)}", f"Lớp thống kê {next(_counter)}"
    assert ctx.request.post("/api/v1/classes", data={"name": first}).ok
    page.reload()
    head = page.locator("#stats-panel .card-head")
    expect(head).to_contain_text(first)
    expect(head).to_contain_text("0 sinh viên")
    expect(page.locator("#class-filter")).to_be_hidden()

    made = ctx.request.post("/api/v1/classes", data={"name": second})
    assert made.ok
    page.reload()
    expect(head).to_contain_text("Tất cả lớp của tôi")
    expect(head).to_contain_text("2 lớp")
    # The React screen (SCRUM-198) picks the class with the browser's own select.
    picker = page.locator("#class-filter").get_by_label("Lớp", exact=True)
    picker.select_option(label=second)
    expect(head).to_contain_text(second)
    assert parse_qs(urlparse(page.url).query)["class"] == [made.json()["class_id"]]
    page.reload()
    expect(head).to_contain_text(second)
    expect(picker).to_have_value(made.json()["class_id"])
    expect(page.get_by_role("heading", name="Chưa có bài nào được chấm")).to_be_visible()

    page.evaluate("window.print = () => { document.body.dataset.printRequested = 'true'; }")
    page.get_by_role("button", name="In hoặc lưu PDF").click()
    expect(page.locator("body")).to_have_attribute("data-print-requested", "true")
    page.emulate_media(media="print")
    expect(page.locator("#print-stamp")).to_be_visible()
    expect(page.locator("#print-stamp")).to_contain_text(f"{second}, số liệu lúc")
    page.emulate_media(media="screen")

    # A phone: the picker and the print button fold, the page does not scroll sideways.
    page.set_viewport_size({"width": 375, "height": 800})
    assert page.evaluate("document.documentElement.scrollWidth - window.innerWidth") <= 0
    seen = problems.seen
    ctx.close()
    assert not seen, "lỗi trên trình duyệt hoặc API thất bại:\n" + "\n".join(seen)


def test_the_review_queue_is_read_one_class_at_a_time(page, admin_server):
    """TC-AD-E22: on /teach/review the class picked narrows the queue, stays in the
    address and goes with every way into a response; a class with nothing waiting says
    so by name; a class page leads to its own statistics and its own queue."""
    from aicefr.storage.db import now_iso
    from aicefr.storage.repository import Repository

    def make(name: str, *emails: str) -> dict:
        made = page.request.post("/api/v1/classes", data={"name": name})
        assert made.ok, made.text()
        cid = made.json()["class_id"]
        if emails:
            added = page.request.post(
                f"/api/v1/classes/{cid}/members", data={"people": list(emails)}
            )
            assert added.ok, added.text()
        return page.request.get(f"/api/v1/classes/{cid}").json()

    n = next(_counter)
    busy = make(f"Lớp hàng đợi {n} A", admin_server.account("student"))
    make(f"Lớp hàng đợi {n} B", admin_server.account("student"))
    quiet = make(f"Lớp hàng đợi {n} C")
    # Two responses wait in class A: written to the store, as scoring would leave them.
    owner = busy["members"][0]["account_id"]
    waiting = [f"e2e-queue-{n}-{i}" for i in (1, 2)]
    Repository(admin_server.db_path).col("response").insert_many(
        [
            {
                "response_id": rid,
                "account_id": owner,
                "task_id": "P3",
                "status": "REVIEW_REQUIRED",
                "created_at": now_iso(),
                "reasons": ["ASR_LOW_CONFIDENCE"],
            }
            for rid in waiting
        ]
    )

    page.goto("/teach/review")
    # The React screen (SCRUM-198) picks the class with the browser's own select.
    picker = page.locator("#class-filter").get_by_label("Lớp", exact=True)
    picker.select_option(label=busy["name"])
    queue = page.locator('section[aria-labelledby="queue-h"]')
    count = queue.locator("#queue-h .count")
    own = f"?class={busy['class_id']}"
    expect(count).to_have_text("2")
    assert urlparse(page.url).query == own.lstrip("?")
    expect(page.locator("#next-review")).to_have_attribute(
        "href", f"/teach/review/{waiting[0]}{own}"
    )
    page.get_by_role("button", name="Bảng", exact=True).click()
    page.get_by_role("radio", name="Tháng", exact=True).click()
    expect(queue.locator(".queue-table tbody tr")).to_have_count(2)
    # The reason each row carries fills the filter: no request per response.
    expect(page.locator("#reason-filter")).to_be_visible()
    expect(page.locator("#filter-reason option")).to_have_count(2)
    expect(queue.locator(f'a[href="/teach/review/{waiting[1]}{own}"]').first).to_be_visible()
    page.reload()
    expect(picker).to_have_value(busy["class_id"])
    expect(count).to_have_text("2")

    picker.select_option(label=quiet["name"])
    expect(queue.locator(".empty-state")).to_contain_text(
        f"Lớp {quiet['name']} không có bài nào chờ duyệt."
    )
    expect(picker).to_be_visible()

    page.goto(f"/teach/classes/{busy['class_id']}")
    ways = page.locator(".class-ways a")
    expect(ways).to_have_count(2)
    expect(ways.nth(0)).to_have_attribute("href", f"/teach/stats{own}")
    expect(ways.nth(1)).to_have_attribute("href", f"/teach/review{own}")
    ways.nth(1).click()
    page.wait_for_url(lambda url: urlparse(url).path == "/teach/review")
    expect(count).to_have_text("2")
    Repository(admin_server.db_path).col("response").delete_many({"response_id": {"$in": waiting}})


def test_prices_save_as_a_new_version_and_packs_can_be_added(page):
    """TC-AD-E11: a changed price survives a reload; a pack row adds and drops."""
    open_tab(page, "Cấu hình", "config")
    field_ = page.locator("#price-free_runs")
    before = field_.input_value()
    packs = page.locator("#prices .adm-pack-row:not(.adm-plan-row)")
    n = packs.count()
    page.get_by_role("button", name="Thêm gói").click()
    expect(packs).to_have_count(n + 1)
    packs.last.get_by_role("button", name="Bỏ gói này").click()
    expect(packs).to_have_count(n)

    try:
        field_.fill(str(int(before) + 1))
        page.get_by_role("button", name="Lưu giá mới").click()
        toast(page, "Đã lưu giá mới.")
        page.reload()
        expect(page.locator("#price-free_runs")).to_have_value(str(int(before) + 1))
        expect(page.locator("#prices .card-head")).to_contain_text("Đang áp dụng")
    finally:
        page.locator("#price-free_runs").fill(before)
        page.get_by_role("button", name="Lưu giá mới").click()
        toast(page, "Đã lưu giá mới.")


def test_config_fields_say_what_is_wrong_and_keep_what_was_typed(page):
    """TC-AD-E20 (SCRUM-182): every field of the thresholds and of the prices is
    checked before the server is asked; a stopped save keeps what was typed."""
    open_tab(page, "Cấu hình", "config")
    asked: list[str] = []
    page.on("request", lambda r: asked.append(r.method) if r.method in ("POST", "PUT") else None)
    review, reject = page.locator("#cfg-review_duration_s"), page.locator("#cfg-min_duration_s")
    before = review.input_value()

    # Out of its range, empty, and under the REJECT level: each says so under itself.
    page.locator("#cfg-max_silence_ratio").fill("5")
    expect(page.locator("#err-max_silence_ratio")).to_have_text("Từ 0 đến 1.")
    page.locator("#cfg-min_snr_db").fill("")
    expect(page.locator("#err-min_snr_db")).to_have_text("Chưa nhập số.")
    review.fill(str(float(reject.input_value()) - 1))
    expect(page.locator("#err-review_duration_s")).to_have_text(
        "Không được nhỏ hơn ngưỡng từ chối."
    )
    typed = review.input_value()
    page.get_by_role("button", name="Lưu ngưỡng mới").click()
    expect(page.locator("dialog.confirm-sheet[open]")).to_have_count(0)
    expect(page.locator("#panel-config .adm-thresholds .adm-form-foot")).to_contain_text(
        "3 ô chưa hợp lệ"
    )
    expect(review).to_have_value(typed)  # not wiped by the stopped save
    expect(review).to_be_focused()  # the first field that is wrong

    # The question names the measure, and "Huỷ" keeps the value too.
    page.get_by_role("button", name="Hoàn tác").first.click()
    expect(review).to_have_value(before)
    wanted = str(int(float(before)) + 1)
    review.fill(wanted)
    page.get_by_role("button", name="Lưu ngưỡng mới").click()
    sheet = page.locator("dialog.confirm-sheet")
    expect(sheet).to_contain_text("Thời lượng quá ngắn, chuyển duyệt")
    sheet.get_by_role("button", name="Huỷ").click()
    expect(review).to_have_value(wanted)
    page.get_by_role("button", name="Hoàn tác").first.click()

    # Prices: an emptied price is not a free run, a fraction is not a run.
    first = page.locator("#price-first_minute_runs")
    kept = first.input_value()
    first.fill("")
    expect(page.locator("#err-first_minute_runs")).to_have_text("Chưa nhập số.")
    page.locator("#price-upgrade_runs").fill("1.5")
    expect(page.locator("#err-upgrade_runs")).to_have_text("Phải là số nguyên.")
    page.get_by_role("button", name="Lưu giá mới").click()
    toast(page, "Còn 2 ô chưa hợp lệ.")
    expect(first).to_be_focused()
    expect(page.locator("#price-upgrade_runs")).to_have_value("1.5")
    assert asked == [], asked  # nothing was sent
    page.get_by_role("button", name="Hoàn tác").last.click()
    expect(first).to_have_value(kept)


def place_orders(browser, server: AdminServer, count: int) -> tuple[str, list[str]]:  # noqa: F811
    """Learners buy run packs through the real API, as the buy page does, and pay each on
    payOS's page (a fake server): the list is of paid orders (D131). Returns the text that
    finds exactly these buyers, and the order codes, oldest first."""
    tag = f"ORD{next(_counter)}"
    codes: list[str] = []
    while len(codes) < count:
        ctx = browser.new_context(base_url=server.base_url)
        try:
            signed_in = ctx.request.post(
                "/api/v1/auth/login",
                data={"identifier": server.account("student", tag), "password": PASSWORD},
            )
            assert signed_in.ok, signed_in.text()
            runs = ctx.request.get("/api/v1/me/credit-packs").json()["packs"][0]["runs"]
            for _ in range(min(5, count - len(codes))):
                placed = ctx.request.post("/api/v1/me/credit-orders", data={"runs": runs})
                assert placed.ok, placed.text()
                made = placed.json()
                # payOS's page: "transferred", then back to the return page, which settles.
                paid = ctx.request.post(made["checkout_url"] + "/pay")
                assert paid.ok and "/billing/return/payos" in paid.url, paid.text()
                codes.append(made["order"]["order_id"])
        finally:
            ctx.close()
    return f"AD{tag}-", codes


def test_orders_filter_search_and_page(page, browser, admin_server):  # noqa: F811
    """TC-AD-E12: the revenue tiles show; the list of paid orders filters by period, finds
    an order by its code or its buyer, and reads a page at a time."""
    buyers, codes = place_orders(browser, admin_server, 23)
    open_tab(page, "Đơn hàng", "orders")
    expect(page.locator("#panel-orders .adm-stat")).to_have_count(4)
    rows = page.locator("#orders-body .order-table > tbody > tr:has(td:nth-child(5))")
    pager = page.get_by_role("navigation", name="Trang danh sách đơn")
    search = page.get_by_label("Tìm theo mã đơn hoặc người mua")

    # The 23 orders of these buyers: 20 on the first page, 3 on the second.
    search.fill(buyers)
    expect(pager).to_contain_text("1–20 trong 23")
    expect(rows).to_have_count(20)
    expect(rows.first).to_contain_text(codes[-1])  # newest first
    pager.get_by_role("button", name="Trang sau").click()
    expect(pager).to_contain_text("21–23 trong 23")
    expect(rows).to_have_count(3)
    expect(pager.get_by_role("button", name="Trang sau")).to_be_disabled()

    # A code, in any case, finds its order; the list is back on page 1.
    search.fill(codes[0].lower())
    expect(rows).to_have_count(1)
    expect(rows.first).to_contain_text(codes[0])

    # A text no order holds finds nothing and offers a way back; there is no status to pick.
    search.fill("không-có-đơn-này")
    expect(page.locator("#orders-body")).to_contain_text("Không có đơn nào khớp.")
    page.get_by_role("button", name="Bỏ lọc").click()
    expect(search).to_have_value("")
    expect(page.locator("#panel-orders").get_by_label("Lọc theo trạng thái")).to_have_count(0)
    search.fill(buyers)
    expect(pager).to_contain_text("1–20 trong 23")

    # Period: all of them were placed today.
    today = page.get_by_role("group", name="Lọc theo thời gian").get_by_role(
        "button", name="Hôm nay"
    )
    today.click()
    expect(today).to_have_attribute("aria-pressed", "true")
    expect(pager).to_contain_text("1–20 trong 23")


def test_todays_order_filter_and_the_selected_payment_timeline(page, browser, admin_server):  # noqa: F811
    from aicefr.storage.billing_repository import BillingRepository

    buyers, (old, recent) = place_orders(browser, admin_server, 2)
    store = BillingRepository(admin_server.db_path)
    store.col("order").update_one(
        {"order_id": old}, {"$set": {"created_at": "2026-11-01T00:00:00+00:00"}}
    )
    open_tab(page, "Đơn hàng", "orders")
    page.get_by_label("Tìm theo mã đơn hoặc người mua").fill(buyers)
    old_order = page.get_by_role("button", name=old, exact=True)
    todays_order = page.get_by_role("button", name=recent, exact=True)
    expect(old_order).to_be_visible()
    expect(todays_order).to_be_visible()

    today = page.get_by_role("button", name="Hôm nay", exact=True)
    today.click()
    expect(today).to_have_attribute("aria-pressed", "true")
    expect(old_order).to_have_count(0)
    expect(todays_order).to_be_visible()

    with page.expect_response(lambda r: r.url.endswith(f"/{recent}/events")) as events:
        todays_order.click()
    assert events.value.ok
    timeline = page.get_by_role("list", name="Tin từ cổng thanh toán")
    expect(timeline.get_by_text("Cộng lượt", exact=True)).to_be_visible()
    expect(todays_order).to_have_attribute("aria-expanded", "true")


def test_the_language_model_tab_refreshes(page):
    """TC-AD-E13: today's gauge and the 14-day chart load; Làm mới asks the server again."""
    open_tab(page, "AI viết lại", "ai")
    expect(page.locator("#panel-ai .adm-chart")).to_be_visible()
    with page.expect_response(lambda r: urlparse(r.url).path == "/api/v1/admin/coach"):
        page.get_by_role("button", name="Làm mới").click()


def test_ai_history_renders_the_custom_range_in_both_chart_styles(page, admin_server):
    from aicefr.storage.repository import Repository

    Repository(admin_server.db_path).record_coach("2026-11-11", requests=3, upgrades=2)
    open_tab(page, "AI viết lại", "ai")
    history = page.locator("#coach-history")
    history.get_by_role("radio", name="Tùy chọn").click()
    history.get_by_label("Từ ngày").fill("2026-11-11")
    with page.expect_response(lambda r: "start=2026-11-11&end=2026-11-12" in r.url):
        history.get_by_label("Đến ngày").fill("2026-11-12")
    range_note = history.locator(".adm-range-note")
    date_label = "11/11/2026 – 12/11/2026"
    expect(range_note).to_have_text(date_label)
    chart = history.locator("svg.adm-chart")
    expect(chart.locator("rect.bar-ok")).to_have_count(1)
    expect(chart.locator("title").first).to_contain_text("3 yêu cầu, 2 bản viết xong")

    history.get_by_role("radio", name="Đường").click()
    expect(chart.locator("path.line-ok")).to_be_visible()
    expect(chart.locator("rect.bar-ok")).to_have_count(0)
    expect(range_note).to_have_text(date_label)

    history.get_by_role("radio", name="Cột").click()
    expect(chart.locator("rect.bar-ok")).to_have_count(1)


def test_tc_coach_a01_unconfigured_provider_is_labelled_as_off(page):
    open_tab(page, "AI viết lại", "ai")
    status = page.locator("#panel-ai").get_by_text("Chưa bật", exact=True)
    expect(status).to_be_visible()
    expect(status).to_have_attribute("title", "Chưa đặt AICEFR_COACH_PROVIDER")


def test_the_models_table_identifies_the_active_model_and_calibration(page):
    response = page.request.get("/api/v1/admin/models")
    assert response.ok
    models = response.json()
    [active] = [model for model in models if model["active"]]
    open_tab(page, "Mô hình", "models")
    table = page.locator(".models-table")
    active_rows = table.get_by_role("row").filter(has_text="Đang chấm")
    expect(active_rows).to_have_count(1)
    expect(active_rows.get_by_text(active["name"], exact=True)).to_be_visible()

    with_calibration = [
        model for model in models if model.get("usable", True) and model.get("calibration_version")
    ]
    assert with_calibration
    for model in with_calibration:
        row = table.get_by_role("row").filter(has=page.get_by_text(model["name"], exact=True))
        version = model["calibration_version"]
        label = "Chưa hiệu chuẩn" if version == "chua-hieu-chuan" else "Đã hiệu chuẩn"
        expect(row.get_by_text(label, exact=True)).to_be_visible()


def test_overview_shows_figures_and_area_cards(page, admin_server):
    """TC-AD-E14: the overview holds the submission figures and one card each for
    accounts, the AI rewrite and sales; system status and audit log are gone (SCRUM-172)."""
    open_tab(page, "Tổng quan", "overview")
    expect(page.locator("#stats-body .adm-stat")).to_have_count(4)
    # One card per watched area under the figures; the tab bar, not the cards, opens each area.
    for card in ("#overview-accounts", "#overview-coach", "#overview-orders"):
        expect(page.locator(f"{card} .adm-error")).to_have_count(0)
    expect(page.locator("#overview-accounts .adm-stat").first).to_be_visible()
    for card in ("#overview-accounts", "#overview-coach", "#overview-orders"):
        expect(page.locator(f"{card} button")).to_have_count(0)
    expect(page.locator("#health-body")).to_have_count(0)
    expect(page.locator("#audit-body")).to_have_count(0)


def test_the_admin_screen_fits_a_phone(page):
    """TC-AD-E15: at 375 px the page never scrolls sideways; wide tables scroll in their box."""
    page.set_viewport_size({"width": 375, "height": 812})
    for name, key in AREAS:
        page.goto("/admin" if key == "overview" else f"/admin/{key}")
        expect(page.locator("#admin-root h1")).to_have_text(name)
        page.wait_for_load_state("networkidle")
        assert page.evaluate("document.scrollingElement.scrollWidth <= window.innerWidth"), key
        # No control leaves its frame: a field wider than its group shows as a cut edge.
        assert page.evaluate(LEAVES_ITS_FRAME) == [], key
    # The areas sit in the drawer on a phone; picking one closes it and opens the area.
    page.get_by_role("button", name="Mở menu điều hướng").click()
    area_link(page, "orders").click()
    expect(page.locator("#admin-root h1")).to_have_text("Đơn hàng")
    expect(page.locator("body")).not_to_have_class(re.compile(r"\bdrawer-open\b"))


def test_the_price_sheets_fold_with_their_frame(page):
    """TC-AD-E17: at every width from a small phone to a wide desktop no price field, plan
    row or pack row leaves its group, and no figure is cut inside its input."""
    for width in (320, 375, 472, 700, 820, 1024, 1280, 1440):
        page.set_viewport_size({"width": width, "height": 900})
        page.goto("/admin/config")
        expect(page.locator("#price-free_runs")).to_be_visible()
        assert page.evaluate(LEAVES_ITS_FRAME) == [], width
        cut = page.evaluate(
            """[...document.querySelectorAll('#prices input, #config-body input')]
                 .filter(i => i.scrollWidth > i.clientWidth + 1).map(i => i.id || i.ariaLabel)"""
        )
        assert cut == [], (width, cut)
        assert page.evaluate("document.scrollingElement.scrollWidth <= window.innerWidth"), width
