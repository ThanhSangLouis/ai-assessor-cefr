"""Gom su kien theo ngay / tuan / thang cho bieu do thong ke cua giang vien."""

from __future__ import annotations

from datetime import date

import pytest

from aicefr.storage.activity import bucket_start, local_day, series

pytestmark = pytest.mark.unit


def test_local_day_uses_vietnam_time() -> None:
    # 18:30 UTC la 01:30 ngay hom sau o Viet Nam.
    assert local_day("2026-12-01T18:30:00+00:00") == date(2026, 12, 2)
    assert local_day("khong-phai-gio") is None
    assert local_day(None) is None


def test_buckets_start_on_monday_and_on_the_first() -> None:
    assert bucket_start(date(2026, 12, 6), "week") == date(2026, 11, 30)  # Chu nhat
    assert bucket_start(date(2026, 12, 9), "month") == date(2026, 12, 1)
    assert bucket_start(date(2026, 12, 9), "day") == date(2026, 12, 9)


def test_days_are_filled_with_zeros() -> None:
    rows = series(
        {"submitted": ["2026-12-01T03:00:00+00:00", "2026-12-03T03:00:00+00:00"]},
        date(2026, 12, 1),
        date(2026, 12, 4),
        "day",
    )
    assert [r["submitted"] for r in rows] == [1, 0, 1, 0]
    assert rows[0]["start"] == "2026-12-01"


def test_weeks_and_months_group_the_days() -> None:
    stamps = [f"2026-12-{d:02d}T03:00:00+00:00" for d in (1, 2, 7, 8)]
    weeks = series({"scored": stamps}, date(2026, 12, 1), date(2026, 12, 14), "week")
    assert [(r["start"], r["scored"]) for r in weeks] == [
        ("2026-11-30", 2),
        ("2026-12-07", 2),
        ("2026-12-14", 0),
    ]
    months = series({"scored": stamps}, date(2026, 11, 20), date(2027, 1, 5), "month")
    assert [(r["start"], r["scored"]) for r in months] == [
        ("2026-11-01", 0),
        ("2026-12-01", 4),
        ("2027-01-01", 0),
    ]


def test_an_event_outside_the_range_is_left_out() -> None:
    rows = series(
        {"submitted": ["2026-11-30T03:00:00+00:00"]}, date(2026, 12, 1), date(2026, 12, 2), "day"
    )
    assert sum(r["submitted"] for r in rows) == 0


def test_bad_arguments_are_refused() -> None:
    with pytest.raises(ValueError):
        series({}, date(2026, 12, 2), date(2026, 12, 1), "day")
    with pytest.raises(ValueError):
        series({}, date(2026, 12, 1), date(2026, 12, 2), "year")
