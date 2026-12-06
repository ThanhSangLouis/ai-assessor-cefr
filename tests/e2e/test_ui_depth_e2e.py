"""Layer 3 -- E2E for the look of D031: the 3D that follows the pointer, and stops when asked.

The pointer effects, the report's band podium and the font are only real in a
browser: a stylesheet test can say a rule exists, not that the scene turns, the
card settles back or Roboto is the face on the screen. Test case ids
(TC-UI-Exx) are listed in `docs/test/TEST_PLAN_D031.md`.

Server, browser and helpers come from `test_practice_e2e.py`, as in the other
E2E modules.

Run:  pytest -m e2e   (developer machines only; CI skips this layer)
"""

from __future__ import annotations

import re

import pytest

pytest.importorskip("playwright.sync_api")

from playwright.sync_api import expect  # noqa: E402
from test_practice_e2e import (  # noqa: E402, F401  (fixtures are used by name)
    browser,
    context,
    live_server,
    login,
    wait_until,
)

from aicefr.storage.db import database  # noqa: E402

pytestmark = pytest.mark.e2e


def desktop(browser, live_server, **extra):
    ctx = browser.new_context(
        base_url=live_server.base_url,
        locale="vi-VN",
        viewport={"width": 1280, "height": 820},
        **extra,
    )
    ctx.set_default_timeout(15_000)
    return ctx


def test_the_example_report_plays_once_then_answers_a_press(browser, live_server):
    # D093: the product page's report plays once, rests with every mark showing,
    # and a pressed word says what the report noticed about it.
    ctx = desktop(browser, live_server, reduced_motion="no-preference")
    try:
        page = ctx.new_page()
        page.goto("/")
        words = page.locator("[data-words]")
        expect(words).to_have_class(re.compile(r"\bis-playing\b"))
        expect(words).not_to_have_class(re.compile(r"\bis-playing\b"), timeout=10_000)
        expect(page.locator("[data-clock]")).to_have_text("0:14")
        word = page.get_by_role("button", name="friendly.")
        word.click()
        expect(word).to_have_attribute("aria-pressed", "true")
        expect(page.locator("[data-note-out]")).to_contain_text("friendly")
    finally:
        ctx.close()


def test_with_reduced_motion_the_report_is_simply_there(browser, live_server):
    ctx = desktop(browser, live_server, reduced_motion="reduce")
    try:
        page = ctx.new_page()
        page.goto("/")
        page.wait_for_timeout(600)
        assert "is-playing" not in (page.locator("[data-words]").get_attribute("class") or "")
        expect(page.locator("[data-clock]")).to_have_text("0:14")
        assert page.locator(".hm-w.is-heard").count() == page.locator(".hm-w").count()
    finally:
        ctx.close()


def scored(live_server, response_id: str) -> None:
    """Arrange the machine's output as the integration tests do: the fake
    recogniser's transcript is never scored."""
    from aicefr.contracts import Assessment, Band, ScoreInterval
    from aicefr.storage.repository import Repository

    report = Repository(live_server.db_path).get(response_id)
    assessment = report.assessment or Assessment(model_version="test")
    report.assessment = assessment.model_copy(
        update={
            "overall_0_6": 3.62,
            "overall_band": Band("B1"),
            "interval": ScoreInterval(
                low=3.3,
                high=3.95,
                band_set=[Band("B1"), Band("B2")],
                coverage=0.9,
                method="test",
                calibration_version="test",
            ),
        }
    )
    database(live_server.db_path)["response"].update_one(
        {"response_id": response_id},
        {"$set": report.model_dump(mode="json", exclude={"reviews", "upgrade"})},
    )


def test_the_report_marks_the_estimated_band_among_the_six(context, live_server):
    page = context.new_page()
    login(page, live_server, live_server.account(), "/practice")
    audio = (live_server.files / "full-35s.wav").read_bytes()
    r = page.request.post(
        "/api/v1/responses",
        multipart={
            "task_id": "P3",
            "audio": {"name": "answer.wav", "mimeType": "audio/wav", "buffer": audio},
        },
    )
    assert r.status == 202, r.text()
    response_id = r.json()["response_id"]
    scored(live_server, response_id)

    page.goto(f"/responses/{response_id}")
    podium = page.locator(".band-podium")
    expect(podium).to_have_attribute("aria-hidden", "true")
    expect(podium.locator(".cube")).to_have_count(6)  # A1 to C2 (D059)
    expect(podium.locator(".cube.is-band")).to_have_text("B1")
    # D119: one band for the learner. The stored interval reaches B2, and the
    # report neither shades that band nor prints the interval.
    expect(podium.locator(".cube.is-dim")).to_have_text(["A1", "A2", "B2", "C1", "C2"])
    expect(page.locator(".interval-line")).to_have_count(0)
    # The score, the band beside it, and where it stands inside the band (D078).
    expect(page.locator(".score")).to_have_text("3.62")
    expect(page.locator(".score-band")).to_have_text("B1")
    expect(page.locator(".band-place")).to_have_text("Cuối band, sắp lên B2")


def test_roboto_is_the_face_on_the_screen(browser, live_server):
    ctx = desktop(browser, live_server)
    fonts: list[str] = []
    try:
        page = ctx.new_page()
        page.on("request", lambda req: fonts.append(req.url))
        page.goto("/login")
        wait_until(page, "document.fonts.status === 'loaded'")
        loaded = page.evaluate(
            "[...document.fonts].filter(f => f.family === 'Roboto' && f.status === 'loaded').length"
        )
        assert loaded >= 2  # latin and vietnamese: every Vietnamese page needs both
        family = page.evaluate("getComputedStyle(document.body).fontFamily")
        assert family.startswith("Roboto")
        woff2 = [url for url in fonts if url.endswith(".woff2")]
        assert woff2
        assert all(url.startswith(live_server.base_url + "/static/fonts/") for url in woff2)
    finally:
        ctx.close()
