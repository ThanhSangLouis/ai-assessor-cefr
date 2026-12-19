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
    wait_until,
)
from test_ui_e2e import submit_assessment  # noqa: E402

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
    expect(page.get_by_role("link", name="Bài đã nộp")).to_have_attribute("href", "/my-responses")
    assert errors == []


def test_due_phrases_show_examples_and_advance_after_self_review(context, live_server):
    from aicefr.storage.repository import Repository

    page, errors = open_student_page(context, live_server, "/")
    rid = submit_assessment(page, live_server)
    Repository(live_server.db_path).save_upgrade(
        rid,
        {
            "rewritten_text": "On balance, I agree. We can make progress.",
            "phrases": [
                {"phrase": "on balance", "meaning_vi": "xét chung"},
                {"phrase": "make progress", "meaning_vi": "tiến bộ"},
            ],
        },
    )
    page.goto("/practice/phrases")
    today = page.get_by_role("region", name="Hôm nay")
    expect(today).to_contain_text("Còn 2 cụm hôm nay")
    expect(today.get_by_text("on balance", exact=True)).to_be_visible()
    expect(today.get_by_text("xét chung", exact=True)).to_be_visible()

    example = today.locator(".phrase-example p")
    expect(example).to_contain_text("On balance, I agree.")
    expect(example).to_be_hidden()
    today.get_by_text("Câu mẫu trong bài của bạn").click()
    expect(example).to_be_visible()

    today.get_by_role("button", name="Nói được", exact=True).click()
    expect(today.get_by_text("make progress", exact=True)).to_be_visible()
    expect(today.get_by_text("on balance", exact=True)).to_have_count(0)
    expect(today).to_contain_text("Còn 1 cụm hôm nay")
    today.get_by_role("button", name="Chưa nhớ", exact=True).click()
    expect(today).to_contain_text("Xong phần hôm nay")
    assert errors == []


@pytest.mark.parametrize(
    ("screen", "message"),
    [
        pytest.param("retell", "Không mở được đề này", id="TC_RETELL_A01"),
        pytest.param("drill", "Không mở được bài này", id="TC_DRILL_A01"),
    ],
)
def test_missing_response_is_explained_on_practice_screens(context, live_server, screen, message):
    page, errors = open_student_page(context, live_server, f"/responses/NOPE-404/{screen}")
    expect(page.get_by_role("heading", name=message)).to_be_visible()
    assert errors == []


def test_retell_shows_the_original_prompt_and_advances_after_the_first_recording(
    context, live_server
):
    from aicefr.storage.repository import Repository

    page, _ = open_student_page(context, live_server, "/")
    rid = submit_assessment(page, live_server)
    repo = Repository(live_server.db_path)
    repo.col("response").update_one({"response_id": rid}, {"$set": {"status": "COMPLETED"}})
    repo.save_upgrade(rid, {"rewritten_text": "I enjoy learning English."})
    source = page.request.get(f"/api/v1/learn/retell/{rid}")
    assert source.ok

    page.goto(f"/responses/{rid}/retell")
    expect(page.locator("#retell-prompt")).to_have_text(source.json()["prompt"])
    rounds = page.get_by_role("list", name="Ba lượt")
    expect(rounds.get_by_role("listitem")).to_have_count(3)
    expect(page.locator("#retell-upgrade-text")).to_contain_text("I enjoy learning English.")
    expect(page.locator("#retell-round-no")).to_have_text("1")

    page.set_input_files("#audio", str(live_server.files / "full-35s.wav"))
    page.get_by_role("button", name="Nộp lượt này").click()
    expect(page.locator("#retell-results .retell-round")).to_have_count(1)
    expect(page.locator("#retell-results .retell-round audio")).to_be_attached()
    expect(page.locator("#retell-round-no")).to_have_text("2")


def test_passage_lists_open_words_builds_a_reading_and_displays_word_verdicts(context, live_server):
    from aicefr.storage.drill_repository import DrillRepository

    page, _ = open_student_page(context, live_server, "/")
    rid = submit_assessment(page, live_server)
    owner = page.request.get("/api/v1/me").json()["account_id"]
    drills = DrillRepository(live_server.db_path)
    words = {"worked": "we worked together", "months": "for six months", "three": "in three cities"}
    for word, phrase in words.items():
        drills.record(owner, rid, word, phrase, False, None)

    page.goto("/practice/passage")
    targets = page.get_by_role("list", name="Từ trong đoạn")
    for word in words:
        expect(targets.get_by_text(word, exact=True)).to_be_visible()
    page.get_by_role("button", name="Ghép từ cụm của bạn (miễn phí)").click()
    passage = page.locator("#passage-text")
    expect(passage).to_be_visible()
    for word in words:
        expect(passage).to_contain_text(word)
    expect(page.locator("#passage-voice")).to_be_visible()

    page.set_input_files("#audio", str(live_server.files / "full-35s.wav"))
    page.get_by_role("button", name="Gửi lần đọc này").click()
    verdicts = page.locator("#passage-result .passage-verdicts")
    for word in words:
        expect(verdicts.get_by_text(f"«{word}»:", exact=False)).to_be_visible()


def test_drill_lists_unclear_words_and_plays_the_recording_and_both_slow_models(
    context, live_server
):
    from test_d089_drill import SPOKEN

    from aicefr.contracts import Transcript, Word
    from aicefr.storage.repository import Repository

    page, _ = open_student_page(context, live_server, "/")
    rid = submit_assessment(page, live_server)
    transcript = Transcript(
        text=" ".join(word for word, _ in SPOKEN),
        engine="fake",
        model_version="small",
        words=[
            Word(text=word, start_s=i * 0.5, end_s=i * 0.5 + 0.4, prob=probability)
            for i, (word, probability) in enumerate(SPOKEN)
        ],
    )
    Repository(live_server.db_path).col("response").update_one(
        {"response_id": rid},
        {
            "$set": {
                "status": "COMPLETED",
                "assessment.overall_score": 3.2,
                "assessment.overall_band": "B1",
                "speech_recognition": transcript.model_dump(mode="json"),
            }
        },
    )
    # Use the same browser speech interface on machines with or without system voices.
    page.add_init_script(
        """window.qaSpoken = [];
        window.SpeechSynthesisUtterance = class {
          constructor(text) { this.text = text; }
        };
        window.speechSynthesis.getVoices = () => [{name: "QA", lang: "en-US", localService: true}];
        window.speechSynthesis.cancel = () => {};
        window.speechSynthesis.speak = (u) => {
          window.qaSpoken.push({text: u.text, rate: u.rate});
          u.onend();
        };"""
    )
    page.goto(f"/responses/{rid}/drill")
    targets = page.get_by_role("list", name="Từ cần luyện")
    expect(targets.get_by_role("listitem")).to_have_count(2)
    expect(targets.get_by_text("worked", exact=True)).to_be_visible()
    expect(targets.get_by_text("three", exact=True)).to_be_visible()
    targets.get_by_role("button", name="worked", exact=False).click()

    audio = page.locator("#drill-audio")
    expect(audio).to_have_attribute("src", f"/api/v1/responses/{rid}/audio")
    page.get_by_role("button", name="Từ này", exact=True).click()
    wait_until(page, "document.querySelector('#drill-audio').currentTime > 0.3")

    page.get_by_role("button", name="Nghe từ, chậm", exact=True).click()
    page.get_by_role("button", name="Nghe cả cụm, chậm", exact=True).click()
    wait_until(page, "window.qaSpoken.length === 2")
    first, second = page.evaluate("window.qaSpoken")
    assert first["text"] == "worked" and first["rate"] == pytest.approx(0.7)
    assert second["text"] == "I worked very hard" and second["rate"] == pytest.approx(0.75)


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


def test_tc_sp_n05_progress_polls_then_opens_the_same_response(context, live_server):
    page = context.new_page()
    login(page, live_server, live_server.account("student"), "/practice")
    states = iter(("QUEUED", "RUNNING"))
    observed = []
    allow_completion = False

    def status(route):
        state = next(states, "COMPLETED" if allow_completion else "RUNNING")
        observed.append(state)
        route.fulfill(json={"status": state, "is_pending": state != "COMPLETED"})

    page.route("**/api/v1/responses/qa-progress/status", status)
    page.goto("/responses/qa-progress/progress")
    expect(page.get_by_text("Bài đang xếp hàng chờ xử lý.")).to_be_visible()
    expect(page.get_by_text("Đang nhận dạng và chấm điểm.")).to_be_visible(timeout=20_000)
    allow_completion = True
    expect(page).to_have_url("/responses/qa-progress", timeout=20_000)
    assert observed[:2] == ["QUEUED", "RUNNING"]
    assert observed[-1] == "COMPLETED"


def test_the_report_page_draws_its_screen_without_script_errors(context, live_server):
    """A response that is not the learner's is not shown: the report says so, and the page draws."""
    page, errors = open_student_page(context, live_server, "/responses/NOPE-404")
    expect(page.get_by_role("heading", name="Báo cáo bài nói")).to_be_visible()
    expect(page.get_by_role("heading", name="Không tìm thấy bài này")).to_be_visible()
    expect(page.locator("#print-report")).to_be_visible()
    assert errors == []


def test_tc_result_a01_report_shows_a_network_error(context, live_server):
    page, _ = open_student_page(context, live_server, "/practice")
    page.route("**/api/v1/responses/qa-report", lambda route: route.abort("internetdisconnected"))
    page.goto("/responses/qa-report")
    expect(page.get_by_role("heading", name="Không kết nối được máy chủ")).to_be_visible()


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
