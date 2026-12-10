"""Layer 3 -- E2E for the seven student routes of the approved design (SCRUM-156..161).

What the handoff prompt (docs/design/fe-handoff/FE_IMPLEMENTATION_PROMPT.md,
section 5) asks to check in a browser, on the real routes and controllers:
the results tabs, joining and leaving a class, the retell rounds, the drill and
passage states, and the account page's tabs, delete gate, theme and password
form. Fixture data only: fake recogniser, synthetic sine-wave answers, scores
arranged the way test_ui_depth_e2e.py does.

Server, browser and login helpers come from `test_practice_e2e.py`, as in the
other E2E modules.

Run:  pytest -m e2e   (developer machines only; CI skips this layer)
"""

from __future__ import annotations

import re

import pytest

pytest.importorskip("playwright.sync_api")

from dbutil import email_of  # noqa: E402
from playwright.sync_api import expect  # noqa: E402
from test_lessons_e2e import live_server as speech_server  # noqa: E402, F401  (a fixture)
from test_practice_e2e import (  # noqa: E402, F401  (fixtures are used by name)
    browser,
    context,
    live_server,
    login,
    wait_until,
)
from test_ui_depth_e2e import scored  # noqa: E402

from aicefr.storage.db import database  # noqa: E402

pytestmark = pytest.mark.e2e


def account_id(live_server, name: str) -> str:
    from aicefr.storage.auth_repository import AuthRepository

    return AuthRepository(live_server.db_path).get_by_email(email_of(name))["account_id"]


def rooms(live_server):
    from aicefr.storage.classroom_repository import ClassroomRepository

    return ClassroomRepository(live_server.db_path)


def submit(page, live_server, wav: str = "full-35s.wav", task: str = "P3") -> dict:
    r = page.request.post(
        "/api/v1/responses",
        multipart={
            "task_id": task,
            "audio": {
                "name": "answer.wav",
                "mimeType": "audio/wav",
                "buffer": (live_server.files / wav).read_bytes(),
            },
        },
    )
    assert r.status == 202, r.text()
    return r.json()


def scored_response(page, live_server) -> str:
    rid = submit(page, live_server)["response_id"]
    scored(live_server, rid)
    return rid


# ---------------------------------------------------------------- my classes (SCRUM-157)


def test_invitations_are_answered_in_their_row_and_a_code_answers_in_its_box(context, live_server):
    teacher, student = live_server.account("teacher"), live_server.account()
    store, tid, sid = rooms(live_server), account_id(live_server, teacher), None
    sid = account_id(live_server, student)
    a = store.create("Lớp từ chối", [tid])["class_id"]
    b = store.create("Lớp nhận lời", [tid])["class_id"]
    c = store.create("Lớp vào bằng mã", [tid])["class_id"]
    store.invite(a, sid)
    store.invite(b, sid)
    code = store.set_join_code(c, True)

    page = context.new_page()
    login(page, live_server, student, "/my-classes")
    invites = page.locator("#invites .cl-row")
    expect(invites).to_have_count(2)
    expect(page.locator("#invites-total")).to_have_text("2")

    invites.filter(has_text="Lớp từ chối").get_by_role("button", name="Từ chối").click()
    expect(invites).to_have_count(1)
    invites.filter(has_text="Lớp nhận lời").get_by_role("button", name="Vào lớp").click()
    expect(page.locator("#invites-card")).to_be_hidden()
    expect(page.locator("#mine")).to_contain_text("Lớp nhận lời")

    page.locator("#code").fill("SAIMA1")
    page.locator("#join-submit").click()
    feedback = page.locator("#join-feedback")
    expect(feedback).to_have_class(re.compile(r"\berror\b"))
    expect(feedback).not_to_be_empty()
    expect(page.locator("#code")).to_have_attribute("aria-invalid", "true")

    page.locator("#code").fill(code)
    page.locator("#join-submit").click()
    expect(feedback).to_have_class(re.compile(r"\bsuccess\b"))
    expect(feedback).to_contain_text("Lớp vào bằng mã")
    expect(page.locator("#mine .cl-row")).to_have_count(2)


def test_the_leave_dialog_opens_on_stay_closes_on_escape_and_leaves(context, live_server):
    teacher, student = live_server.account("teacher"), live_server.account()
    live_server.teach(teacher, student)

    page = context.new_page()
    login(page, live_server, student, "/my-classes")
    leave = page.locator("#mine").get_by_role("button", name="Rời lớp")
    leave.click()
    dialog = page.locator("#leave-dialog")
    expect(dialog).to_be_visible()
    expect(page.locator("#stay")).to_be_focused()
    expect(page.locator("#leave-title")).to_contain_text(f"Lớp của {teacher}")

    page.keyboard.press("Escape")
    expect(dialog).to_be_hidden()
    expect(leave).to_be_focused()

    leave.click()
    page.locator("#confirm-leave").click()
    expect(dialog).to_be_hidden()
    expect(page.locator("#mine .rs-state")).to_contain_text("Chưa có lớp tham gia")
    expect(page.locator("#mine-h")).to_be_focused()


# ---------------------------------------------------------------- results (SCRUM-156)


def test_the_results_tabs_show_scored_rows_and_never_a_number_for_a_refused_one(
    context, live_server
):
    page = context.new_page()
    login(page, live_server, live_server.account(), "/practice")
    rid = scored_response(page, live_server)
    # AC-09.2: a refused response shows no number in any form -- even one that
    # carries a score from before it was refused.
    refused_id = scored_response(page, live_server)
    database(live_server.db_path)["response"].update_one(
        {"response_id": refused_id}, {"$set": {"status": "REJECTED"}}
    )

    page.goto("/my-responses")
    expect(page.locator('.subnav a[aria-current="page"]')).to_have_attribute(
        "href", "/my-responses"
    )
    rows = page.locator("#list .rs-row")
    expect(rows).to_have_count(2)
    good = rows.filter(has=page.locator(f'a[href="/responses/{rid}"]'))
    expect(good).to_contain_text("3,62")
    expect(good).to_contain_text("Máy ước lượng")
    refused = rows.filter(has=page.locator(f'a[href="/responses/{refused_id}"]'))
    expect(refused).to_contain_text("Xem lý do")
    expect(refused).to_contain_text("Bản ghi bị từ chối")
    expect(refused).to_have_class(re.compile(r"\bno-score\b"))
    assert "3,62" not in refused.inner_text() and "/ 6" not in refused.inner_text()
    expect(page.locator(".rs-day")).to_have_count(1)

    page.goto("/my-progress")
    expect(page.locator('.subnav a[aria-current="page"]')).to_have_attribute("href", "/my-progress")
    expect(page.locator(".rs-metric")).to_have_count(3)
    expect(page.locator(".rs-metric").nth(2)).to_contain_text("3,62")
    # The server lists every row that carries a score (progress_series); the
    # screen still writes no number on the refused one.
    progress_rows = page.locator("#progress-rows .rs-row")
    expect(progress_rows).to_have_count(2)
    refused_row = progress_rows.filter(has=page.locator(f'a[href="/responses/{refused_id}"]'))
    expect(refused_row).to_contain_text("Xem lý do")
    assert "/ 6" not in refused_row.inner_text()
    expect(page.locator("#progress-panel .trend-chart")).to_be_visible()
    assert page.locator("#rs-page").get_attribute("data-world") in {
        "forest",
        "volcano",
        "snow",
        "river",
        "desert",
        "flowers",
    }
    # The banner is a painting of that world, never a missing image.
    image = page.evaluate("getComputedStyle(document.querySelector('.rs-hero')).backgroundImage")
    assert "art/results/banner-" in image, image


def test_the_achievements_use_the_garden_atlas_and_keep_the_progress_bars(context, live_server):
    page = context.new_page()
    login(page, live_server, live_server.account(), "/my-progress")
    medals = page.locator("#achievements .rs-medal")
    expect(medals).to_have_count(17)
    art = page.evaluate("getComputedStyle(document.querySelector('.rs-medal-art')).backgroundImage")
    assert "achievements-v4.webp" in art, art
    expect(page.locator("#achievements .rs-ach-group h3")).to_have_count(5)
    expect(medals.first.get_by_role("progressbar")).to_have_attribute("aria-valuenow", "0")


# ---------------------------------------------------------------- retell (SCRUM-158)


def test_retell_draws_the_rounds_the_server_gives(context, live_server):
    page = context.new_page()
    login(page, live_server, live_server.account(), "/practice")
    rid = scored_response(page, live_server)
    rounds = page.request.get(f"/api/v1/learn/retell/{rid}").json()["rounds"]

    page.goto(f"/responses/{rid}/retell")
    steps = page.locator("#retell-rounds li")
    expect(steps).to_have_count(len(rounds))
    expect(steps.locator("small")).to_have_text([f"{s} giây" for s in rounds])
    expect(steps.first).to_have_class(re.compile(r"\bis-current\b"))
    expect(page.locator("#retell-round-max")).to_have_text(str(rounds[0]))
    expect(page.locator(".pr-back a")).to_have_attribute("href", f"/responses/{rid}")


def test_a_retell_round_sent_from_a_file_moves_the_stepper(browser, speech_server):
    # The recording is a sine wave. Silero, where it is installed, hears no
    # speech in it and the round is not counted; `speech_server` is the lesson
    # tests' server, which listens with the energy detector on every machine.
    ctx = browser.new_context(base_url=speech_server.base_url, locale="vi-VN")
    ctx.set_default_timeout(20_000)
    try:
        page = ctx.new_page()
        login(page, speech_server, speech_server.account(), "/practice")
        rid = scored_response(page, speech_server)
        page.goto(f"/responses/{rid}/retell")
        expect(page.locator("#retell-rounds li")).to_have_count(3)

        page.locator(".rec-upload summary").click()
        page.set_input_files("#audio", str(speech_server.files / "full-35s.wav"))
        page.locator("#rec-submit").click()
        # The fake recogniser hears the fixture transcript, so the round is measured
        # and counted: the stepper moves on and the comparison card appears.
        expect(page.locator("#retell-rounds li.is-done")).to_have_count(1, timeout=30_000)
        expect(page.locator("#retell-rounds li").nth(1)).to_have_class(
            re.compile(r"\bis-current\b")
        )
        expect(page.locator("#retell-results")).to_be_visible()
        expect(page.locator("#retell-results .retell-round")).to_have_count(1)
        expect(page.locator("#retell-round-no")).to_have_text("2")
    finally:
        ctx.close()


# ---------------------------------------------------------------- drill, passage (159, 160)


def test_drill_shows_the_words_or_says_there_are_none(context, live_server):
    page = context.new_page()
    login(page, live_server, live_server.account(), "/practice")
    rid = scored_response(page, live_server)
    words = page.request.get(f"/api/v1/learn/drill/{rid}").json()["words"]

    page.goto(f"/responses/{rid}/drill")
    if words:
        expect(page.locator("#drill-words .drill-word")).to_have_count(len(words))
        expect(page.locator("#drill-step")).to_be_visible()
        expect(page.locator(".pr-stages > li")).to_have_count(4)
    else:
        expect(page.locator(".pr-strip-state")).to_contain_text("không có từ nào")
        expect(page.locator(".pr-strip-state a")).to_have_attribute("href", f"/responses/{rid}")


def test_passage_asks_for_three_open_words_before_writing(context, live_server):
    page = context.new_page()
    login(page, live_server, live_server.account(), "/practice/passage")
    empty = page.locator("#passage-empty")
    expect(empty).to_be_visible()
    expect(empty).to_contain_text("Cần ít nhất")
    expect(page.locator("#passage-read")).to_be_hidden()
    expect(page.locator("#passage-make")).to_be_hidden()


# ---------------------------------------------------------------- account (SCRUM-161)


def test_the_account_is_one_page_and_a_teacher_has_no_push_or_data(browser, live_server):
    """SCRUM-172: no tabs; a student's data sits at the foot of the same page."""
    for role, cards in (
        (
            "student",
            ["Hồ sơ", "Đổi mật khẩu", "Dữ liệu của tôi", "Xoá tài khoản"],
        ),
        ("teacher", ["Hồ sơ", "Đổi mật khẩu"]),
    ):
        ctx = browser.new_context(base_url=live_server.base_url, locale="vi-VN")
        ctx.set_default_timeout(15_000)
        try:
            page = ctx.new_page()
            login(
                page,
                live_server,
                live_server.account(role),
                "/account" if role == "student" else "/teach/review",
            )
            page.goto("/account")
            expect(page.get_by_role("tab")).to_have_count(0)
            expect(page.locator(".rs-card:visible .rs-title")).to_have_text(cards)
            if role == "teacher":
                expect(page.locator("#push-card")).to_have_count(0)
                expect(page.locator("#remind-card")).to_have_count(0)
                expect(page.locator("#data")).to_have_count(0)
        finally:
            ctx.close()


def test_delete_wakes_only_for_the_email_typed_again(context, live_server):
    student = live_server.account()
    page = context.new_page()
    login(page, live_server, student, "/account")
    button, typed = page.locator("#delete-button"), page.locator("#delete-confirm")
    expect(button).to_be_disabled()
    typed.fill("someone-else@example.com")
    expect(button).to_be_disabled()
    # Spaces around it and capitals do not matter; the address itself does.
    typed.fill(f"  {email_of(student).upper()} ")
    expect(button).to_be_enabled()
    typed.fill(email_of(student)[:-1])
    expect(button).to_be_disabled()


def test_changing_the_theme_keeps_what_was_typed(context, live_server):
    page = context.new_page()
    login(page, live_server, live_server.account(), "/account")
    name = page.locator("#contact-name")
    name.fill("Tên đang gõ dở")
    # SCRUM-182: the display card is gone; the theme is the toggle in the account menu.
    before = page.locator("html").get_attribute("data-theme")
    page.locator("details:has(#theme-toggle) > summary").click()
    page.locator("#theme-toggle").click()
    expect(page.locator("html")).to_have_attribute(
        "data-theme", "light" if before == "dark" else "dark"
    )
    expect(name).to_have_value("Tên đang gõ dở")


def test_a_refused_password_is_said_in_the_form(context, live_server):
    page = context.new_page()
    login(page, live_server, live_server.account(), "/account")
    # A new password that breaks a rule never leaves the page.
    page.locator("#pw-current").fill(live_server.password)
    page.locator("#pw-new").fill(live_server.password)
    expect(page.locator("#pw-rules li.met")).to_have_count(2)
    page.locator("#pw-save").click()
    expect(page.locator("#pw-message .error")).to_contain_text("chưa đạt")
    expect(page.locator("#pw-new")).to_be_focused()
    # A wrong current password is the server's to refuse, and it says so here.
    page.locator("#pw-current").fill("khong phai mat khau")
    page.locator("#pw-new").fill("mot cau ngan de nho")
    expect(page.locator("#pw-rules li.met")).to_have_count(3)
    page.locator("#pw-save").click()
    expect(page.locator("#pw-message .error")).to_be_visible()


# ---------------------------------------------------------------- every route, narrow


@pytest.mark.parametrize("width", [320, 390, 768])
def test_the_seven_routes_fit_a_narrow_screen(context, live_server, width):
    page = context.new_page()
    page.set_viewport_size({"width": width, "height": 800})
    login(page, live_server, live_server.account(), "/practice")
    rid = scored_response(page, live_server)
    for url in (
        "/my-progress",
        "/my-responses",
        "/my-classes",
        f"/responses/{rid}/retell",
        f"/responses/{rid}/drill",
        "/practice/passage",
        "/account",
    ):
        page.goto(url)
        page.wait_for_load_state("networkidle")
        # The account page is a settings page: a plain heading, no banner art.
        if url == "/account":
            expect(page.locator(".rs-hero")).to_have_count(0)
            expect(page.locator("#main h1")).to_be_visible()
        else:
            expect(page.locator(".rs-hero")).to_be_visible()
        assert page.evaluate("document.scrollingElement.scrollWidth <= window.innerWidth"), (
            url,
            width,
        )
