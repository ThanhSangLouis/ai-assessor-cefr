"""Layer 3 -- E2E for the student screens drawn in React (SCRUM-208), in a real browser.

Each screen the learner sees is opened the way a person would, signed in as a
student on the shared test server. The checks are the ones that show a screen
drawn at all: it mounts, it says what it is for, and no script error reaches the
page. The screens' own flows are covered by the modules that name them.

Run:  pytest -m e2e   (developer machines only; CI skips this layer)
"""

from __future__ import annotations

import pytest

pytest.importorskip("playwright.sync_api")

from playwright.sync_api import expect  # noqa: E402
from test_practice_e2e import (  # noqa: E402, F401  (fixtures are used by name)
    LiveServer,
    browser,
    context,
    e2e_store,
    live_server,
    login,
)

pytestmark = pytest.mark.e2e


def open_student_page(context, live_server, path: str):
    """A new page for the learner, signed in and on `path`; script errors are collected."""
    page = context.new_page()
    errors: list[str] = []
    page.on("pageerror", lambda exc: errors.append(str(exc)))
    login(page, live_server, live_server.account("student"), path)
    return page, errors


def test_the_phrase_book_draws_its_screen_without_script_errors(context, live_server):
    page, errors = open_student_page(context, live_server, "/practice/phrases")
    expect(page.get_by_role("heading", name="Sổ cụm từ")).to_be_visible()
    expect(page.locator("#phrase-today")).to_be_visible()
    # A new learner has no upgraded answers yet, so the book says how to fill it.
    expect(page.locator("#phrase-today")).to_contain_text("Sổ còn trống")
    assert errors == []


def test_the_roadmap_draws_its_greeting_and_its_column_without_script_errors(context, live_server):
    page, errors = open_student_page(context, live_server, "/practice")
    expect(page.locator("#path-head h1")).to_be_visible()
    # The side column and the trail come with the course, or say there is none yet.
    expect(page.locator("#path-units, #path-head h1 + p, .rm-card").first).to_be_visible()
    assert errors == []


def test_the_submit_page_draws_its_screen_without_script_errors(context, live_server):
    page, errors = open_student_page(context, live_server, "/")
    expect(page.locator("#sb-page")).to_be_visible()
    expect(page.get_by_role("heading", name="Thử thách nói tiếng Anh")).to_be_visible()
    expect(page.locator("#sb-choose")).to_be_visible()
    assert errors == []


def test_the_progress_page_says_when_a_response_is_not_there(context, live_server):
    page, errors = open_student_page(context, live_server, "/responses/NOPE-404/progress")
    expect(page.locator("#td")).to_be_visible()
    expect(page.locator("#tb")).to_contain_text("Không tìm thấy bài này.")
    expect(page.locator("#progress-bar")).to_have_attribute("aria-valuenow", "0")
    assert errors == []


def test_the_report_page_draws_its_screen_without_script_errors(context, live_server):
    """A response that is not the learner's is not shown: the report says so, and the page draws."""
    page, errors = open_student_page(context, live_server, "/responses/NOPE-404")
    expect(page.get_by_role("heading", name="Báo cáo bài nói")).to_be_visible()
    expect(page.get_by_role("heading", name="Không tìm thấy bài này")).to_be_visible()
    expect(page.locator("#print-report")).to_be_visible()
    assert errors == []


def test_the_lesson_page_says_when_a_lesson_is_not_there(context, live_server):
    """A lesson that does not exist is not drawn: the page says so and offers the way back."""
    page, errors = open_student_page(context, live_server, "/practice/lessons/NOPE-404")
    expect(page.get_by_role("heading", name="Không mở được bài học này")).to_be_visible()
    expect(page.get_by_role("link", name="Quay lại lộ trình")).to_be_visible()
    assert errors == []


@pytest.mark.parametrize("width", [390, 1440])
def test_student_pages_share_roadmap_gutter_and_heading(context, live_server, width):
    page, errors = open_student_page(context, live_server, "/practice")
    page.set_viewport_size({"width": width, "height": 900})

    def metrics():
        title = page.locator("#student-root h1").first
        expect(title).to_be_visible()
        return title.evaluate(
            """h => {
                const style = getComputedStyle(h);
                const root = document.getElementById('student-root');
                const content = root.querySelector('.roadmap-page, .st-page, .rs-page, .cr-page')
                    || root;
                // Size and weight are not compared: banner screens set their own h1 scale.
                return [content.getBoundingClientRect().left, style.fontFamily];
            }"""
        )

    reference = metrics()
    for path in (
        "/",
        "/my-progress",
        "/my-responses",
        "/my-classes",
        "/account",
        "/practice/phrases",
        "/practice/passage",
    ):
        page.goto(path)
        assert metrics() == reference, path
        if path in ("/", "/my-progress", "/my-responses", "/my-classes", "/practice/passage"):
            banner = page.locator("header.st-hero")
            expect(banner.locator(".st-place b")).to_be_visible()
            expect(banner.locator(".st-companion img")).to_be_visible()
            assert banner.evaluate(
                "h => getComputedStyle(h, '::before').backgroundImage.includes('/adventure/')"
            ), path
        assert page.evaluate("document.documentElement.scrollWidth <= innerWidth"), path
    assert errors == []


def test_banner_greets_once_per_screen_and_replays_on_interaction(context, live_server):
    page, errors = open_student_page(context, live_server, "/my-progress")
    bubble = page.locator(".st-say")
    mascot = page.locator(".st-mascot")
    expect(bubble).to_be_visible()
    text = bubble.bounding_box()
    art = mascot.bounding_box()
    assert text and art and text["x"] + text["width"] < art["x"]
    expect(bubble).to_be_hidden(timeout=6000)
    mascot.hover()
    expect(bubble).to_be_visible()
    page.mouse.move(1, 1)
    expect(bubble).to_be_hidden()
    mascot.click()
    expect(mascot.locator("img")).to_have_css("animation-name", "rm-hop", timeout=500)
    page.goto("/my-classes")
    expect(bubble).to_be_visible()
    page.goto("/my-progress")
    expect(mascot).to_be_visible()
    expect(bubble).to_be_hidden()
    assert errors == []
