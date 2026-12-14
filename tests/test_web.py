"""Presentation layer tests. Cross-reference docs/sdd/SPEC_WEB.md section 9.

The three screens used to live inside Python strings with no test touching them, so all
three could break completely while the test suite stayed green.
"""

from __future__ import annotations

from pathlib import Path

import pytest
from dbutil import email_of
from fastapi.testclient import TestClient

from aicefr.api.main import app
from aicefr.qc import audio_qc

pytestmark = pytest.mark.integration

client = TestClient(app)

PAGES = [
    "/",
    "/login",
    "/teach/review",
    "/teach/stats",
    "/responses/abc123",
    "/responses/abc123/progress",
    "/my-responses",
    "/my-progress",
    "/admin",
    "/practice",
    "/practice/PR-FLU-A2",
]

# SRS section 11.3 forbids any wording that implies the system issues a certificate or
# an official result. Only AFFIRMATIVE forms are listed here: a negation inside a
# mandatory disclaimer such as "Khong cap chung chi" is correct, not a violation.
FORBIDDEN_PHRASES = [
    "cấp chứng chỉ CEFR",
    "chứng chỉ CEFR chính thức",
    "kết quả chính thức",
    "đạt/không đạt",
    "certified",
]


@pytest.mark.parametrize("url", PAGES)
def test_every_page_renders(url: str) -> None:
    r = client.get(url)
    assert r.status_code == 200
    assert "text/html" in r.headers["content-type"]


@pytest.mark.parametrize("url", PAGES)
def test_no_page_repeats_the_disclaimer_line(url: str) -> None:
    """D093: the owner removed the footer disclaimer and its "Band A1–C2 là gì?" link.

    The ban on certificate wording above still holds; only the repeated line went.
    """
    t = client.get(url).text
    assert "Giảng viên quyết định cuối cùng" not in t
    assert "Band A1–C2 là gì?</a>" not in t


FRONTEND = Path(__file__).resolve().parents[1] / "frontend" / "src"
# D136: every page is drawn by React; the words a reader sees live in these files.
SCREENS = sorted(
    p for p in FRONTEND.rglob("*.ts*") if ".test." not in p.name and p.suffix in (".ts", ".tsx")
)


@pytest.mark.parametrize("path", SCREENS, ids=lambda p: p.relative_to(FRONTEND).as_posix())
def test_screens_contain_no_forbidden_phrases(path: Path) -> None:
    content = path.read_text(encoding="utf-8").lower()
    for phrase in FORBIDDEN_PHRASES:
        assert phrase.lower() not in content, f"{path.name} contains forbidden phrase {phrase!r}"


def test_displayed_thresholds_match_qc_module() -> None:
    """The page must read its thresholds from the QC module rather than hardcoding them.

    Hardcoded values mean that every threshold change forgets the display, and the user
    reads one number while the machine applies another.
    """
    # The submission page, where a student reads them before recording; the
    # product page no longer quotes them (D068).
    import importlib

    from aicefr.api import main
    from aicefr.storage.auth_repository import Role

    importlib.reload(main)  # this test's own store, as conftest prepared it
    main.app.state.auth_repo.create_account(email_of("SV-QC1"), "matkhau-kiem-thu", Role.STUDENT)
    student = TestClient(main.app)
    body = {"email": email_of("SV-QC1"), "password": "matkhau-kiem-thu"}
    assert student.post("/api/v1/auth/login", json=body).status_code == 200
    t = student.get("/").text
    # The submit screen is drawn by React from these data attributes (SCRUM-208).
    import re

    def number(name: str) -> float:
        found = re.search(rf'{name}="([\d.]+)"', t)
        assert found, name
        return float(found.group(1))

    assert number("data-min-duration-s") == float(audio_qc.MIN_DURATION_S)
    assert number("data-max-duration-s") == float(audio_qc.MAX_DURATION_S)
    assert number("data-max-size-mib") == audio_qc.MAX_BYTES // (1024 * 1024)


def test_static_files_are_served() -> None:
    for path in ("/static/style.css", "/static/app/shell.js", "/static/shadow.js"):
        assert client.get(path).status_code == 200


def test_no_external_resources_embedded() -> None:
    """W-NFR-2: the lab machines at school may have outside network access blocked.

    If a font or a script fails to load during the demo in front of the committee, the
    session is ruined.
    """
    for url in PAGES:
        t = client.get(url).text
        assert "http://" not in t
        assert "https://" not in t


def _signed_in(name: str, role: str) -> TestClient:
    """A client signed in on this test's own store: these screens send a visitor to log in."""
    import importlib

    from aicefr.api import main
    from aicefr.storage.auth_repository import Role

    importlib.reload(main)
    main.app.state.auth_repo.create_account(email_of(name), "matkhau-kiem-thu", Role(role))
    c = TestClient(main.app)
    body = {"email": email_of(name), "password": "matkhau-kiem-thu"}
    assert c.post("/api/v1/auth/login", json=body).status_code == 200
    return c


def test_report_page_carries_the_response_id() -> None:
    t = _signed_in("SV-WEB1", "student").get("/responses/xyz789").text
    assert "xyz789" in t


def test_class_stats_page_is_not_mistaken_for_a_response_id() -> None:
    """Route ordering, pinned.

    The statistics screen lives at /teach/stats since SCRUM-165. Its old address
    /review/stats still has to move there, not be read by /review/{response_id}
    as the review of a response whose id is "stats" -- a page that would be
    wrong in a way no 404 or exception ever reports.
    """
    teacher = _signed_in("GV-WEB1", "teacher")
    body = teacher.get("/teach/stats").text
    assert "Thống kê lớp" in body
    assert "Duyệt bài" not in body
    moved = teacher.get("/review/stats", follow_redirects=False)
    assert moved.status_code == 301 and moved.headers["location"] == "/teach/stats"


def test_trang_nop_bai_danh_dau_muc_dieu_huong_dang_xem() -> None:
    """`aria-current` is how a screen reader answers "where am I".

    Without it the navigation is a row of identical links whose only cue is a
    colour a screen reader cannot see. The shell draws the mark (D136) from the
    item the server names in its boot data; shell/nav.test.ts checks the marking.
    """
    assert '"nav": "home"' in client.get("/").text


def test_khong_con_tieu_de_h3_mo_coi_trong_trang_thai_rong() -> None:
    """An empty state is usually the first thing under the page h1.

    An h3 there leaves a hole in the heading outline: someone moving by
    headings hears level 1, then level 3, and has to wonder what was skipped.
    """
    static = Path(__file__).resolve().parents[1] / "src" / "aicefr" / "api" / "static"
    for js in static.glob("*.js"):
        text = js.read_text(encoding="utf-8")
        for i, line in enumerate(text.splitlines()):
            if "empty-mark" not in line:
                continue
            window = "\n".join(text.splitlines()[i : i + 4])
            assert "<h3>" not in window, f"{js.name}:{i + 1} dùng h3 trong trạng thái rỗng"


def test_tep_tinh_deu_mang_phien_ban_de_khong_dung_ban_cu_trong_cache() -> None:
    """A cached script is an old screen talking to a new API.

    This is not hypothetical: a screen here kept rendering without a block that
    was demonstrably in the file on disk and in the HTTP response, because the
    browser never asked again. The version query makes a changed file a
    different URL.
    """
    # The sign-in page: the one page every visitor loads, with a script of its own.
    body = client.get("/login").text
    assert "/static/app/shell.js?v=" in body
    assert "/static/app/public.js?v=" in body
    assert "/static/style.css?v=" in body


def test_asset_thieu_tep_van_tra_ve_duong_dan_chu_khong_no() -> None:
    """A 404 on a script is a bug to fix, not a reason for the page to fail."""
    from aicefr.api.web import asset

    assert asset("khong-co-that.js") == "/static/khong-co-that.js"


def test_moi_ma_ly_do_deu_co_ten_tieng_viet_tren_man_duyet() -> None:
    """A teacher reading a raw enum name is reading the code, not the system.

    Pinned as a test because the failure mode is silent: adding a ReasonCode
    without adding its name leaves the screen showing SCORE_AGGREGATED in the
    middle of Vietnamese prose, and nothing breaks.
    """
    import re

    from aicefr.contracts import ReasonCode

    # The names live in the shell (window.ui.reasonName, D136), shared by the
    # queue and the review screen.
    js = (FRONTEND / "shell" / "services.ts").read_text(encoding="utf-8")
    named = set(re.findall(r'^\s*([A-Z_]+):\s*"', js, re.M))
    missing = sorted(r.value for r in ReasonCode if r.value not in named)
    assert not missing, f"services.ts chưa đặt tên tiếng Việt cho: {missing}"


def test_kieu_in_khong_an_toan_bo_nut() -> None:
    """`button { display: none }` trong `@media print` từng xoá mất bằng chứng.

    Thẻ bằng chứng và ô cửa sổ đều là `<button>`, vì bấm vào chúng là tua bản
    ghi tới đúng chỗ đó. Một quy tắc ẩn mọi `button` khi in vì thế xoá luôn phần
    có ích nhất của báo cáo khỏi mọi bản in và mọi tệp PDF — mà không có gì báo
    lỗi, vì trên màn hình vẫn đúng.
    """
    import re

    css = (
        Path(__file__).resolve().parents[1] / "src" / "aicefr" / "api" / "static" / "style.css"
    ).read_text(encoding="utf-8")
    block = css[css.index("@media print") :]
    for rule in re.findall(r"([^{}]+)\{[^{}]*display:\s*none[^{}]*\}", block):
        selectors = [s.strip() for s in rule.split(",")]
        assert "button" not in selectors, "kiểu in đang ẩn mọi <button>, kể cả thẻ bằng chứng"


def test_login_page_says_why_google_is_missing_outside_production() -> None:
    """Without the Google keys the button is hidden; on a developer's machine the
    page says why, so a missing key is not taken for a broken feature."""
    t = client.get("/login").text
    assert '"googleMissingHint": true' in t
    assert "AICEFR_GOOGLE_CLIENT_ID" in (FRONTEND / "public" / "signin.tsx").read_text(
        encoding="utf-8"
    )
