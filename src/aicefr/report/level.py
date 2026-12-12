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


def _counts(row: dict, thresholds: dict[str, float]) -> bool:
    """Whether a response's score is one a mean may be built on.

    The same test the review router applies (`ReviewRouter.route`): a quality
    check that asked for a human, or any flag of `REVIEW_TRIGGERS`. A teacher's
    decision settles it either way, since the stored score is then theirs.

    One decision leaves no score to use (SCRUM-187): a teacher who moved the
    band and gave no number said the machine's number is wrong without putting
    another in its place, so the response has a band and no measurement.
    """
    score = row.get("overall_score")
    if score is None:
        return False
    if row.get("teacher_verified"):
        band = row.get("overall_band")
        return band is None or band in _bands_of_stored(score, thresholds)
    return not _waits(row)


def _bands_of_stored(score: float, thresholds: dict[str, float]) -> set[str]:
    """The bands a stored two-decimal score may carry without a teacher having moved it.

    Results written before SCRUM-189 took their band from the unrounded score,
    so a score stored as a boundary may sit next to the band on either side of
    it. Such a pair is the machine's own rounding, not a teacher's correction,
    and the response keeps counting.
    """
    return {to_band(score + step, thresholds).value for step in (-0.005, 0.0, 0.005)}


def _waits(row: dict) -> bool:
    """A scored response a teacher has yet to settle: flagged, or held by its quality check."""
    return bool(row.get("qc_review")) or bool(UNTRUSTED & set(row.get("reasons") or []))


def window_start(now: datetime) -> str:
    """The oldest submission time that still counts, as responses are stamped."""
    return (now - timedelta(days=LEVEL_WINDOW_DAYS)).isoformat(timespec="seconds")


def current_level(rows: list[dict], thresholds: dict[str, float], now: datetime) -> dict:
    """The level `rows` add up to at `now`. Rows are one learner's, in any order.

    Each row carries `response_id`, `task_id`, `overall_score`, `overall_band`,
    `created_at` (ISO 8601), `reasons`, `qc_review` and `teacher_verified`. The same task
    answered twice is one measurement taken again, not two, so only its latest
    response counts.
    """
    since = window_start(now)
    in_window = [r for r in rows if r["created_at"] >= since]
    recent = sorted(
        (r for r in in_window if _counts(r, thresholds)),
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
        # Why a learner with several results may still have no level (SCRUM-187):
        # scores a teacher has yet to settle, and tasks answered more than once.
        "waiting": sum(
            1
            for r in in_window
            if r.get("overall_score") is not None and not r.get("teacher_verified") and _waits(r)
        ),
        "repeats": len(recent) - len(latest),
    }
    if len(used) < LEVEL_MIN_RESULTS:
        return {**base, "status": "chua_du", "score": None, "band": None, "near_boundary": False}

    # Two decimals first: the band and the distance to a boundary are read from
    # the number shown, so the two can never disagree (SCRUM-189).
    mean = round(sum(r["overall_score"] for r in used) / len(used), 2)
    return {
        **base,
        "status": "ok",
        "score": mean,
        "band": to_band(mean, thresholds).value,
        "near_boundary": near_boundary(mean, thresholds, LEVEL_MARGIN),
        "response_ids": [r["response_id"] for r in used],
        # What the level was read from, newest first: a teacher opens these to listen.
        "responses": [
            {
                "response_id": r["response_id"],
                "task_id": r["task_id"],
                "created_at": r["created_at"],
                "overall_score": r["overall_score"],
                "band": r.get("overall_band") or to_band(r["overall_score"], thresholds).value,
                "teacher_verified": bool(r.get("teacher_verified")),
            }
            for r in used
        ],
    }


def next_task(rows: list[dict], tasks: list[tuple[str, str | None]], now: datetime) -> str | None:
    """The task that would add a measurement to the level, or None if there is none.

    `rows` are the learner's, as `current_level` reads them; `tasks` is the
    active catalogue in its own order, `(task_id, band)`. A task that already
    has a scored response in the window adds nothing when answered again (the
    newer response replaces the older one), so it is never the suggestion. Among
    the others, a task of the band the learner answered last comes first: that
    is the difficulty they chose, and a level read from mixed difficulties says
    less. A learner with no response in the window gets no suggestion; the task
    list is theirs to choose from.
    """
    since = window_start(now)
    in_window = sorted(
        (r for r in rows if r["created_at"] >= since and r.get("overall_score") is not None),
        key=lambda r: r["created_at"],
        reverse=True,
    )
    if not in_window:
        return None
    answered = {r["task_id"] for r in in_window}
    band_of = dict(tasks)
    last_band = band_of.get(in_window[0]["task_id"])
    open_tasks = [task_id for task_id, _ in tasks if task_id not in answered]
    same_band = [task_id for task_id in open_tasks if last_band and band_of[task_id] == last_band]
    return next(iter(same_band or open_tasks), None)
