"""Fewer sidebar entries, each shown when it has something in it (D068).

A student's history and progress share one entry, "Kết quả"; "Bài được giao"
appears once the student is in a class and "Chấm mù" once a blind sheet waits.
"Thống kê" is the class statistics (the path insights screen that shared the
entry was removed, SCRUM-182), and the two measurements made for the study
(teacher time, teacher-machine agreement) are read by administrators only.
"""

from __future__ import annotations

import importlib

import pytest
from dbutil import email_of
from fastapi.testclient import TestClient

from aicefr.storage.auth_repository import Role

PASSWORD = "matkhau-kiem-thu"


@pytest.fixture
def m(tmp_path, monkeypatch):
    monkeypatch.chdir(tmp_path)
    from aicefr.api import main

    importlib.reload(main)
    return main


def login_as(m, name: str, role: str = "student") -> TestClient:
    m.app.state.auth_repo.create_account(email_of(name), PASSWORD, Role(role))
    c = TestClient(m.app)
    r = c.post("/api/v1/auth/login", json={"email": email_of(name), "password": PASSWORD})
    assert r.status_code == 200, r.text
    return c


def sidebar(page: str) -> str:
    return page.split('class="site-nav')[1].split("</nav>")[0]


@pytest.mark.integration
def test_a_student_has_one_results_entry_for_history_and_progress(m):
    student = login_as(m, "SV-N01")
    for url, screen in (("/my-progress", "my-progress"), ("/my-responses", "my-responses")):
        page = student.get(url).text
        nav = sidebar(page)
        assert "Kết quả" in nav and "Tiến độ" not in nav and "Bài của tôi" not in nav
        assert nav.count('aria-current="page"') == 1
        # The two tabs between them are drawn by React (SCRUM-156); the browser test
        # test_student_screens_e2e checks which one is current.
        assert f'data-screen="{screen}"' in page


@pytest.mark.integration
def test_the_teacher_menu_has_no_blind_rating(m):
    # D078: the blind rating is gone.
    teacher = login_as(m, "GV-N03", "teacher")
    nav = sidebar(teacher.get("/teach/review").text)
    assert 'href="/rate"' not in nav
    assert "Thống kê" in nav and "Thống kê lớp" not in nav


@pytest.mark.integration
def test_practice_tasks_lead_to_the_lesson_path(m):
    student = login_as(m, "SV-N04")
    r = student.get("/practice/PR-FLU-B1", follow_redirects=False)
    assert r.status_code == 301 and r.headers["location"] == "/practice"
    practice = student.get("/practice").text
    assert 'id="my-plan"' not in practice  # learners no longer compose their own path


@pytest.mark.integration
def test_the_study_measurements_are_for_administrators_only(m):
    teacher = login_as(m, "GV-N05", "teacher")
    admin = login_as(m, "QT-N05", "admin")
    # D078: the teacher-time card is gone for everyone.
    assert all('id="teacher-time"' not in c.get("/teach/stats").text for c in (teacher, admin))
    # SCRUM-182: the path insights screen is gone, so "Thống kê" is one page with no sub-tabs.
    for c in (teacher, admin):
        stats = c.get("/teach/stats").text
        assert 'href="/teach/stats" aria-current="page"' in stats  # sidebar: Thống kê
        assert "/teach/insights" not in stats
        assert 'class="subnav"' not in stats


@pytest.mark.integration
def test_the_feedback_study_screen_is_gone(m):
    """D068 stopped the study; D078 removed it."""
    admin = login_as(m, "QT-N06", "admin")
    gone = admin.get("/admin/study", follow_redirects=False)
    assert (gone.status_code, gone.headers["location"]) == (301, "/")
    assert "Thực nghiệm phản hồi" not in admin.get("/admin").text


@pytest.mark.unit
def test_class_statistics_show_only_the_counts_and_the_band_spread() -> None:
    """SCRUM-182 (React sources): the agreement block, the note under the bands and the table by
    prompt band left the screen; the review queue hides a filter with no choice."""
    from pathlib import Path

    teacher = Path(__file__).resolve().parents[1] / "frontend" / "src" / "teacher"
    stats = (teacher / "stats" / "StatsApp.tsx").read_text(encoding="utf-8")
    code = "\n".join(line for line in stats.splitlines() if not line.lstrip().startswith("//"))
    for gone in ("đồng ý với nhau", "Theo band của đề", "máy ước lượng", "d.agreement"):
        assert gone not in code, gone
    assert "Phân bố band" in code
    queue = (teacher / "queue" / "QueueApp.tsx").read_text(encoding="utf-8")
    assert "{seen.length > 0 && (" in queue and 'id="reason-filter"' in queue
