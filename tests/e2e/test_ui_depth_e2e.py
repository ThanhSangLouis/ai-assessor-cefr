"""Layer 3 -- E2E for the look of D031: the 3D that follows the pointer, and stops when asked.

The pointer effects, the report's band podium and the font are only real in a
browser: a stylesheet test can say a rule exists, not that the scene turns, the
card settles back or Roboto is the face on the screen. Test case ids
(TC-UI-Exx) are listed in `docs/test/plans/TEST_PLAN_D031.md`.

Server, browser and helpers come from `test_practice_e2e.py`, as in the other
E2E modules.

Run:  pytest -m e2e   (developer machines only; CI skips this layer)
"""

from __future__ import annotations

import re
from urllib.parse import urlparse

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
            "overall_score": 3.62,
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
    expect(page.locator(".result-scene img")).to_have_attribute("src", re.compile("mascot-snow"))
    steps = page.locator(".summit-step")
    expect(steps.locator("span")).to_have_text(["A1", "A2", "B1", "B2", "C1", "C2"])
    expect(page.locator(".summit-step[data-current=true] span")).to_have_text("B1")
    expect(page.locator(".interval-line")).to_have_count(0)
    # The score, the band beside it, and where it stands inside the band (D078).
    expect(page.locator(".score")).to_have_text("3.62")
    expect(page.locator(".score-band")).to_have_text("B1")
    expect(page.locator(".band-place")).to_have_text("Đang tiến gần B2")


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


def _machine_result(live_server, response_id: str, task_id: str, score: float, band: str) -> None:
    """A clean machine result on a response submitted through the API: the fake
    recogniser's transcript is never scored, so the score is set where the
    pipeline writes it (`assessment`, `status`, `reasons`, `qc.qc_status`)."""
    from aicefr.storage.db import database

    responses = database(live_server.db_path)["response"]
    doc = responses.find_one({"response_id": response_id})
    assessment = {
        **(doc.get("assessment") or {"model_version": "test"}),
        "overall_score": score,
        "overall_band": band,
        "teacher_verified": False,
    }
    responses.update_one(
        {"response_id": response_id},
        {
            "$set": {
                "assessment": assessment,
                "task_id": task_id,
                "status": "COMPLETED",
                "reasons": [],
                "audio_quality": {**(doc.get("audio_quality") or {}), "qc_status": "PASS"},
            }
        },
    )


def test_a_teacher_opens_the_responses_behind_a_level_and_confirms_one(context, live_server):
    """SCRUM-187 (TC-LV-E02): "Sát ngưỡng" on the roster leads to the responses
    the level was read from, and listening to one can end in a decision."""
    learner = context.new_page()
    email = live_server.account()
    login(learner, live_server, email, "/")
    tasks = [t["task_id"] for t in learner.request.get("/api/v1/tasks").json()][:3]
    assert len(tasks) == 3, "cần ba đề đang mở để dựng một trình độ"
    ids = []
    for task in tasks:
        r = learner.request.post(
            "/api/v1/responses",
            multipart={
                "task_id": task,
                "audio": {
                    "name": "answer.wav",
                    "mimeType": "audio/wav",
                    "buffer": (live_server.files / "full-35s.wav").read_bytes(),
                },
            },
        )
        assert r.status == 202, r.text()
        ids.append(r.json()["response_id"])
    for rid, task in zip(ids, tasks, strict=True):
        _machine_result(live_server, rid, task, 3.7, "B1")
    quiet = live_server.account("student")

    teacher = context.browser.new_context(base_url=live_server.base_url).new_page()
    try:
        gv = live_server.account("teacher")
        cid = live_server.teach(gv, email, quiet)
        login(teacher, live_server, gv, f"/teach/classes/{cid}")

        # The roster: one band, the mark for a level close to a threshold, and
        # a way to the responses; a student without enough responses has none.
        row = teacher.locator("tbody tr", has_text=email)
        expect(row.locator(".band-chip[data-band='B1']")).to_be_visible()
        expect(row.locator(".badge.is-near")).to_have_text("Sát ngưỡng")
        other = teacher.locator("tbody tr", has_text=quiet)
        expect(other).to_contain_text("chưa đủ bài")
        expect(other.locator(".badge.is-near, button[data-level]")).to_have_count(0)

        # "Bài nói" lists every response, even before there is a level.
        talks_row = teacher.locator("tr[id^='talks-']")
        quiet_talks = other.get_by_role("button", name="Bài nói")
        quiet_talks.click()
        expect(talks_row).to_contain_text("chưa nộp bài nào")
        quiet_talks.click()
        talks = row.get_by_role("button", name="Bài nói")
        talks.click()
        expect(talks).to_have_attribute("aria-expanded", "true")
        expect(talks_row.locator(".level-response")).to_have_count(3)
        talks.click()
        expect(talks_row).to_have_count(0)

        opener = row.get_by_role("button", name="Xem 3 bài")
        expect(opener).to_have_attribute("aria-expanded", "false")
        listed = teacher.locator("tr.level-detail .level-response")
        expect(listed.first).to_be_hidden()
        opener.click()
        expect(opener).to_have_attribute("aria-expanded", "true")
        expect(listed).to_have_count(3)
        expect(listed.locator(".badge", has_text="Máy chấm")).to_have_count(3)

        # Newest first; it opens on the review screen, which knows the way back.
        newest = ids[-1]
        link = listed.first.get_by_role("link")
        expect(link).to_have_attribute("href", f"/teach/review/{newest}?roster={cid}")
        link.click()
        teacher.wait_for_url(re.compile(rf"/teach/review/{newest}\?roster="))
        expect(teacher.locator(".crumb a")).to_have_attribute("href", f"/teach/classes/{cid}")
        expect(teacher.locator("#save-button")).to_be_enabled()

        # A band moved without a number would leave the level without this response: say so.
        hint = teacher.locator("#bd-hint")
        expect(hint).to_be_hidden()
        teacher.locator("#bd").select_option("B2")
        expect(hint).to_be_visible()
        teacher.locator("#sc").fill("4")
        expect(hint).to_be_hidden()
        teacher.locator("#ly").fill("Đã nghe lại: máy chấm thấp hơn thực tế.")
        teacher.locator("#save-button").click()
        teacher.wait_for_url(lambda url: urlparse(url).path == f"/teach/classes/{cid}")

        # Back on the roster the level reads the teacher's score: (4.0 + 3.7 + 3.7) / 3 is B2.
        row = teacher.locator("tbody tr", has_text=email)
        expect(row.locator(".band-chip[data-band='B2']")).to_be_visible()
        row.get_by_role("button", name="Xem 3 bài").click()
        listed = teacher.locator("tr.level-detail .level-response")
        expect(listed.locator(".badge", has_text="Đã xác nhận")).to_have_count(1)
        expect(listed.locator(".badge", has_text="Máy chấm")).to_have_count(2)

        # Decided once: the same response opens to be read, not decided again.
        teacher.goto(f"/teach/review/{newest}?roster={cid}")
        expect(teacher.locator("#decided-note")).to_contain_text("đã có quyết định")
        expect(teacher.locator("#save-button")).to_have_count(0)
    finally:
        teacher.context.close()


def test_a_result_without_a_score_is_scored_or_closed_never_agreed_with(context, live_server):
    """SCRUM-189: the machine left a result with no score and no band.

    The review screen used to offer "Đồng ý với kết quả AI" for it, and pressing
    it stored a verified response with no score, for good. Now it says the
    machine could not score, and the teacher scores it or closes it.
    """
    learner = context.new_page()
    email = live_server.account()
    login(learner, live_server, email, "/")
    task = learner.request.get("/api/v1/tasks").json()[0]["task_id"]
    r = learner.request.post(
        "/api/v1/responses",
        multipart={
            "task_id": task,
            "audio": {
                "name": "answer.wav",
                "mimeType": "audio/wav",
                "buffer": (live_server.files / "full-35s.wav").read_bytes(),
            },
        },
    )
    assert r.status == 202, r.text()
    rid = r.json()["response_id"]
    responses = database(live_server.db_path)["response"]
    for _ in range(100):
        doc = responses.find_one({"response_id": rid})
        if doc["status"] not in ("QUEUED", "RUNNING"):
            break
        learner.wait_for_timeout(100)
    # What the stand-in recogniser's transcript gets: a result, and no score in it.
    assert doc["status"] == "REVIEW_REQUIRED"
    assert doc["assessment"] is not None and doc["assessment"]["overall_score"] is None

    teacher = context.browser.new_context(base_url=live_server.base_url).new_page()
    try:
        gv = live_server.account("teacher")
        live_server.teach(gv, email)
        login(teacher, live_server, gv, f"/teach/review/{rid}")
        expect(teacher.locator("#save-button")).to_be_enabled()
        expect(teacher.locator(".notice", has_text="Máy không chấm được bài này")).to_be_visible()
        expect(teacher.locator("#agree-button")).to_have_count(0)
        expect(teacher.locator("#close-button")).to_be_enabled()

        # A decision with neither a score nor a band is refused, and says why.
        teacher.locator("#ly").fill("Đã nghe lại toàn bài.")
        teacher.locator("#save-button").click()
        expect(teacher.locator("#tb .error")).to_contain_text("máy không chấm được bài này")
        assert responses.find_one({"response_id": rid})["status"] == "REVIEW_REQUIRED"

        teacher.locator("#close-button").click()
        teacher.wait_for_url(lambda url: urlparse(url).path != f"/teach/review/{rid}")
        closed = responses.find_one({"response_id": rid})
        assert closed["status"] == "REJECTED"
        assert not closed["assessment"].get("teacher_verified")
    finally:
        teacher.context.close()
