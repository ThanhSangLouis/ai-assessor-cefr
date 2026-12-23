"""Layer 3 -- E2E for the usability test run inside SpeakUp (SCRUM-209, TC2.7).

A participant opens the link, agrees and starts; the task panel then follows
them from page to page with one goal at a time with where to look, and
moves on by itself when the data shows the task done. The administrator reads
the session on the "Thực nghiệm" tab. The flow and the figures are checked at
layer 2 in `tests/test_scrum209_usability.py`.

Run:  pytest -m e2e   (developer machines only; CI skips this layer)
"""

from __future__ import annotations

import csv
from uuid import uuid4

import pytest

pytest.importorskip("playwright.sync_api")

from playwright.sync_api import expect  # noqa: E402
from test_practice_e2e import (  # noqa: E402, F401  (fixtures are used by name)
    browser,
    context,
    live_server,
    login,
)

pytestmark = pytest.mark.e2e


def hold_study(live_server, *forms: tuple[int, str | None], email: str | None = None) -> list[str]:
    """Leave these forms in the study and no other: (round, comment on the form).

    Each comes from a new account, or all from `email`. Returns the emails, in order.
    """
    from aicefr.storage.auth_repository import AuthRepository
    from aicefr.storage.usability_repository import UsabilityRepository

    repo = UsabilityRepository(live_server.db_path)
    auth = AuthRepository(live_server.db_path)
    repo.col("usability_session").delete_many({})
    emails = []
    for round_no, comment in forms:
        emails.append(email or live_server.account("student"))
        study = repo.start(round_no, "student", uuid4().hex, "desktop")
        repo.link(study["session_id"], auth.get_by_email(emails[-1])["account_id"], set())
        repo.save_sus(
            study["session_id"],
            {"answers": [4, 2] * 5, "score": 75, "hardest": comment, "fix_first": None},
        )
    return emails


def open_study(context, live_server):
    """The administrator on the page, and its card of participants."""
    page = context.new_page()
    login(page, live_server, live_server.account("admin"), "/admin/usability")
    return page, page.locator("#usability-people-h").locator("xpath=ancestor::section[1]")


def test_tc_study_n01_every_round_stands_beside_the_others(context, live_server):
    hold_study(live_server, (1, None), (2, None), (2, None))
    page, _ = open_study(context, live_server)
    results = page.get_by_role("region", name="Số liệu theo vòng")
    expect(results.get_by_role("columnheader")).to_have_text(["Chỉ số", "Vòng 1", "Vòng 2"])
    people = results.get_by_role("row", name="Người đã nộp phiếu", exact=False)
    expect(people.get_by_role("cell")).to_have_text(["Người đã nộp phiếu", "1", "2"])
    sus = results.get_by_role("row", name="SUS trung bình", exact=False)
    expect(sus.get_by_text("Chưa đạt")).to_have_count(2)


def test_tc_study_n04_and_b03_a_person_is_found_by_email_or_the_list_says_nobody(
    context, live_server
):
    first, second = hold_study(live_server, (1, None), (2, None))
    _, people = open_study(context, live_server)
    search = people.get_by_role("searchbox", name="Tìm theo tên hoặc email")
    search.fill(second)
    expect(people.get_by_text(second)).to_be_visible()
    expect(people.get_by_text(first)).to_have_count(0)
    search.fill("không có ai")
    expect(people.get_by_text("Không tìm thấy ai.")).to_be_visible()
    search.fill("")
    expect(people.get_by_text(first)).to_be_visible()


def test_tc_study_n05_a_comment_is_read_in_its_row(context, live_server):
    long = "Khó tìm ô nhập mã lớp vì nút nằm ở cuối trang, " * 2 + "nên đưa lên đầu."
    _, wordy = hold_study(live_server, (2, "Hướng dẫn hơi dài"), (2, long))
    _, people = open_study(context, live_server)
    expect(people.get_by_text("Hướng dẫn hơi dài", exact=True)).to_be_visible()
    expect(people.get_by_text("nên đưa lên đầu.")).to_have_count(0)
    people.get_by_role("button", name=f"Xem thêm góp ý của {wordy}").click()
    expect(people.get_by_text("nên đưa lên đầu.")).to_be_visible()


def test_tc_study_b02_the_eleventh_form_is_on_the_second_page(context, live_server):
    email = live_server.account("student")
    hold_study(live_server, *[(2, None)] * 11, email=email)
    _, people = open_study(context, live_server)
    expect(people.get_by_text(email)).to_have_count(10)
    people.get_by_role("button", name="Trang sau").click()
    expect(people.get_by_text(email)).to_have_count(1)
    expect(people.get_by_role("button", name="Trang sau")).to_be_disabled()


def test_tc_study_b01_empty_study_shows_that_nobody_has_joined(context, live_server):
    page = context.new_page()
    page.route(
        "**/api/v1/admin/usability*",
        lambda route: route.fulfill(
            json={"rounds": [], "sessions": [], "tasks": [], "figures": {}}
        ),
    )
    login(page, live_server, live_server.account("admin"), "/admin/usability")
    expect(page.get_by_text("Chưa có ai nộp phiếu.", exact=True)).to_be_visible()


def test_tc_study_n02_and_n03_select_round_then_download_its_people(context, live_server):
    from aicefr.storage.auth_repository import AuthRepository
    from aicefr.storage.usability_repository import UsabilityRepository

    repo = UsabilityRepository(live_server.db_path)
    auth = AuthRepository(live_server.db_path)
    # Forms other tests left would push these two off the first page.
    repo.col("usability_session").delete_many({})
    emails = {}
    for round_no in (1, 2):
        email = live_server.account("student")
        owner = auth.get_by_email(email)["account_id"]
        study = repo.start(round_no, "student", uuid4().hex, "desktop")
        repo.link(study["session_id"], owner, set())
        emails[round_no] = email
        repo.save_sus(
            study["session_id"],
            {"answers": [5, 1] * 5, "score": 100, "hardest": None, "fix_first": None},
        )

    page = context.new_page()
    login(page, live_server, live_server.account("admin"), "/admin/usability")
    selector = page.get_by_role("button", name="Vòng:", exact=False)
    selector.click()
    page.get_by_role("option", name="Vòng 1", exact=True).click()
    people = page.locator("#usability-people-h").locator("xpath=ancestor::section[1]")
    expect(page.get_by_text(emails[1], exact=False).first).to_be_visible()
    selector.click()
    page.get_by_role("option", name="Vòng 2", exact=True).click()
    expect(page.get_by_text(emails[2], exact=False).first).to_be_visible()
    expect(people.get_by_text(emails[1], exact=False)).to_have_count(0)
    # The filter is the list's own: the figures above keep both rounds (SCRUM-232).
    figures = page.get_by_role("region", name="Số liệu theo vòng")
    expect(figures.get_by_role("columnheader")).to_have_text(["Chỉ số", "Vòng 1", "Vòng 2"])

    with page.expect_download() as downloaded:
        page.get_by_role("link", name="CSV người tham gia").click()
    with downloaded.value.path().open(encoding="utf-8-sig", newline="") as file:
        reader = csv.DictReader(file)
        assert {"name", "email", "round", "q1", "q10", "sus"} <= set(reader.fieldnames or [])
        rows = [row for row in reader if row["email"] in emails.values()]
    assert [row["email"] for row in rows] == [emails[2]]
    assert rows[0]["round"] == "2"
    assert [rows[0]["q1"], rows[0]["q10"]] == ["5", "1"]
    assert float(rows[0]["sus"]) == 100


def google(live_server, email: str) -> None:
    """Tie a Google identity to the account, as the Google round trip would."""
    from aicefr.storage.auth_repository import AuthRepository

    auth = AuthRepository(live_server.db_path)
    auth.link_identity(auth.get_by_email(email)["account_id"], "google", f"sub-{email}")


def test_a_participant_starts_and_the_panel_leads_them_task_by_task(context, live_server):
    page = context.new_page()
    email = live_server.account()
    login(page, live_server, email, "/practice")
    page.goto("/usability?round=1")
    start = page.get_by_role("button", name="Bắt đầu")
    expect(start).to_be_disabled()
    page.get_by_label("Tôi đồng ý tham gia").check()
    start.click()

    # A password account goes to tie Google first (no keys here: it lands on /account).
    page.wait_for_url("**/account**")
    panel = page.get_by_role("complementary", name="Việc thực nghiệm")
    expect(panel.get_by_role("link", name="Liên kết Google")).to_have_attribute(
        "href", "/auth/google/start?mode=link"
    )
    google(live_server, email)
    page.goto("/practice")

    # An account older than the session: S1 does not apply, the class comes first,
    # and the panel opens its screen straight away.
    page.wait_for_url("**/my-classes")
    panel = page.get_by_role("complementary", name="Việc thực nghiệm")
    expect(panel).to_contain_text("Bước 1/4")
    expect(panel).to_contain_text("Tham gia lớp học")
    expect(panel).to_contain_text("Ở ô Vào lớp bằng mã")  # where to look, no button
    locate = panel.get_by_role("button", name="Chỉ vị trí")
    # Use a real pointer: locator.click() waits for a moving control to stop.
    page.emulate_media(reduced_motion="no-preference")
    expect(panel).to_have_css("animation-iteration-count", "infinite")
    page.evaluate("document.fonts.ready")
    page.evaluate("document.activeViewTransition?.finished")
    locate.hover(force=True)
    expect(locate).to_be_visible()
    expect(panel).to_have_css("animation-play-state", "running")
    locate.click(force=True)
    expect(page.locator("#code")).to_have_attribute("data-ut-highlight", "true")
    expect(panel).to_have_css("animation-name", "ut-float")
    expect(panel).to_have_css("animation-play-state", "running")
    page.emulate_media(reduced_motion="reduce")
    expect(panel).to_have_css("animation-name", "none")
    ring = page.locator(".ut-spot-ring")
    expect(ring).to_be_visible()
    expect(page.locator(".ut-spot-shade")).to_be_visible()
    page.keyboard.press("Escape")
    expect(ring).to_have_count(0)
    locate.click()
    page.mouse.click(4, 4)
    expect(ring).to_have_count(0)
    locate.click()
    desktop = page.viewport_size
    page.set_viewport_size({"width": 375, "height": 667})
    page.wait_for_function("""() => {
        const input = document.querySelector('#code');
        const rect = input.getBoundingClientRect();
        const ring = document.querySelector('.ut-spot-ring').getBoundingClientRect();
        const panel = document.querySelector('.ut-card-panel').getBoundingClientRect();
        return ring.left < rect.left && ring.right > rect.right &&
            ring.top < rect.top && ring.bottom > rect.bottom &&
            (panel.top > ring.bottom || panel.bottom < ring.top);
    }""")
    page.locator("#code").click()
    expect(page.locator("#code")).to_be_focused()
    expect(ring).to_have_count(0)
    page.set_viewport_size(desktop)
    locate.click()
    panel.get_by_role("button", name="Tắt đánh dấu").click()
    expect(ring).to_have_count(0)
    expect(page.locator("[data-ut-highlight]")).to_have_count(0)
    # Already on the task's screen: no button to it. Elsewhere, one click back.
    expect(panel.get_by_role("link", name="Mở màn hình")).to_have_count(0)
    page.goto("/my-progress")
    expect(panel.get_by_role("link", name="Mở màn hình")).to_have_attribute("href", "/my-classes")

    # Giving up a task asks first, then why, and the next goal follows.
    page.once("dialog", lambda d: d.accept())
    panel.get_by_role("button", name="Bỏ qua").click()
    expect(panel).to_contain_text("Đã bỏ qua")
    panel.get_by_label("Vì sao?").fill("Không biết mã lớp ở đâu")
    panel.get_by_role("button", name="Gửi", exact=True).click()
    # The next task opens its own screen once the note is sent: the learning path.
    page.wait_for_url("**/practice")
    expect(panel).to_contain_text("Học một bài")

    # The panel follows to another page and can be folded out of the way.
    page.goto("/my-progress")
    expect(panel).to_contain_text("Học một bài")
    panel.get_by_role("button", name="Thu nhỏ khung việc").click()
    expect(panel).not_to_contain_text("Học một bài")
    panel.get_by_role("button", name="Mở khung việc").click()
    expect(panel).to_contain_text("Học một bài")


def test_sus_keeps_answers_in_order_across_pages_and_retries(context, live_server):
    page = context.new_page()
    page.emulate_media(reduced_motion="reduce")
    email = live_server.account()
    google(live_server, email)
    login(page, live_server, email, "/practice")
    page.goto("/usability?round=2")
    page.get_by_label("Tôi đồng ý tham gia").check()
    page.get_by_role("button", name="Bắt đầu").click()
    page.wait_for_url("**/my-classes")

    sent = []

    def respond(route):
        sent.append(route.request.post_data_json)
        if len(sent) == 1:
            route.abort()
        else:
            route.fulfill(json={"state": "thanks", "done": 4, "total": 4})

    page.route(
        "**/api/v1/usability/me?*",
        lambda route: route.fulfill(json={"state": "sus", "done": 4, "total": 4}),
    )
    page.route("**/api/v1/usability/me/sus", respond)
    page.goto("/my-progress")
    page.get_by_role("button", name="Mở phiếu").click()
    sheet = page.get_by_role("dialog", name="Bạn thấy SpeakUp thế nào?")
    expect(sheet.get_by_role("radiogroup")).to_have_count(5)
    expect(sheet.get_by_role("textbox")).to_have_count(0)
    for i in (0, 1, 3, 4):
        sheet.locator(f'input[name=q{i}][value="{i + 1}"]').check()
    sheet.get_by_role("button", name="Tiếp tục").click()
    expect(sheet.locator("input[name=q2]").first).to_be_focused()
    sheet.locator('input[name=q2][value="3"]').check()
    sheet.get_by_role("button", name="Tiếp tục").click()
    expect(sheet.get_by_role("progressbar")).to_have_attribute("value", "5")
    sheet.get_by_role("textbox").fill("Thử lưu góp ý")
    sheet.get_by_role("button", name="Quay lại").click()
    sheet.locator('input[name=q0][value="4"]').check()
    sheet.get_by_role("button", name="Tiếp tục").click()
    sheet.get_by_role("button", name="Để sau").click()
    page.get_by_role("button", name="Mở phiếu").click()
    expect(sheet.get_by_role("textbox")).to_have_value("Thử lưu góp ý")
    submit = sheet.get_by_role("button", name="Gửi đánh giá")
    submit.click()
    expect(sheet.locator("input[name=q5]").first).to_be_focused()
    assert not sent
    for i in range(5, 10):
        sheet.locator(f'input[name=q{i}][value="{10 - i}"]').check()
    submit.click()
    expect(sheet.get_by_role("status")).to_contain_text("Mất kết nối")
    submit.click()
    expect(page.get_by_text("Đã gửi đánh giá", exact=True)).to_be_visible()
    expected = {"answers": [4, 2, 3, 4, 5, 5, 4, 3, 2, 1], "hardest": "Thử lưu góp ý"}
    assert sent == [expected, expected]


def test_a_participant_who_has_not_sent_the_form_stays_out_of_the_report(
    context, browser, live_server
):
    page = context.new_page()
    email = live_server.account()
    google(live_server, email)
    login(page, live_server, email, "/practice")
    page.goto("/usability?round=2")
    page.get_by_label("Tôi đồng ý tham gia").check()
    page.get_by_role("button", name="Bắt đầu").click()
    page.wait_for_url("**/my-classes")

    admin_ctx = browser.new_context(base_url=live_server.base_url, locale="vi-VN")
    try:
        admin = admin_ctx.new_page()
        login(admin, live_server, live_server.account("admin"), "/admin/usability")
        expect(admin.get_by_role("heading", name="Thực nghiệm", level=1)).to_be_visible()
        expect(admin.locator("#usability-rounds")).to_be_visible()
        # Started but not sent in: not listed, so the report holds finished sessions only.
        expect(admin.get_by_text(email, exact=False)).to_have_count(0)
        # No panel on a staff page, even in a browser that once took part.
        expect(admin.get_by_role("complementary", name="Việc thực nghiệm")).to_have_count(0)
    finally:
        admin_ctx.close()
