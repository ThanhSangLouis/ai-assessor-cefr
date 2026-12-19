"""Layer 3 -- E2E for the interface redesign (D024).

Each test walks one of the paths the redesign changed, as a user would: log in
through the form, click, record with the fake microphone or pick a file, and
read what is on screen. Test case ids (TC-UI-Exx) are listed in
`docs/test/plans/TEST_PLAN_UI.md`.

The server, browser and login helpers come from `test_practice_e2e.py` rather
than from a `conftest.py` (that module's docstring says why). Importing them
gives this module its own session server, so state changed here -- a QC
threshold, the queue -- never leaks into the practice tests.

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

pytestmark = pytest.mark.e2e


def login_home(page, server, name: str, home: str) -> None:
    """Log in WITHOUT `?next=`, and wait for the role's own start page."""
    page.goto("/login")
    page.get_by_label("Email", exact=True).fill(name)
    page.get_by_label("Mật khẩu", exact=True).fill(server.password)
    page.get_by_role("button", name="Đăng nhập", exact=True).click()
    page.wait_for_url(lambda url: urlparse(url).path == home)


def student_page(context, live_server, path: str = "/"):
    page = context.new_page()
    login(page, live_server, live_server.account(), path)
    return page


def navigation_links(page):
    return page.locator(".site-nav a")


def recorder_ready(page) -> bool:
    """Wait for /api/v1/health to switch the recorder on or off; True if on."""
    # The submit screen is drawn by React after its module loads (SCRUM-208), so
    # the recorder's markup may not be in the page yet when this is asked.
    expect(page.locator("#rec-live")).to_be_attached()
    wait_until(
        page,
        "!document.getElementById('rec-live').hidden"
        " || !document.getElementById('recorder-off').hidden",
    )
    # Hidden by the page's own step (D093) is still switched on.
    return page.evaluate("!document.getElementById('rec-live').hidden")


def submit_assessment(page, live_server) -> str:
    """Upload a file on the submit page, listen-back step, submit; return the id."""
    if urlparse(page.url).path != "/":
        page.goto("/")
    expect(page.locator(".task")).not_to_have_count(0)
    page.get_by_role("button", name="Nói về đề này").click()  # D093: one step at a time
    page.set_input_files("#audio", str(live_server.files / "full-35s.wav"))
    expect(page.locator("#rec-take")).to_contain_text("full-35s.wav")
    expect(page.locator("#rec-upload")).to_be_hidden()
    expect(page.locator("#step-nav-3")).to_have_attribute("aria-current", "step")
    page.get_by_role("button", name="Nộp bài và chấm").click()
    page.wait_for_url(re.compile(r"/responses/[0-9a-f]+$"), timeout=30_000)
    # Wait for the lazy-loaded report itself before callers can navigate away.
    expect(page.locator("#report-summary")).to_be_visible(timeout=30_000)
    return urlparse(page.url).path.rsplit("/", 1)[1]


# ---------------------------------------------------------------- shell


def test_each_role_sees_only_its_own_navigation_and_lands_on_its_home(context, live_server):
    student = context.new_page()
    login_home(student, live_server, live_server.account(), "/practice")
    # D068: one "Kết quả" entry; D075: no "Bài được giao" any more; D109: "Lớp của
    # tôi"; "Lượt của tôi" shows only where runs are counted.
    expect(navigation_links(student)).to_have_text(
        ["Lộ trình học", "Nộp bài", "Kết quả", "Lớp của tôi"]
    )
    expect(student.locator(".site-nav a[href='/my-assignments']")).to_have_count(0)

    teacher = context.browser.new_context(base_url=live_server.base_url).new_page()
    try:
        login_home(teacher, live_server, live_server.account("teacher"), "/teach/review")
        # D054 added the classes, D076 the prompts by band; D078 took the blind rating
        # away. SCRUM-165: ordered by use; staff spend no runs, so no "Lượt của tôi".
        expect(navigation_links(teacher)).to_have_text(
            [
                re.compile(r"^Hàng đợi duyệt"),
                "Thống kê",
                "Lớp học",
                "Đề đánh giá",
                "Lộ trình luyện",
            ]
        )
        expect(teacher.locator(".site-nav a[href='/rate']")).to_have_count(0)
        teacher.get_by_role("link", name=re.compile("SpeakUp")).click()
        teacher.wait_for_url(lambda url: urlparse(url).path == "/teach/review")
    finally:
        teacher.context.close()

    # SCRUM-165: the administrator's own work first, then the teaching pages.
    admin = context.browser.new_context(base_url=live_server.base_url).new_page()
    try:
        login_home(admin, live_server, live_server.account("admin"), "/admin")
        expect(navigation_links(admin)).to_have_text(
            [
                "Tổng quan",
                "Tài khoản",
                "Đơn hàng",
                "AI viết lại",
                "Mô hình",
                "Cấu hình",
                "Thực nghiệm",
                re.compile(r"^Hàng đợi duyệt"),
                "Thống kê",
                "Lớp học",
                "Đề đánh giá",
                "Lộ trình luyện",
            ]
        )
        expect(admin.locator(".app-sidebar .nav-group")).to_have_text(
            [re.compile("quản trị", re.I), re.compile("giảng dạy", re.I)]
        )
        expect(admin.locator(".site-nav a[href='/credits']")).to_have_count(0)
    finally:
        admin.context.close()


def test_account_menu_holds_theme_and_sign_out(context, live_server):
    page = student_page(context, live_server, "/practice")
    menu = page.locator("details.account-menu")
    page.locator("details.account-menu > summary").click()
    # D064: no terms page any more, so no link to one.
    expect(menu.get_by_role("link", name="Điều khoản sử dụng")).to_have_count(0)
    expect(menu.get_by_role("button", name="Đăng xuất")).to_be_visible()
    before = page.evaluate("document.documentElement.getAttribute('data-theme')")
    page.locator("#theme-toggle").click()
    after = page.evaluate("document.documentElement.getAttribute('data-theme')")
    assert {before, after} == {"light", "dark"}
    page.keyboard.press("Escape")
    expect(menu).not_to_have_attribute("open", "")
    expect(menu.get_by_role("button", name="Đăng xuất")).to_be_hidden()


# ---------------------------------------------------------------- recorder


def student_with_recording(context, live_server):
    page = context.new_page()
    # The browser uses its fake mic. These tests stop before any upload.
    page.route("**/api/v1/health", lambda route: route.fulfill(json={"recording_enabled": True}))
    login(page, live_server, live_server.account("student"), "/")
    return page


@pytest.mark.parametrize(
    ("action", "state"),
    [
        pytest.param("Huỷ", "idle", id="TC_SUBMIT_N01"),
        pytest.param("Nói ngay", "recording", id="TC_SUBMIT_N02"),
    ],
)
def test_preparation_can_be_cancelled_or_finished_early(context, live_server, action, state):
    page = student_with_recording(context, live_server)
    page.get_by_role("button", name="Nói về đề này").click()
    prepare = page.get_by_role("button", name=re.compile(r"Ghi âm sau \d+ giây"))
    prepare.click()
    page.get_by_role("button", name=action, exact=True).click()
    expect(page.get_by_role("button", name="Nói ngay", exact=True)).to_be_hidden()
    expect(page.locator("#rec")).to_have_attribute("data-state", state)
    if state == "recording":
        expect(page.get_by_role("button", name="Dừng ghi âm")).to_be_visible()
    else:
        expect(prepare).to_be_visible()


def test_tc_submit_n03_and_n04_replace_and_pause_a_take(context, live_server):
    page = student_page(context, live_server)
    page.get_by_role("button", name="Nói về đề này").click()
    recording = (live_server.files / "full-35s.wav").read_bytes()
    file_input = page.locator("#audio")
    file_input.set_input_files({"name": "bai-a.wav", "mimeType": "audio/wav", "buffer": recording})
    take = page.locator("#rec-take")
    expect(take).to_contain_text("bai-a.wav")

    page.get_by_role("button", name="Chọn file khác").click()
    file_input.set_input_files({"name": "bai-b.wav", "mimeType": "audio/wav", "buffer": recording})
    expect(take).to_contain_text("bai-b.wav")
    expect(take).not_to_contain_text("bai-a.wav")
    play = page.get_by_role("button", name="Phát bài nói")
    play.click()
    expect(page.locator(".sb-times span").first).not_to_have_text("0:00")
    page.get_by_role("button", name="Tạm dừng").click()
    expect(play).to_be_visible()


def test_tc_submit_e01_cancelling_a_prompt_change_keeps_the_take(context, live_server):
    page = student_page(context, live_server)
    page.get_by_role("button", name="Nói về đề này").click()
    task_id = page.locator("#task_id").input_value()
    page.set_input_files("#audio", str(live_server.files / "full-35s.wav"))
    page.once("dialog", lambda dialog: dialog.dismiss())
    page.get_by_role("button", name="Đổi đề", exact=True).click()
    expect(page.locator("#task_id")).to_have_value(task_id)
    expect(page.locator("#rec-take")).to_contain_text("full-35s.wav")
    expect(page.get_by_role("button", name="Phát bài nói")).to_be_visible()


def test_tc_sp_a05_failed_upload_stays_on_the_submit_page(context, live_server):
    page = student_page(context, live_server)
    page.get_by_role("button", name="Nói về đề này").click()
    page.set_input_files("#audio", str(live_server.files / "full-35s.wav"))
    page.route("**/api/v1/responses", lambda route: route.abort("internetdisconnected"))
    page.get_by_role("button", name="Nộp bài và chấm").click()
    expect(page.get_by_text("Không kết nối được máy chủ. Bài chưa được gửi đi.")).to_be_visible()
    expect(page).to_have_url("/")
    expect(page.locator("#rec-take")).to_contain_text("full-35s.wav")


def test_recording_waits_for_listen_back_before_anything_is_sent(context, live_server):
    page = student_with_recording(context, live_server)
    sent = []
    page.on("request", lambda r: sent.append(r.url) if "/api/v1/responses" in r.url else None)

    page.get_by_role("button", name="Nói về đề này").click()  # D093: one step at a time
    page.get_by_role("button", name="Bắt đầu ghi âm").click()
    page.wait_for_timeout(1_500)
    page.get_by_role("button", name="Dừng ghi âm").click()

    expect(page.get_by_role("button", name="Phát bài nói")).to_be_visible()
    # Since D092 a take under the shortest length cannot be sent at all.
    expect(page.get_by_role("button", name="Nộp bài và chấm")).to_be_disabled()
    expect(page.get_by_role("button", name="Ghi lại")).to_be_visible()
    expect(page.locator("#rec-verdict")).to_contain_text("Bản ghi quá ngắn")
    # A second press of the space bar must neither discard nor send the take.
    page.mouse.click(5, 400)
    page.keyboard.press("Space")
    expect(page.locator("#rec")).to_have_attribute("data-state", "review")
    assert sent == []

    # Since D093 "Ghi lại" drops the take and waits; the mic starts the next one.
    page.get_by_role("button", name="Ghi lại").click()
    expect(page.locator("#rec")).to_have_attribute("data-state", "idle")
    page.get_by_role("button", name="Bắt đầu ghi âm").click()
    expect(page.locator("#rec")).to_have_attribute("data-state", "recording")
    page.get_by_role("button", name="Dừng ghi âm").click()
    expect(page.locator("#rec")).to_have_attribute("data-state", "review")
    assert sent == []


def test_uploaded_file_is_heard_back_then_submitted_to_a_report(context, live_server):
    page = student_page(context, live_server, "/")
    page.get_by_role("button", name="Nói về đề này").click()  # D093: one step at a time
    if recorder_ready(page):
        page.locator("#sb-file-mode").click()
        expect(page.locator("#rec-button")).to_be_hidden()
        expect(page.locator("#sb-file-mode")).to_have_attribute("aria-pressed", "true")
    expect(page.locator("#dropzone")).to_be_visible()
    page.set_input_files("#audio", str(live_server.files / "full-35s.wav"))
    expect(page.locator("#rec-take")).to_contain_text("full-35s.wav")
    expect(page.locator(".sb-times span").last).to_have_text("0:35")
    expect(page.get_by_role("button", name="Chọn file khác")).to_be_visible()
    page.get_by_role("button", name="Nộp bài và chấm").click()
    page.wait_for_url(re.compile(r"/responses/[0-9a-f]+$"), timeout=30_000)
    # The next step sits in the result card: a practice link for a student.
    practise = page.locator(".result-actions .next-step a").first
    expect(practise).to_have_attribute("href", re.compile(r"^/practice"))
    # D068: the result, what to work on, the recording.
    expect(page.locator("#report-evidence audio")).to_be_attached()
    # SCRUM-195: the machine's workings (versions, audio measurements) are for
    # the teacher and the administrator; a learner's report does not carry them.
    expect(page.locator("#report-detail")).to_have_count(0)
    expect(page.locator(".page-head")).not_to_contain_text("Mã bài")
    expect(page.locator(".page-tools a[download]")).to_have_count(0)
    expect(page.locator(".site-nav a[aria-current='page']")).to_have_text(re.compile("Kết quả"))


def test_tc_result_n04_play_the_submitted_recording(context, live_server):
    page = student_page(context, live_server)
    submit_assessment(page, live_server)
    audio = page.locator("#report-evidence audio")
    expect(audio).to_be_attached()
    # Use the rendered player after its metadata has loaded, like a learner.
    play = page.get_by_role("button", name="Phát bài nói", exact=True)
    expect(play).to_be_visible(timeout=15_000)
    play.click()
    wait_until(page, "document.querySelector('#report-evidence audio')?.currentTime > 0")
    page.get_by_role("button", name="Tạm dừng", exact=True).click()
    expect(audio).to_have_js_property("paused", True)
    paused_at = audio.evaluate("audio => audio.currentTime")
    assert (
        audio.evaluate(
            "async audio => { await new Promise(resolve => setTimeout(resolve, 250)); "
            "return audio.paused && audio.currentTime; }"
        )
        == paused_at
    )


def test_back_from_a_report_returns_to_the_submit_page_for_another_take(context, live_server):
    """The page that waits for the result must not stay in the history.

    It sent the browser on to the report with a new history entry, so Back from
    the report landed on it and it sent the browser to the same report again:
    a learner could not go back and record the task once more.
    """
    page = student_page(context, live_server, "/")
    page.get_by_role("button", name="Nói về đề này").click()
    page.set_input_files("#audio", str(live_server.files / "full-35s.wav"))
    page.get_by_role("button", name="Nộp bài và chấm").click()
    page.wait_for_url(re.compile(r"/responses/[0-9a-f]+$"), timeout=30_000)
    expect(page.locator("#report-summary")).to_be_visible()
    first = page.url

    page.go_back()
    page.wait_for_url(lambda url: urlparse(url).path == "/", timeout=10_000)
    # The recorder is as new: nothing left of the take that was sent.
    page.get_by_role("button", name="Nói về đề này").click()
    expect(page.locator("#rec")).to_have_attribute("data-state", "idle")
    page.set_input_files("#audio", str(live_server.files / "full-35s.wav"))
    page.get_by_role("button", name="Nộp bài và chấm").click()
    page.wait_for_url(re.compile(r"/responses/[0-9a-f]+$"), timeout=30_000)
    assert page.url != first


def test_saying_the_task_again_from_a_report_sends_a_new_answer_to_be_scored(context, live_server):
    """ "Nói lại đề này" opens the same task on the submit page.

    It used to open the three-round drill, which measures pace and pauses and
    gives no score: the learner said the task again and got no new result.
    """
    page = student_page(context, live_server, "/")
    tasks = page.locator(".task")
    expect(tasks).not_to_have_count(0)
    second = tasks.nth(1)
    task_id = second.locator("input").get_attribute("value")
    second.click()
    page.get_by_role("button", name="Nói về đề này").click()
    page.set_input_files("#audio", str(live_server.files / "full-35s.wav"))
    page.get_by_role("button", name="Nộp bài và chấm").click()
    page.wait_for_url(re.compile(r"/responses/[0-9a-f]+$"), timeout=30_000)
    first = page.url

    again = page.locator(".result-actions").get_by_role("link", name="Nói lại đề này")
    expect(again).to_have_attribute("href", f"/?task={task_id}")
    again.click()
    # The same task, already at the recording step (the recorder is there whether or
    # not this server can record live, so the check does not need ffmpeg).
    expect(page.locator("#task_id")).to_have_value(task_id)
    expect(page.locator("#rec")).to_be_visible()
    page.set_input_files("#audio", str(live_server.files / "full-35s.wav"))
    page.get_by_role("button", name="Nộp bài và chấm").click()
    page.wait_for_url(re.compile(r"/responses/[0-9a-f]+$"), timeout=30_000)
    assert page.url != first
    # Two answers to this task now, each with its own report.
    mine = page.request.get("/api/v1/me/responses").json()
    assert [r["task_id"] for r in mine].count(task_id) >= 2


def test_the_word_bands_lead_to_the_ai_rewrite_and_its_new_words(context, live_server):
    """D125. The words of the answer, then the way to practise higher ones.

    The language model is not part of this server, so what the coach endpoint
    answers is set here, in the shapes `coach_api` sends (`test_d069_coach.py`
    holds the endpoint itself to them). The report's score and word count are
    set too: the stand-in models of this server leave the answer unscored, and
    an unscored answer shows no words.
    """
    page = student_page(context, live_server, "/")
    rid = submit_assessment(page, live_server)
    coach = {"next_band": None, "upgrade": None, "can_upgrade": False, "upgrade_to": None}

    basic: dict[str, list[str]] = {}  # the A1 and A2 words, once the result keeps them

    def report(route):
        body = route.fetch().json()
        body["status"] = "COMPLETED"
        body["assessment"].update(overall_score=3.2, overall_band="B1")
        body["speech_recognition"] = {
            "text": " ".join(
                ["designer", "<b>honestly</b>", "employer", *basic.get("A1", []), "useful"]
            ),
            "words": [],
        }
        body["assessment"]["vocabulary"] = {
            "word_list_version": "test",
            "total_words": 60,
            "counts": {"A1": 30, "A2": 6, "B1": 2, "B2": 1, "C1": 0, "C2": 0},
            "words": {**basic, "B1": ["designer", "<b>honestly</b>"], "B2": ["employer"]},
            "band": "A2",
            "needed": 3,
            "is_short": False,
        }
        route.fulfill(json=body)

    page.route(re.compile(rf"/api/v1/responses/{rid}$"), report)
    page.route(re.compile(rf"/api/v1/responses/{rid}/coach$"), lambda r: r.fulfill(json=coach))

    # No rewrite to offer: the words in their own card, and nothing under them.
    page.reload()
    card = page.locator("#report-coach")
    expect(card.get_by_role("heading", level=2)).to_have_text("Vốn từ trong bài")
    card.locator(".report-vocab summary").click()
    rows = card.locator(".report-vocab .vocab-words li")
    expect(rows).to_have_count(3)
    expect(rows.nth(0)).to_have_text(re.compile(r"A1–A2\s*36 từ"))
    expect(rows.nth(1)).to_contain_text("<b>honestly</b>")  # shown as text, not as markup
    expect(page.locator("#coach-body")).to_be_empty()

    # A result that keeps the basic words lists them, A to Z whatever order the
    # result holds them in: a dozen of a band in the row, the rest it holds
    # behind "và N từ khác", the rest it does not hold only counted.
    letters = [chr(ord("a") + i) * 3 for i in range(14)]  # aaa .. nnn
    basic.update(A1=letters[::-1], A2=["useful"])
    page.reload()
    expect(rows).to_have_count(4)
    a1, a2 = rows.nth(0), rows.nth(1)
    expect(a1).to_contain_text(re.compile(r"A1\s*30 từ"))
    card.locator(".report-vocab summary").click()
    shown = a1.locator(".vocab-chips > .word-chip")
    expect(shown.first).to_be_visible()
    expect(shown).to_have_text(letters[:12], use_inner_text=True)
    toggle = a1.get_by_role("button", name="và 18 từ khác")
    expect(toggle).to_have_attribute("aria-expanded", "false")
    expect(a1.get_by_text("nnn", exact=True)).to_be_hidden()
    toggle.click()
    expect(a1.get_by_text("nnn", exact=True)).to_be_visible()
    expect(a1.locator(".vocab-rest .vocab-more")).to_have_text("và 16 từ khác")
    closing = a1.get_by_role("button", name="Thu gọn")
    expect(closing).to_have_attribute("aria-expanded", "true")
    closing.click()
    expect(a1.get_by_text("nnn", exact=True)).to_be_hidden()
    expect(a2).to_have_text(re.compile(r"A2\s*6 từ\s*useful\s*và 5 từ khác"))

    # A rewrite can be made: the button under the words names the band it aims at.
    coach.update(can_upgrade=True, upgrade_to="B2")
    page.reload()
    expect(card.get_by_role("button", name="AI viết lại bài này ở mức B2")).to_be_visible()
    # Next to the button there is the price when one applies, and nothing else.
    expect(card.locator(".coach-upgrade-row .small-note")).to_have_count(0)
    coach.update(price={"runs": 1, "covered_by_run": False})
    page.reload()
    expect(card.locator(".coach-upgrade-row .small-note")).to_have_text(
        "1 lượt, chỉ trừ khi AI viết xong"
    )
    expect(page.locator("#coach-new-words")).to_have_count(0)

    # The rewrite exists: the words it adds by band, counted in full.
    listed = [f"word{i}" for i in range(12)]
    coach.update(
        can_upgrade=False,
        upgrade={
            "from_band": "B1",
            "to_band": "B2",
            "rewritten_text": "In my view, the salary is flexible.",
            "changes": [],
            "phrases": [],
            "new_words": {"counts": {"B1": 15, "B2": 1}, "words": {"B1": listed, "B2": ["salary"]}},
        },
    )
    page.reload()
    expect(card.locator("#coach-upgrade-h")).to_contain_text("ở mức B2")
    expect(card.get_by_role("button", name=re.compile("AI viết lại"))).to_have_count(0)
    card.locator(".speech-rewrite summary").click()
    added = page.locator("#coach-new-words + .vocab-words li")
    expect(added).to_have_count(2)
    expect(added.nth(0)).to_contain_text("15 từ")
    expect(added.nth(0).locator(".word-chip")).to_have_count(12)
    expect(added.nth(0).locator(".vocab-more")).to_have_text("và 3 từ khác")
    expect(added.nth(1).locator(".vocab-more")).to_have_count(0)
    expect(added.nth(1)).to_have_text(re.compile(r"B2\s*1 từ\s*salary"))
    # The three-round drill is offered here, and named as practice without a score.
    drill = card.locator(".coach-drill")
    expect(drill.get_by_role("link", name="Luyện nói lại 3 lượt")).to_have_attribute(
        "href", f"/responses/{rid}/retell"
    )
    expect(drill).to_contain_text("không chấm điểm")

    # A rewrite that adds no such word, or one made with the word count off
    # (no `new_words` at all): the rewrite, with no word list.
    coach["upgrade"]["new_words"] = {"counts": {}, "words": {}}
    page.reload()
    expect(card.locator("#coach-upgrade-h")).to_be_visible()
    expect(page.locator("#coach-new-words")).to_have_count(0)
    del coach["upgrade"]["new_words"]
    page.reload()
    expect(card.locator("#coach-upgrade-h")).to_contain_text("ở mức B2")
    expect(page.locator("#coach-new-words")).to_have_count(0)


def test_a_learner_report_is_the_result_the_words_and_the_recording(context, live_server):
    """D126. Three cards; the measurements and the comments are the staff's.

    The score, the comments and the evidence are set here, as in the test above:
    the stand-in models of this server leave an answer unscored.
    """
    page = student_page(context, live_server, "/")
    rid = submit_assessment(page, live_server)
    coach = {
        "next_band": {
            "from_band": "B1",
            "to_band": "B2",
            "gap": 0.3,
            "enough": True,
            "targets": [
                {
                    "label": "Tốc độ nói",
                    "now": 90,
                    "target": 110,
                    "unit": "từ/phút",
                    "direction": "up",
                }
            ],
        },
        "upgrade": None,
        "can_upgrade": True,
        "upgrade_to": "B2",
        "price": None,
    }

    def report(route):
        body = route.fetch().json()
        body["status"] = "COMPLETED"
        body["assessment"].update(
            overall_score=3.2,
            overall_band="B1",
            vocabulary=None,  # as with the word count off: the card is the rewrite's alone
            weakest_criteria=["fluency"],
            comments=[
                {"criterion": "range", "text": "Từ còn lặp.", "evidence_refs": []},
                {"criterion": "fluency", "text": "Bạn nói chậm.", "evidence_refs": []},
            ],
            priorities=[
                {"feature_name": "words_per_sec", "text": "Nói liền hơi hơn.", "impact": 0.21}
            ],
            evidence=[
                {
                    "evidence_id": "ev-01",
                    "kind": "pause",
                    "criterion": "fluency",
                    "start_s": 3.0,
                    "end_s": 5.0,
                    "note": "Ngừng 2 giây.",
                    "snippet": None,
                }
            ],
        )
        route.fulfill(json=body)

    page.route(re.compile(rf"/api/v1/responses/{rid}$"), report)
    page.route(re.compile(rf"/api/v1/responses/{rid}/coach$"), lambda r: r.fulfill(json=coach))
    page.reload()

    cards = page.locator("#evidence > .card")
    expect(cards).to_have_count(4)
    assert [c.get_attribute("id") for c in cards.all()] == [
        "report-summary",
        "report-evidence",
        "report-coach",
        None,  # next actions
    ]
    summary = page.locator("#report-summary")
    expect(summary.locator(".score")).to_have_text("3.20")
    expect(summary.locator(".score-band")).to_have_text("B1")
    # The "estimate" line is for the printed report, not for the screen.
    caption = summary.locator(".score-caption")
    expect(caption).to_be_hidden()
    expect(summary.get_by_role("link", name="Band nghĩa là gì?")).to_have_count(0)
    # On paper the report is the report (it used to print blank: the progress
    # page's print rule matched this page's "In / PDF" button by its id).
    page.emulate_media(media="print")
    expect(summary.locator(".score")).to_be_visible()
    expect(page.locator("#report-coach")).to_be_visible()
    expect(caption).to_be_visible()
    expect(caption).to_have_text("Ước lượng của máy cho riêng bài này · không phải chứng chỉ CEFR")
    page.emulate_media(media="screen")
    # D124: the learner's result is the level of several answers, shown under this one's score.
    strip = page.locator(".result-actions #level-strip")
    expect(strip).to_be_visible()
    expect(strip).to_contain_text("Trình độ hiện tại")
    # What to work on first: the comment on the weakest aspect, named, and the
    # measurement that costs most. Then three actions with one leading.
    focus = summary.locator(".focus")
    expect(focus.get_by_role("heading", level=3)).to_have_text("Cần cải thiện")
    expect(focus.locator(".comment")).to_have_count(1)
    expect(focus.locator(".comment")).to_have_text(re.compile(r"Độ trôi chảy\.\s*Bạn nói chậm\."))
    expect(focus.locator(".priority")).to_have_count(1)
    actions = page.locator(".result-actions .next-step .button-row a")
    assert [a.inner_text().strip() for a in actions.all()] == [
        "Luyện độ trôi chảy",
        "Nói lại đề này",
        "Bài mới",
    ]
    expect(page.locator(".result-actions .next-step a.button:not(.secondary)")).to_have_count(1)

    # Gone from a learner's report: the measurements, the comments, the list of
    # moments, the targets in numbers.
    for gone in (
        ".report-facts",
        ".next-step-line",
        "#report-comments",
        "#report-evidence-list",
        ".coach-targets",
        "#report-detail",
    ):
        expect(page.locator(gone)).to_have_count(0)
    expect(page.locator("#report-coach")).to_be_visible()
    expect(page.locator("#coach-h")).to_have_text("Nâng cấp bài nói")  # no word count here
    expect(page.get_by_role("button", name="AI viết lại bài này ở mức B2")).to_have_class(
        re.compile("secondary")
    )
    listen = page.locator("#report-evidence")
    expect(listen.get_by_role("heading", level=2)).to_have_text("Nghe lại")
    expect(listen.locator("audio")).to_be_attached()
    expect(listen.locator("#transcript-body")).to_be_hidden()
    url = page.url
    listen.locator(".speech-script summary").click()
    expect(listen.locator("#transcript-body")).to_be_visible()
    listen.locator(".speech-script summary").click()
    expect(listen.locator("#transcript-body")).to_be_hidden()
    expect(page).to_have_url(url)

    actions.get_by_text("Bài mới", exact=True).click()
    expect(page).to_have_url("/")
    expect(page.locator("#sb-choose")).to_be_visible()

    # The teacher opens the same report and still reads how the machine got there.
    staff = context.browser.new_context(base_url=live_server.base_url).new_page()
    gv = live_server.account("teacher")
    live_server.teach(gv, page.request.get("/api/v1/me").json()["email"])
    login(staff, live_server, gv, f"/responses/{rid}")
    staff.route(re.compile(rf"/api/v1/responses/{rid}$"), report)
    staff.route(re.compile(rf"/api/v1/responses/{rid}/coach$"), lambda r: r.fulfill(json=coach))
    staff.goto(f"/responses/{rid}")
    for kept in (
        ".report-facts",
        ".next-step-line",
        "#report-comments",
        "#report-evidence-list",
        ".coach-targets",
        "#report-detail",
    ):
        expect(staff.locator(kept)).to_have_count(1)
    expect(staff.locator(".focus")).to_have_count(0)
    expect(staff.locator("#report-comments .comment")).to_have_count(2)
    expect(staff.locator(".score-caption")).to_be_visible()
    expect(staff.locator(".score-caption")).to_contain_text("không phải chứng chỉ CEFR")
    expect(staff.get_by_role("link", name="Band nghĩa là gì?")).to_be_visible()
    expect(staff.get_by_role("link", name="Nói lại đề này")).to_have_count(0)
    staff.context.close()


@pytest.mark.parametrize(
    ("status", "reason", "message"),
    [
        pytest.param(
            "REVIEW_REQUIRED",
            "ASR_LOW_CONFIDENCE",
            "Giảng viên sẽ xem lại bài.",
            id="TC_RESULT_E01",
        ),
        pytest.param("REJECTED", "AUDIO_TOO_SHORT", "Bản ghi chưa dùng được.", id="TC_SP_A09"),
    ],
)
def test_a_report_without_a_score_explains_why(context, live_server, status, reason, message):
    page = student_page(context, live_server)
    rid = submit_assessment(page, live_server)

    def report(route):
        body = route.fetch().json()
        body.update(status=status, assessment=None, reasons=[reason])
        route.fulfill(json=body)

    page.route(f"**/api/v1/responses/{rid}", report)
    page.reload()
    summary = page.locator("#report-summary")
    expect(summary.get_by_text(message, exact=False)).to_be_visible()
    expect(summary.locator(".score, .score-band")).to_have_count(0)


def test_chosen_prompt_sits_above_the_record_button(context, live_server):
    page = student_page(context, live_server, "/")
    tasks = page.locator(".task")
    expect(tasks).not_to_have_count(0)
    second = tasks.nth(1)
    prompt = second.locator(".task-prompt").text_content().strip()
    second.click()
    page.get_by_role("button", name="Nói về đề này").click()  # D093: one step at a time
    expect(page.locator("#chosen-prompt .prompt-text")).to_have_text(prompt)
    expect(page.locator("#rec")).to_be_visible()
    expect(page.locator("#task_id")).to_have_value(second.locator("input").get_attribute("value"))


# ---------------------------------------------------------------- student lists


def test_my_responses_lists_assessments_without_a_kind_filter(context, live_server):
    page = student_page(context, live_server, "/")
    task_id = page.locator(".task input:checked").input_value()
    catalog = page.request.get("/api/v1/tasks")
    assert catalog.ok
    title = next(task["title"] for task in catalog.json() if task["task_id"] == task_id)
    response_id = submit_assessment(page, live_server)
    # D083: a practice task is refused; there is one kind of response left.
    r = page.request.post(
        "/api/v1/responses",
        multipart={
            "audio": {
                "name": "full-35s.wav",
                "mimeType": "audio/wav",
                "buffer": (live_server.files / "full-35s.wav").read_bytes(),
            },
            "task_id": "PR-COH-A2",
        },
    )
    assert r.status == 422

    page.goto("/my-responses")
    rows = page.locator(".rs-row")
    expect(rows).to_have_count(1)
    expect(rows.locator(".rs-task-copy b")).to_have_text(title)
    expect(rows.locator(".rs-task-copy small")).not_to_be_empty()
    expect(rows.locator(".rs-row-action")).to_have_attribute("href", f"/responses/{response_id}")
    expect(page.locator("#list-filter")).to_have_count(0)


def test_teacher_opens_the_next_free_response_and_reads_names_not_codes(context, live_server):
    learner = student_page(context, live_server, "/")
    submit_assessment(learner, live_server)
    teacher = context.browser.new_context(base_url=live_server.base_url).new_page()
    try:
        gv = live_server.account("teacher")
        live_server.teach(gv, learner.request.get("/api/v1/me").json()["email"])
        login(teacher, live_server, gv, "/teach/review")
        next_button = teacher.get_by_role("link", name="Duyệt bài tiếp theo")
        expect(next_button).not_to_have_attribute("aria-disabled", "true")
        next_button.click()
        teacher.wait_for_url(re.compile(r"/teach/review/[0-9a-f]+$"))
        machine = teacher.locator("#machine-score")
        expect(machine).to_contain_text("Chờ giảng viên duyệt")
        assert not re.search(r"\b[A-Z]+(?:_[A-Z]+)+\b", machine.inner_text())
        chip = teacher.locator("[data-reason]").first
        chip.click()
        expect(teacher.locator("#ly")).to_have_value(chip.get_attribute("data-reason"))
    finally:
        teacher.context.close()


# ---------------------------------------------------------------- admin


def test_admin_edits_a_threshold_and_the_submit_page_follows(context, live_server):
    admin = context.new_page()
    login(admin, live_server, live_server.account("admin"), "/admin")
    admin.goto("/admin#config")
    field = admin.locator("#cfg-min_duration_s")
    expect(field).to_have_value("20")
    try:
        field.fill("15")
        admin.get_by_role("button", name="Lưu ngưỡng mới").click()
        admin.locator("dialog.confirm-sheet").get_by_role("button", name="Lưu ngưỡng").click()
        expect(admin.locator("#config-body")).to_contain_text("qc-")
        # "/" sends an administrator to the admin screen (D026); a student, in a
        # context of their own, reads the new threshold on the submit page.
        ctx = context.browser.new_context(base_url=live_server.base_url)
        try:
            submitter = student_page(ctx, live_server, "/")
            expect(submitter.locator(".rec-upload .field-hint")).to_contain_text("15 đến")
        finally:
            ctx.close()
    finally:
        admin.goto("/admin#config")
        admin.locator("#cfg-min_duration_s").fill("20")
        admin.get_by_role("button", name="Lưu ngưỡng mới").click()
        admin.locator("dialog.confirm-sheet").get_by_role("button", name="Lưu ngưỡng").click()
        expect(admin.locator("#cfg-min_duration_s")).to_have_value("20")


def test_admin_activation_asks_first_and_only_compatible_models_offer_it(context, live_server):
    admin = context.new_page()
    login(admin, live_server, live_server.account("admin"), "/admin")
    # The admin areas are sidebar entries; models are one click away.
    admin.locator('#app-sidebar a[href="/admin/models"]').click()
    expect(admin.locator("#admin-root h1")).to_have_text("Mô hình")
    rows = admin.locator(".models-table tbody tr")
    expect(rows).not_to_have_count(0)
    active = admin.locator(".models-table tr.row-active")
    expect(active).to_have_count(1)
    for i in range(rows.count()):
        row = rows.nth(i)
        if "Không tương thích" in row.inner_text() or "Không nạp được" in row.inner_text():
            expect(row.get_by_role("button", name="Kích hoạt")).to_have_count(0)
    offer = admin.get_by_role("button", name="Kích hoạt").first
    if not offer.count():
        pytest.skip("chỉ có một mô hình dùng được")
    before = active.text_content() or ""
    offer.click()
    admin.locator("dialog.confirm-sheet").get_by_role("button", name="Huỷ").click()
    expect(active).to_have_text(before)


# ---------------------------------------------------------------- phone


@pytest.mark.parametrize("path", ["/", "/my-responses", "/my-progress"])
def test_phone_student_pages_keep_a_bottom_tab_bar_and_no_sideways_scroll(
    context, live_server, path
):
    page = context.new_page()
    page.set_viewport_size({"width": 375, "height": 812})
    login(page, live_server, live_server.account(), "/practice")
    page.goto(path)
    page.wait_for_load_state("networkidle")
    # Since Thắng's student navigation (f84b377) the bar is its own element.
    nav = page.locator(".app-tabbar")
    assert nav.evaluate("n => getComputedStyle(n).position") == "fixed"
    box = nav.bounding_box()
    assert box and abs(box["y"] + box["height"] - 812) < 2
    assert page.evaluate("document.scrollingElement.scrollWidth <= window.innerWidth")


def test_the_band_blocks_fit_a_narrow_phone(context, live_server):
    """The six 3D band blocks used to be wider than a phone and push the whole
    page sideways. The band page draws them with the same rules as the
    report's podium, which a fake-ASR answer (no score) does not reach."""
    page = context.new_page()
    page.set_viewport_size({"width": 340, "height": 740})
    login(page, live_server, live_server.account(), "/practice")
    page.goto("/bands")
    expect(page.locator(".cube-stage .cube").first).to_be_visible()
    assert page.evaluate("document.scrollingElement.scrollWidth <= window.innerWidth")
    right = page.evaluate(
        "Math.max(...[...document.querySelectorAll('.cube-stage .cube')]"
        ".map(c => c.getBoundingClientRect().right))"
    )
    assert right <= 340


def test_a_header_tab_marks_its_section_and_leaves_its_heading_in_view(context):
    """The guest bar's tabs used to keep the first one underlined wherever they
    led, and the sticky header covered the top of the section they jumped to."""
    page = context.new_page()
    page.set_viewport_size({"width": 1280, "height": 800})
    page.goto("/")
    for name, section in (("Phương pháp", "scaffolding-method"), ("Giảng viên", "for-teachers")):
        page.locator(".site-nav").get_by_role("link", name=name).click()
        page.wait_for_url(f"**/#{section}")
        tab = page.locator(".site-nav a[aria-current]")
        expect(tab).to_have_count(1)
        expect(tab).to_have_text(name)
        header = page.locator(".site-header").bounding_box()
        heading = page.locator(f"#{section} h2")
        wait_until(
            page,
            f"Math.abs(document.getElementById('{section}').getBoundingClientRect().top - 64) < 4",
        )
        assert heading.bounding_box()["y"] >= header["y"] + header["height"]


def test_the_progress_page_prints_as_a_report_not_as_the_screen(context, live_server):
    """ "In báo cáo" (or Ctrl+P) prints one summary page, not the screen's cards."""
    page = student_page(context, live_server, "/my-progress")
    report = page.locator("#print-report")
    expect(report).to_contain_text("Báo cáo tiến độ")  # built once the page has loaded
    assert report.evaluate("e => getComputedStyle(e).display") == "none"
    for tool in page.locator(".rs-actions .rs-ghost").all():
        assert tool.bounding_box()["height"] < 48  # one line each, label and icon (42px, SCRUM-156)

    page.emulate_media(media="print")
    expect(report).to_be_visible()
    expect(report.locator("h2")).to_have_text(["Kết quả", "Cần luyện tiếp", "Thành tựu"])
    expect(report).to_contain_text("không phải chứng chỉ CEFR")
    for screen_only in ("#progress-panel", "#achievements", ".site-header", ".rs-actions"):
        expect(page.locator(screen_only).first).to_be_hidden()
    assert report.evaluate("e => getComputedStyle(e).opacity") == "1"  # no half-run animation
