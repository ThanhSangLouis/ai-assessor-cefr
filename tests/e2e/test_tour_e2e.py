"""Layer 3 -- E2E for the first-visit tour of a student (SCRUM-211).

A new student's first page opens a short tour of the main places (Next, Back,
Skip); it does not come back after it is finished or skipped, it opens again
from the account menu, it follows the keyboard, it points at the bottom tab bar
on a phone and stays in the middle for a place a phone does not show. Staff
never see it. Test case ids TC-TR-E01..E05 are listed in `docs/test/TEST_PLAN.md`.

The shared browser marks the tour as seen in every context (quiet_tour in
test_practice_e2e.py); these contexts set window.__suTourOn to see it.

Run:  pytest -m e2e
"""

# ruff: noqa: F811  (pytest fixtures imported by name, then used as parameters)
from __future__ import annotations

import pytest

pytest.importorskip("playwright.sync_api")

from playwright.sync_api import expect  # noqa: E402
from test_practice_e2e import (  # noqa: E402, F401  (fixtures are used by name)
    browser,
    live_server,
    login,
)

pytestmark = pytest.mark.e2e


def steps(page) -> int:
    """How many steps the tour has here: "Lượt của tôi" only where runs are counted."""
    text = page.locator("[data-tour-count]").inner_text()
    return int(text.rsplit("/", 1)[1])


@pytest.fixture
def tour_context(browser, live_server):
    """A context that shows the tour, the way a real browser does."""
    ctx = browser.new_context(
        base_url=live_server.base_url, locale="vi-VN", service_workers="block"
    )
    ctx.add_init_script("window.__suTourOn = true;")
    ctx.set_default_timeout(15_000)
    yield ctx
    ctx.close()


def card(page):
    return page.get_by_role("dialog")


def test_a_new_student_walks_the_tour_once_and_opens_it_again_from_the_menu(
    tour_context, live_server
):
    """TC-TR-E01: first page shows step 1/7; Next walks to the end; it stays closed."""
    page = tour_context.new_page()
    login(page, live_server, live_server.account(), "/practice")
    expect(card(page)).to_be_visible()
    expect(card(page)).to_contain_text("Chào mừng đến SpeakUp")
    STEPS = steps(page)
    assert STEPS in (6, 7)
    expect(card(page)).to_contain_text(f"Bước 1/{STEPS}")
    expect(card(page).get_by_role("button", name="Quay lại", exact=True)).to_be_hidden()
    expect(card(page).get_by_role("button", name="Tiếp", exact=True)).to_be_focused()

    card(page).get_by_role("button", name="Tiếp", exact=True).click()
    expect(card(page)).to_contain_text("Lộ trình học")
    expect(card(page)).to_contain_text(f"Bước 2/{STEPS}")
    # The light sits on the sidebar item it talks about.
    spot = page.locator("[data-tour-spot]").bounding_box()
    item = page.locator('.app-sidebar .site-nav a[href="/practice"]').bounding_box()
    assert spot and item
    assert abs(spot["x"] + 4 - item["x"]) < 2 and abs(spot["y"] + 4 - item["y"]) < 2

    card(page).get_by_role("button", name="Quay lại", exact=True).click()
    expect(card(page)).to_contain_text(f"Bước 1/{STEPS}")
    for _ in range(STEPS - 1):
        card(page).get_by_role("button", name="Tiếp", exact=True).click()
    expect(card(page)).to_contain_text("Tài khoản")
    card(page).get_by_role("button", name="Bắt đầu học", exact=True).click()
    expect(card(page)).to_have_count(0)

    page.reload()
    page.wait_for_load_state("load")
    expect(card(page)).to_have_count(0)

    page.locator(".account-menu > summary").click()
    page.get_by_role("button", name="Xem hướng dẫn").click()
    expect(card(page)).to_contain_text(f"Bước 1/{STEPS}")


def test_the_keyboard_moves_the_tour_and_escape_skips_it_for_good(tour_context, live_server):
    """TC-TR-E02: arrows move, Tab stays in the card, Escape closes and remembers."""
    page = tour_context.new_page()
    login(page, live_server, live_server.account(), "/practice")
    expect(card(page)).to_be_visible()
    STEPS = steps(page)
    page.keyboard.press("ArrowRight")
    expect(card(page)).to_contain_text(f"Bước 2/{STEPS}")
    page.keyboard.press("ArrowLeft")
    expect(card(page)).to_contain_text(f"Bước 1/{STEPS}")
    for _ in range(4):
        page.keyboard.press("Tab")
    focused = page.evaluate("document.activeElement.closest('.tour-card') !== null")
    assert focused, "Tab left the tour card"
    page.keyboard.press("Escape")
    expect(card(page)).to_have_count(0)
    page.goto("/my-progress")
    expect(card(page)).to_have_count(0)


def test_skip_closes_the_tour_and_a_clicked_page_behind_it_does_not_react(
    tour_context, live_server
):
    """TC-TR-E03: the page behind is not clickable while the tour is open; Skip ends it."""
    page = tour_context.new_page()
    login(page, live_server, live_server.account(), "/practice")
    expect(card(page)).to_be_visible()
    page.mouse.click(5, 5)
    expect(card(page)).to_be_visible()
    card(page).get_by_role("button", name="Bỏ qua", exact=True).click()
    expect(card(page)).to_have_count(0)
    page.reload()
    expect(card(page)).to_have_count(0)


def test_on_a_phone_the_tour_points_at_the_tab_bar(browser, live_server):
    """TC-TR-E04: a tab bar item is lit; a place the phone does not show gets a centred card."""
    ctx = browser.new_context(
        base_url=live_server.base_url,
        locale="vi-VN",
        service_workers="block",
        viewport={"width": 390, "height": 844},
        is_mobile=True,
        has_touch=True,
    )
    ctx.add_init_script("window.__suTourOn = true;")
    try:
        page = ctx.new_page()
        login(page, live_server, live_server.account(), "/practice")
        expect(card(page)).to_be_visible()
        card(page).get_by_role("button", name="Tiếp", exact=True).click()
        expect(card(page)).to_contain_text("Lộ trình học")
        spot = page.locator("[data-tour-spot]").bounding_box()
        tab = page.locator('.app-tabbar a[href="/practice"]').bounding_box()
        assert spot and tab
        assert abs(spot["y"] + 4 - tab["y"]) < 2
        card_box = page.locator(".tour-card").bounding_box()
        assert card_box and card_box["y"] + card_box["height"] <= tab["y"]
        for _ in range(3):
            card(page).get_by_role("button", name="Tiếp", exact=True).click()
        expect(card(page)).to_contain_text("Lớp của tôi")
        expect(page.locator(".tour-card")).to_have_class("tour-card tour-card-center")
        expect(page.locator("[data-tour-spot]")).to_be_hidden()
    finally:
        ctx.close()


def test_staff_see_no_tour(tour_context, live_server):
    """TC-TR-E05: a teacher's pages carry no tour and no menu entry for it."""
    page = tour_context.new_page()
    login(page, live_server, live_server.account("teacher"), "/teach/review")
    assert page.locator("body").get_attribute("data-tour") is None
    expect(card(page)).to_have_count(0)
    expect(page.locator("#tour-replay")).to_have_count(0)
