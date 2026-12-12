"""Dem su kien theo ngay / tuan / thang cho cac bieu do thong ke.

Mot cho duy nhat gom moc thoi gian vao "xo" (bucket) theo gio Viet Nam, de bieu do
cua giang vien (va sau nay cua admin) khong tu viet lai viec chia ngay-tuan-thang.
Ham thuan tuy: khong cham co so du lieu, de test.
"""

from __future__ import annotations

from collections.abc import Iterable, Mapping
from datetime import UTC, date, datetime, timedelta

from aicefr.practice.streak import LOCAL_TZ

GRANULARITIES = ("day", "week", "month")
# Mot khoang dai hon the nay se ra hang nghin diem tren mot bieu do: tu choi.
MAX_DAYS = 366


def local_day(iso: str | None) -> date | None:
    """The Vietnamese calendar day of an ISO timestamp (stored in UTC); None if unreadable."""
    if not iso:
        return None
    try:
        moment = datetime.fromisoformat(iso)
    except ValueError:
        return None
    if moment.tzinfo is None:
        return moment.date()
    return moment.astimezone(LOCAL_TZ).date()


def day_window(first: date | None, last: date | None) -> dict[str, str]:
    """A query on a stored UTC timestamp for Vietnamese days `first`..`last`, both counted.

    SCRUM-212: the student's lists filter by calendar day as the learner reads it;
    timestamps are stored in UTC ("2026-12-12T13:22:34+00:00", `db.now_iso`), so a
    day starts at 00:00 +07, which is 17:00 the day before in UTC. Empty when no
    end is given. Strings compare in time order because every stamp has one shape.
    """
    window: dict[str, str] = {}
    if first is not None:
        window["$gte"] = _utc_start(first)
    if last is not None:
        window["$lt"] = _utc_start(last + timedelta(days=1))
    return window


def _utc_start(day: date) -> str:
    start = datetime(day.year, day.month, day.day, tzinfo=LOCAL_TZ)
    return start.astimezone(UTC).isoformat(timespec="seconds")


def bucket_start(day: date, granularity: str) -> date:
    """First day of the day / ISO week (Monday) / month that holds `day`."""
    if granularity == "week":
        return day - timedelta(days=day.weekday())
    if granularity == "month":
        return day.replace(day=1)
    return day


def _next(start: date, granularity: str) -> date:
    if granularity == "week":
        return start + timedelta(days=7)
    if granularity == "month":
        return (start.replace(day=28) + timedelta(days=4)).replace(day=1)
    return start + timedelta(days=1)


def series(
    events: Mapping[str, Iterable[str | None]], first: date, last: date, granularity: str
) -> list[dict]:
    """One row per bucket from `first` to `last` (inclusive), zeros where nothing happened.

    `events` maps a series name to the timestamps of its events. An event outside the
    range is left out: the first and last buckets may be partial but never over-count.
    """
    if granularity not in GRANULARITIES:
        raise ValueError(f"granularity must be one of {GRANULARITIES}")
    if last < first:
        raise ValueError("last is before first")
    rows: dict[date, dict] = {}
    at = bucket_start(first, granularity)
    while at <= last:
        rows[at] = {"start": at.isoformat(), **{name: 0 for name in events}}
        at = _next(at, granularity)
    for name, stamps in events.items():
        for stamp in stamps:
            day = local_day(stamp)
            if day is not None and first <= day <= last:
                rows[bucket_start(day, granularity)][name] += 1
    return list(rows.values())
