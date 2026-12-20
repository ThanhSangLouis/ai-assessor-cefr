"""The usability test run inside SpeakUp (SCRUM-209, rubric TC2.7).

A participant opens `/usability?round=N`, agrees, and signs in; the report
names them by their account's name and email, to match the survey sheet. A panel
then shows one task at a time, its goal with where to look underneath. The
server sees each task done in the data the product already keeps (an account
linked, a class joined, a lesson step recorded, a response scored) and times it from
the moment the task was shown.

This module is the pure part: the tasks, how a task's outcome is counted, the
SUS score (Brooke, 1996) and the figures of a round. The repository stores the
sessions; the API decides when a task is done.
"""

from __future__ import annotations

import re
import statistics
from dataclasses import dataclass
from datetime import datetime

STUDENT = "student"
TRACKS = (STUDENT,)

# What happened to a task. A task left `skipped` or still open at the end is not
# completed; `n/a` (a returning participant who already has an account or a
# class) is left out of every rate.
DONE = "done"
HELPED = "helped"  # older sessions: completed after opening the hint, then on request
SKIPPED = "skipped"
NOT_APPLICABLE = "n/a"
OUTCOMES = (DONE, HELPED, SKIPPED, NOT_APPLICABLE)

# Past this many times its standard time a task counts as not completed, as an
# observer would have stopped it (the study kit, section 7).
OVERTIME_FACTOR = 2

BANDS = ("A1", "A2", "B1", "B2", "C1", "C2")


@dataclass(frozen=True)
class Task:
    key: str
    track: str
    goal: str  # read by the participant: what to achieve, never where to click
    hint: str  # where to look, shown under the goal
    standard_s: int  # the team's own time plus about 100 %
    # How the server sees it done: "account", "join", "lesson", "submit", "visit".
    check: str
    href: str  # the screen where the task is done; the panel opens it in one click
    paths: tuple[str, ...] = ()  # for "visit": the page paths that count
    label: str = ""  # two or three words, on the start page's list of steps


# December 2026: four tasks, then the form. S4 (name the band), S5 (drill a mistake)
# and S6 (find the progress) were dropped; a session that still holds one skips it.
TASKS: tuple[Task, ...] = (
    Task(
        "S1",
        STUDENT,
        "Hãy tạo tài khoản SpeakUp bằng Google.",
        "Bấm Đăng ký bằng Google rồi chọn tài khoản Gmail của bạn.",
        120,
        "account",
        "/signup",
        label="Tạo tài khoản bằng Google",
    ),
    Task(
        "S2",
        STUDENT,
        "Thầy cô gửi bạn mã lớp trong lời mời tham gia. Hãy vào lớp đó.",
        "Ở ô Vào lớp bằng mã, nhập mã lớp rồi bấm Vào lớp.",
        60,
        "join",
        "/my-classes",
        label="Tham gia lớp học",
    ),
    Task(
        "S7",  # its key is older than its place: keys stay, so stored sessions keep meaning
        STUDENT,
        "Hãy học một bài trong lộ trình học của bạn.",
        "Bấm Bắt đầu ở bài đang mở. Mỗi bước: ghi âm, Nộp lượt này, Bước tiếp. "
        "Nộp lượt nói ở bước 3 là xong; bài có ít hơn 3 bước thì làm đến bước cuối.",
        300,
        "lesson",
        "/practice",
        label="Học một bài",
    ),
    Task(
        "S3",
        STUDENT,
        "Hãy làm một bài nói để hệ thống đánh giá trình độ, rồi chờ xem điểm.",
        "Chọn một đề, bấm Nói về đề này, ghi âm rồi bấm Nộp bài và chấm. Chờ tới khi thấy band.",
        240,
        "submit",
        "/",
        label="Nộp bài nói và xem điểm",
    ),
)

BY_KEY = {t.key: t for t in TASKS}


def tasks_of(track: str) -> tuple[Task, ...]:
    return tuple(t for t in TASKS if t.track == track)


def visited(task: Task, path: str) -> bool:
    """Whether opening `path` completes a "visit" task."""
    clean = path.split("?", 1)[0].split("#", 1)[0].rstrip("/") or "/"
    return any(re.fullmatch(p, clean) for p in task.paths)


# ================================================================= time


def parse_time(iso: str) -> datetime:
    return datetime.fromisoformat(iso.replace("Z", "+00:00"))


def seconds_between(start: str | None, end: str | None) -> int | None:
    if not start or not end:
        return None
    return max(0, round((parse_time(end) - parse_time(start)).total_seconds()))


def completed(step: dict) -> bool:
    """Done or helped, inside twice its standard time."""
    if step.get("outcome") not in (DONE, HELPED):
        return False
    task = BY_KEY.get(step["key"])
    took = seconds_between(step.get("started_at"), step.get("finished_at"))
    return task is None or took is None or took <= OVERTIME_FACTOR * task.standard_s


def unaided(step: dict) -> bool:
    """Completed without the hint: what the rubric's completion rate counts."""
    return step.get("outcome") == DONE and completed(step)


# ================================================================= SUS


def sus_score(answers: list[int]) -> float:
    """Brooke's System Usability Scale, 0-100, from ten answers of 1-5.

    Odd items are worded positively (answer - 1), even items negatively
    (5 - answer); the sum of the ten contributions times 2.5.
    """
    if len(answers) != 10 or any(a not in (1, 2, 3, 4, 5) for a in answers):
        raise ValueError("SUS takes ten answers between 1 and 5")
    total = sum((a - 1) if i % 2 == 0 else (5 - a) for i, a in enumerate(answers))
    return total * 2.5


# ================================================================= figures of a round


def _median(values: list[float]) -> float | None:
    return statistics.median(values) if values else None


def _rate(hits: int, of: int) -> float | None:
    return round(hits / of, 4) if of else None


def round_figures(sessions: list[dict]) -> dict:
    """The numbers the report quotes for one round (or for every session given).

    Only closed tasks count: one still on a participant's screen is neither a
    success nor a failure yet, and is reported apart as `open`. A participant
    who walks away leaves it open; the report says so rather than guessing.
    """
    every = [s for sess in sessions for s in sess.get("steps", [])]
    steps = [s for s in every if s.get("outcome") in (DONE, HELPED, SKIPPED)]
    still_open = sum(1 for s in every if s.get("outcome") is None and s.get("started_at"))
    per_task = {}
    for task in TASKS:
        mine = [s for s in steps if s["key"] == task.key]
        times = [
            t
            for s in mine
            if completed(s)
            and (t := seconds_between(s.get("started_at"), s.get("finished_at"))) is not None
        ]
        per_task[task.key] = {
            "goal": task.goal,
            "standard_s": task.standard_s,
            "attempts": len(mine),
            "unaided": sum(unaided(s) for s in mine),
            "helped": sum(s.get("outcome") == HELPED and completed(s) for s in mine),
            "not_completed": sum(not completed(s) for s in mine),
            "median_s": _median([float(t) for t in times]),
            "errors": sum(int(s.get("errors") or 0) for s in mine),
        }
    sus = [float(sess["sus"]["score"]) for sess in sessions if sess.get("sus")]
    return {
        "participants": len(sessions),
        "finished": sum(1 for sess in sessions if sess.get("sus")),
        "tasks": len(steps),
        "open": still_open,
        "completion_rate": _rate(sum(unaided(s) for s in steps), len(steps)),
        "completion_rate_with_help": _rate(sum(completed(s) for s in steps), len(steps)),
        "errors_per_task": round(sum(int(s.get("errors") or 0) for s in steps) / len(steps), 2)
        if steps
        else None,
        "sus_mean": round(statistics.fmean(sus), 1) if sus else None,
        "sus_median": _median(sus),
        "per_task": per_task,
    }


def band_gap(model: str | None, teacher: str | None) -> int | None:
    """How many bands the model's result is from the teacher's; None without both."""
    if model not in BANDS or teacher not in BANDS:
        return None
    return BANDS.index(model) - BANDS.index(teacher)


def model_figures(rows: list[dict]) -> dict:
    """Scoring time and agreement with the teachers, over the participants' recordings."""
    times = [float(r["scoring_s"]) for r in rows if r.get("scoring_s") is not None]
    gaps = [
        g for r in rows if (g := band_gap(r.get("model_band"), r.get("teacher_band"))) is not None
    ]
    return {
        "recordings": len(rows),
        "scored": sum(1 for r in rows if r.get("model_band")),
        "scoring_s_median": _median(times),
        "scoring_s_max": max(times) if times else None,
        "reviewed": len(gaps),
        "exact_rate": _rate(sum(g == 0 for g in gaps), len(gaps)),
        "within_one_rate": _rate(sum(abs(g) <= 1 for g in gaps), len(gaps)),
    }
