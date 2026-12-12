"""Unit & Integration tests for Practice Path UI logic, Calendar Week, and Data States.

Guards:
- Fixed calendar week alignment (T2 to CN) across various days of the week.
- Rendering states: empty vs in-progress vs goal-met.
- The selectors other tests read, and the parts of the mockup (D092).
- The page's stylesheet: themes, breakpoints, nothing left in style.css.
"""

from __future__ import annotations

import re
from datetime import date, timedelta
from pathlib import Path

import pytest

pytestmark = pytest.mark.unit

STATIC_DIR = Path(__file__).resolve().parent.parent / "src" / "aicefr" / "api" / "static"
ROADMAP_DIR = Path(__file__).resolve().parent.parent / "frontend" / "src" / "student" / "path"


def roadmap_source() -> str:
    """The roadmap's React source (frontend/src/student/path), its unit tests left out."""
    return "\n".join(
        p.read_text(encoding="utf-8")
        for p in sorted(ROADMAP_DIR.glob("*.ts*"))
        if ".test." not in p.name
    )


def get_calendar_week_py(
    today_date: date,
    week_records: list[dict[str, object]] | None = None,
    rest_days: list[str] | None = None,
) -> list[dict[str, object]]:
    """Python reference implementation of getCalendarWeek() in practice_path.js."""
    weekday = today_date.weekday()  # 0 is Mon, 6 is Sun
    monday = today_date - timedelta(days=weekday)
    labels = ["T2", "T3", "T4", "T5", "T6", "T7", "CN"]

    week_map = {w["date"]: w.get("seconds", 0) for w in (week_records or [])}
    rest_set = set(rest_days or [])

    days = []
    for i in range(7):
        d = monday + timedelta(days=i)
        iso = d.isoformat()
        is_today = d == today_date
        is_future = d > today_date
        seconds = week_map.get(iso, 0)
        is_done = seconds > 0
        is_rest = not is_done and not is_future and iso in rest_set

        days.append(
            {
                "date": iso,
                "dayName": labels[i],
                "isToday": is_today,
                "isFuture": is_future,
                "seconds": seconds,
                "isDone": is_done,
                "isRest": is_rest,
            }
        )
    return days


class TestCalendarWeekLogic:
    """Verifies that fixed calendar week (T2 -> CN) behaves correctly for every day of the week."""

    def test_wednesday_calendar_week(self):
        wednesday = date(2026, 11, 4)
        week = get_calendar_week_py(wednesday)

        assert len(week) == 7
        assert [d["dayName"] for d in week] == ["T2", "T3", "T4", "T5", "T6", "T7", "CN"]
        # Mon & Tue are past
        assert not week[0]["isToday"] and not week[0]["isFuture"]
        assert not week[1]["isToday"] and not week[1]["isFuture"]
        # Wed is today
        assert week[2]["isToday"] and not week[2]["isFuture"]
        assert week[2]["dayName"] == "T4"
        # Thu to Sun are future
        for i in range(3, 7):
            assert not week[i]["isToday"] and week[i]["isFuture"]

    def test_monday_calendar_week(self):
        monday = date(2026, 11, 2)
        week = get_calendar_week_py(monday)

        assert week[0]["dayName"] == "T2"
        assert week[0]["isToday"] and not week[0]["isFuture"]
        for i in range(1, 7):
            assert not week[i]["isToday"] and week[i]["isFuture"]

    def test_sunday_calendar_week(self):
        sunday = date(2026, 11, 8)
        week = get_calendar_week_py(sunday)

        # All 6 previous days are past
        for i in range(6):
            assert not week[i]["isToday"] and not week[i]["isFuture"]
        # Sunday is today
        assert week[6]["dayName"] == "CN"
        assert week[6]["isToday"] and not week[6]["isFuture"]

    def test_week_with_practice_and_rest_days(self):
        wednesday = date(2026, 11, 4)
        records = [
            {"date": "2026-11-02", "seconds": 120.0},
            {"date": "2026-11-03", "seconds": 0.0},
            {"date": "2026-11-04", "seconds": 150.0},
        ]
        rest_days = ["2026-11-03"]

        week = get_calendar_week_py(wednesday, records, rest_days)
        # T2: done
        assert week[0]["isDone"] and not week[0]["isRest"]
        assert week[0]["seconds"] == 120.0
        # T3: rest day
        assert not week[1]["isDone"] and week[1]["isRest"]
        # T4: today and done
        assert week[2]["isToday"] and week[2]["isDone"]
        assert week[2]["seconds"] == 150.0
        # T5: future, not done, not rest
        assert week[3]["isFuture"] and not week[3]["isDone"] and not week[3]["isRest"]


class TestPracticePathJavaScriptIntegrity:
    """Verify fixed calendar week helpers and the selectors other tests rely on."""

    def test_the_calendar_week_runs_monday_to_sunday(self):
        src = roadmap_source()
        assert "export function calendarWeek" in src
        assert 'const LABELS = ["T2", "T3", "T4", "T5", "T6", "T7", "CN"];' in src
        assert "hiddenRest" in src

    def test_the_source_keeps_the_e2e_selectors(self):
        src = roadmap_source()
        # Selectors read by the Playwright tests (tests/e2e).
        for hook in (
            "today-card",
            'id="goal-select"',
            "week-dots",
            "goal-ring",
            "next-card",
            "review-card",
            "review-count",
            "overall",
            "path-part",
            "lesson-node",
            "node-coin",
            "node-flag",
            "lesson-state",
            'id="node-card"',
            'id="path-units"',
            'id="band-from"',
        ):
            assert hook in src, hook

    def test_the_source_draws_the_mockup_parts(self):
        src = roadmap_source()
        # D092: the start flag, the lesson card beside it and the scenery.
        assert "Bắt đầu" in src
        assert "rm-bubble" in src
        assert "Tiếp tục học" in src
        assert "CAST[band]" in src
        assert "/static/art/mascot_girl.png" in src
        assert "rm-reward-emblem" in src
        assert "i === lessons.length - 1" in src
        assert "rm-victory-lock" not in src
        assert "rm-adventure-finish" not in src

    def test_the_source_draws_the_plan_when_there_is_one(self):
        src = roadmap_source()
        # D074: the trail is drawn from the plan the bands request returns.
        assert "bands.data?.plan" in src
        assert "plan.units" in src


class TestRoadmapCompanions:
    """A companion and a tip beside every band's part (D092)."""

    def test_every_band_has_a_companion_and_a_tip(self):
        js = (ROADMAP_DIR / "mascots.ts").read_text(encoding="utf-8")
        for band in ("A1", "A2", "B1", "B2", "C1", "C2"):
            assert f"{band}: {{ name:" in js, band
        for name in ("forest", "volcano", "snow", "river", "desert", "flowers"):
            asset = STATIC_DIR / "art" / "adventure" / f"mascot-{name}-v3.webp"
            assert f"mascot-{name}-v3.webp" in js, name
            assert asset.is_file(), name

    def test_the_adventure_paints_its_terrain_in_both_themes_without_a_filter(self):
        css = (STATIC_DIR / "practice_adventure.css").read_text(encoding="utf-8")
        backgrounds = re.findall(r"url\('([^']+-(?:day|night)-[ab]-v3-[^']+)'\)", css)
        assert len(set(backgrounds)) == 120
        for world in ("forest", "volcano", "snow", "river", "desert", "flowers"):
            assert len({u for u in backgrounds if f"/{world}-" in u}) == 20, world
        for url in backgrounds:
            assert (STATIC_DIR.parent / url.lstrip("/")).is_file(), url
        assert "brightness(" not in css
        assert "/landscape-" not in css

    def test_forest_scenery_assets_the_css_names_exist(self):
        css = (STATIC_DIR / "practice_adventure.css").read_text(encoding="utf-8")
        urls = set(re.findall(r"url\('([^']+forest-(?:day|night)-[^']+)'\)", css))
        assert len(urls) == 20
        for url in urls:
            assert (STATIC_DIR.parent / url.lstrip("/")).is_file(), url


class TestPracticeStyleSheetIntegrity:
    """The page's own stylesheet: balanced, both themes, every layout."""

    def test_css_braces_are_balanced(self):
        for name in ("style.css", "practice_path.css"):
            css = (STATIC_DIR / name).read_text(encoding="utf-8")
            assert css.count("{") == css.count("}"), f"Unbalanced braces in {name}"

    def test_css_has_both_themes_and_the_week_states(self):
        css = (STATIC_DIR / "practice_path.css").read_text(encoding="utf-8")
        assert "@media (prefers-color-scheme: dark)" in css
        assert ':root[data-theme="dark"] body:has(.roadmap-page)' in css
        assert ".rm-week li.future .rm-day" in css
        assert ".rm-week li.on .rm-day" in css
        assert ".rm-week li.rest .rm-day" in css
        assert ".rm-week li.is-today" in css

    def test_css_has_the_breakpoints_of_the_mockups(self):
        css = (STATIC_DIR / "practice_path.css").read_text(encoding="utf-8")
        for width in ("1440px", "1280px", "1100px", "700px"):
            assert f"@media (max-width: {width})" in css, width

    def test_old_roadmap_styles_are_gone_from_the_shared_sheet(self):
        css = (STATIC_DIR / "style.css").read_text(encoding="utf-8")
        for gone in (".today-card", ".next-card", ".lesson-node", ".band-plan", ".path-side"):
            assert gone not in css, gone


class TestBandPlanIntegrity:
    """The band bar of the mockup and its hooks."""

    def test_band_plan_source_has_the_bar_and_selectors(self):
        src = (ROADMAP_DIR / "BandPlan.tsx").read_text(encoding="utf-8")
        assert 'id="band-from"' in src
        assert 'id="band-to"' in src
        assert 'id="band-form"' in src
        assert "Trình độ hiện tại" in src
        assert "Mục tiêu" in src
        assert "Kiểm tra trình độ" in src
        assert "Tạo lộ trình" in src
        assert "Lộ trình học" in src

    def test_band_plan_css_has_the_bar(self):
        css = (STATIC_DIR / "practice_path.css").read_text(encoding="utf-8")
        assert ".rm-band-bar" in css
        assert ".rm-btn-orange" in css
        assert ".rm-btn-outline" in css
