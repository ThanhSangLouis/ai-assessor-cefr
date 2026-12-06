"""The learner's current level, read from several recent responses (D119).

One response is one task on one day, and the interval around a single score
usually reaches more than one band: its band is an estimate of that
recording, not of the speaker. The mean of a few recent responses on different tasks is the
steadier number, so that mean is what gets called a level, and it is the level
(not each response) that is compared with the band boundaries to decide
whether a teacher should take a look.

Nothing is stored: the level is computed from the responses each time it is
asked for, so it moves with every new result and cannot go stale.
"""

from __future__ import annotations

from datetime import datetime, timedelta

from aicefr.review.router import REVIEW_TRIGGERS
from aicefr.scoring.band_map import near_boundary, to_band

# How many responses make a level, and how recent they have to be. Fewer than
# the minimum is one or two recordings, which is what a single band already
# shows; older than the window is a description of who the learner was.
LEVEL_MAX_RESULTS = 4
LEVEL_MIN_RESULTS = 3
LEVEL_WINDOW_DAYS = 30
# A level this close to a band boundary could be either band: a teacher looks.
LEVEL_MARGIN = 0.25

# A response flagged for one of these was scored on something the machine did
# not hear or measure well, so its number does not go into a mean until a
# teacher has confirmed or corrected it.
UNTRUSTED = frozenset(r.value for r in REVIEW_TRIGGERS)


def _counts(row: dict) -> bool:
    """Whether a response's score is one a mean may be built on.

    The same test the review router applies (`ReviewRouter.route`): a quality
    check that asked for a human, or any flag of `REVIEW_TRIGGERS`. A teacher's
    decision settles it either way, since the stored score is then theirs.
    """
    if row.get("overall_0_6") is None:
        return False
    if row.get("teacher_verified"):
        return True
    return not row.get("qc_review") and not UNTRUSTED & set(row.get("reasons") or [])


def window_start(now: datetime) -> str:
    """The oldest submission time that still counts, as responses are stamped."""
    return (now - timedelta(days=LEVEL_WINDOW_DAYS)).isoformat(timespec="seconds")


def current_level(rows: list[dict], thresholds: dict[str, float], now: datetime) -> dict:
    """The level `rows` add up to at `now`. Rows are one learner's, in any order.

    Each row carries `response_id`, `task_id`, `overall_0_6`, `created_at`
    (ISO 8601), `reasons`, `qc_review` and `teacher_verified`. The same task
    answered twice is one measurement taken again, not two, so only its latest
    response counts.
    """
    since = window_start(now)
    recent = sorted(
        (r for r in rows if _counts(r) and r["created_at"] >= since),
        key=lambda r: r["created_at"],
        reverse=True,
    )
    latest: dict[str, dict] = {}
    for r in recent:
        latest.setdefault(r["task_id"], r)
    used = list(latest.values())[:LEVEL_MAX_RESULTS]

    base = {
        "count": len(used),
        "needed": LEVEL_MIN_RESULTS,
        "max": LEVEL_MAX_RESULTS,
        "days": LEVEL_WINDOW_DAYS,
    }
    if len(used) < LEVEL_MIN_RESULTS:
        return {**base, "status": "chua_du", "score": None, "band": None, "near_boundary": False}

    mean = sum(r["overall_0_6"] for r in used) / len(used)
    return {
        **base,
        "status": "ok",
        "score": round(mean, 2),
        "band": to_band(mean, thresholds).value,
        "near_boundary": near_boundary(mean, thresholds, LEVEL_MARGIN),
        "response_ids": [r["response_id"] for r in used],
    }
