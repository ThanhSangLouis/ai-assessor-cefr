"""SCRUM-212: a student's list, one page at a time, over a range of calendar days.

The lists on the student's pages (runs spent, run orders, responses) take the same
three things: `from` and `to`, Vietnamese calendar days, both counted, either one
left out for an open end; `offset` and `limit` for the page. They answer with
`items` and `total`, the rows of the page and how many match the range in all.
"""

from __future__ import annotations

from datetime import date

from fastapi import HTTPException, Query

from aicefr.storage.activity import MAX_DAYS, day_window

PAGE_DEFAULT = 10
PAGE_MAX = 50


def days(
    day_from: date | None = Query(None, alias="from", description="Ngày đầu (YYYY-MM-DD)"),
    day_to: date | None = Query(None, alias="to", description="Ngày cuối, tính cả ngày đó"),
) -> dict[str, str]:
    """The range as a query on `created_at`; 422 with the sentence a learner reads."""
    if day_from and day_to:
        if day_from > day_to:
            raise HTTPException(422, "Ngày bắt đầu phải trước hoặc bằng ngày kết thúc.")
        if (day_to - day_from).days + 1 > MAX_DAYS:
            raise HTTPException(422, f"Chọn tối đa {MAX_DAYS} ngày một lần.")
    return day_window(day_from, day_to)


def offset(offset: int = Query(0, ge=0, le=100_000)) -> int:
    return offset


def limit(limit: int = Query(PAGE_DEFAULT, ge=1, le=PAGE_MAX)) -> int:
    return limit
