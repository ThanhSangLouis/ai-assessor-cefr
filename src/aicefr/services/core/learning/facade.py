"""What other services may ask the learning service (D043).

A learner's lesson attempts, achievements and composed paths (the personal
export, the feedback study), the review count for the sidebar, and erasure of
one account's lesson data, recordings included.
"""

from __future__ import annotations

import logging
from datetime import date

from aicefr.platform.rpc import exposed
from aicefr.ports import BlobStore
from aicefr.services.core.learning import lessons_api
from aicefr.storage.audit_repository import AuditLog
from aicefr.storage.drill_repository import DrillRepository
from aicefr.storage.lesson_repository import LessonRepository
from aicefr.storage.plan_repository import PlanRepository

logger = logging.getLogger(__name__)


class LearningFacade:
    def __init__(
        self,
        lessons: LessonRepository,
        blobs: BlobStore,
        audit: AuditLog,
        plans: PlanRepository | None = None,
        drills: DrillRepository | None = None,
    ) -> None:
        self.lessons = lessons
        self.blobs = blobs
        self.audit = audit
        self.plans = plans
        self.drills = drills

    @exposed
    def attempts(self, account_id: str, limit: int | None = None) -> list[dict]:
        """One learner's attempts, oldest first, each with its result as JSON."""
        return [
            {
                "attempt_id": a["attempt_id"],
                "lesson_id": a["lesson_id"],
                "lesson_version": a["lesson_version"],
                "step_id": a["step_id"],
                "round": a["round"],
                "created_at": a["created_at"],
                "result": a["result"].model_dump(mode="json"),
            }
            for a in self.lessons.attempts(account_id=account_id, limit=limit)
        ]

    @exposed
    def lesson_step_attempt_since(
        self, account_id: str, since: str, step_number: int
    ) -> str | None:
        """First new attempt at or beyond the requested step of a published lesson.

        Use the lesson version the learner actually saw. For shorter lessons,
        reaching the last step is enough.
        """
        targets: dict[tuple[str, int], set[str]] = {}
        for attempt in self.lessons.attempts(account_id=account_id):
            if attempt["created_at"] < since or attempt.get("review_item_id"):
                continue
            key = (attempt["lesson_id"], attempt["lesson_version"])
            if key not in targets:
                published = self.lessons.published(*key)
                steps = published[0].steps if published else []
                start = min(step_number, len(steps)) - 1
                targets[key] = {step.step_id for step in steps[start:]}
            if attempt["step_id"] in targets[key]:
                return attempt["created_at"]
        return None

    @exposed
    def achievements(self, account_id: str) -> dict[str, dict]:
        return self.lessons.achievements(account_id)

    @exposed
    def plans_of(self, account_id: str) -> list[dict]:
        """Every path the path model composed for this account (D046)."""
        if self.plans is None:
            return []
        return [
            {
                "plan_id": p["plan_id"],
                "audience": p["audience"],
                "goal": p["goal"],
                "lessons": [item["lesson_id"] for u in p["plan"]["units"] for item in u["lessons"]],
                "active": p["active"],
                "created_at": p["created_at"],
            }
            for p in self.plans.of_account(account_id)
        ]

    @exposed
    def band_choices(self, account_ids: list[str]) -> dict[str, dict]:
        """The bands each learner studies, from their plan in force (D074).

        `{account_id: {band_from, band_to, assigned_by}}`; a learner
        without a plan is left out.
        """
        if self.plans is None:
            return {}
        out = {}
        for account_id, p in self.plans.active_of(account_ids).items():
            goal = p["goal"] or {}
            if not (goal.get("band_from") or goal.get("band_to")):
                continue
            out[account_id] = {
                "band_from": goal.get("band_from"),
                "band_to": goal.get("band_to"),
                "assigned_by": goal.get("assigned_by"),
            }
        return out

    @exposed
    def phrase_reviews(self, account_id: str) -> dict[str, dict]:
        """Where each phrase of one learner's phrase book is (D104): key -> box, due day."""
        return self.lessons.phrase_reviews(account_id)

    @exposed
    def review_phrase(self, account_id: str, key: str, box: int, due: str) -> None:
        self.lessons.review_phrase(account_id, key, box, date.fromisoformat(due))

    @exposed
    def reviews_due(self, account_id: str) -> int:
        return lessons_api.reviews_due(account_id)

    @exposed
    def daily(self, account_id: str, goal_seconds: int) -> dict:
        """Today's speaking on the lesson path and the streak, for reminders (D055, D079)."""
        return lessons_api.daily(account_id, goal_seconds)

    @exposed
    def count_attempts(self, account_id: str) -> int:
        return self.lessons.count_attempts(account_id)

    @exposed
    def drills_of(self, account_id: str) -> list[dict]:
        """One learner's word drills with their takes, for the personal export (D089)."""
        return self.drills.all_of(account_id) if self.drills is not None else []

    @exposed
    def passages_of(self, account_id: str) -> list[dict]:
        """One learner's reading passages with their takes, for the personal export (D090)."""
        return self.drills.passages_of(account_id) if self.drills is not None else []

    @exposed
    def erase_account(self, account_id: str) -> int:
        """Erase every attempt, review, achievement, composed path, word drill and
        reading passage of one account, recordings included."""
        keys = self.lessons.erase_account(account_id)
        if self.plans is not None:
            self.plans.erase_account(account_id)
        if self.drills is not None:
            self.drills.erase_account(account_id)
        for key in keys:
            try:
                self.blobs.delete(key)
            except (FileNotFoundError, OSError):
                logger.warning("lesson audio already gone: %s", key)
        return len(keys)

    @exposed
    def audit_recent(self, limit: int = 100) -> list[dict]:
        return self.audit.recent(limit)
