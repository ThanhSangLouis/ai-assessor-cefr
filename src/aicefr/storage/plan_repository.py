"""Paths the path model composed (D046): a learner's own, a teacher's drafts.

The collection came after the frozen baseline (migration 2, D045). The
learning part may keep a database of its own (D051), which never runs the core's
migrations, so this repository makes the indexes migration 2 defines itself.
A learner has at most one active plan; asking again replaces it, and the old
one stays, inactive, until the learner's data is erased.
"""

from __future__ import annotations

from dataclasses import dataclass, field
from pathlib import Path

from pymongo import ASCENDING, DESCENDING

from aicefr.contracts import Band, Criterion
from aicefr.lessons.model import new_id
from aicefr.storage.auth_repository import Role
from aicefr.storage.db import MongoStore, ensure_indexes, fields
from aicefr.storage.db import now_iso as _now
from aicefr.storage.migrations import PLAN_INDEXES

AUDIENCES = (Role.STUDENT.value, Role.TEACHER.value)

PLAN_FIELDS = (
    "plan_id",
    "account_id",
    "audience",
    "goal",
    "plan",
    "active",
    "created_at",
)


def _band(value) -> Band | None:
    return Band(value) if value else None


def _criterion(value) -> Criterion | None:
    return Criterion(value) if value else None


@dataclass(frozen=True)
class PlanGoal:
    """What a plan is for.

    A plan comes from one of three places, and each fills its own part: the
    path model composing from a wish (bands, criteria, topics, patterns, wish,
    length), a learner choosing bands (the two bands), a teacher assigning a
    published path (the two bands, who assigned it, which path: D074).
    """

    band_from: Band | None = None
    band_to: Band | None = None
    criteria: tuple[Criterion, ...] = ()
    topics: tuple[str, ...] = ()
    patterns: tuple[str, ...] = ()
    wish: str = ""
    length: int | None = None
    assigned_by: str | None = None  # the teacher's name, as the learner reads it
    path_id: str | None = None
    path_title: str | None = None

    @classmethod
    def from_doc(cls, doc: dict | None) -> PlanGoal:
        doc = doc or {}
        return cls(
            band_from=_band(doc.get("band_from")),
            band_to=_band(doc.get("band_to")),
            criteria=tuple(Criterion(c) for c in doc.get("criteria") or ()),
            topics=tuple(doc.get("topics") or ()),
            patterns=tuple(doc.get("patterns") or ()),
            wish=doc.get("wish") or "",
            length=doc.get("length"),
            assigned_by=doc.get("assigned_by"),
            path_id=doc.get("path_id"),
            path_title=doc.get("path_title"),
        )

    def as_dict(self) -> dict:
        return {
            "band_from": self.band_from.value if self.band_from else None,
            "band_to": self.band_to.value if self.band_to else None,
            "criteria": [c.value for c in self.criteria],
            "topics": list(self.topics),
            "patterns": list(self.patterns),
            "wish": self.wish,
            "length": self.length,
            "assigned_by": self.assigned_by,
            "path_id": self.path_id,
            "path_title": self.path_title,
        }


@dataclass(frozen=True)
class PlannedLesson:
    """One lesson of a plan, as it was when the plan was made, and why it was picked.

    What the path model measured (`relevance`, `signals`, `from_path`,
    `free_steps`) is there only on a plan it composed.
    """

    lesson_id: str
    title: str
    summary: str = ""
    band: Band | None = None
    criterion: Criterion | None = None
    topic: str | None = None
    from_path: str | None = None
    steps: int = 0
    free_steps: int | None = None
    relevance: float | None = None
    signals: dict[str, float] | None = None  # each signal's name and its share
    reasons: tuple[str, ...] = ()

    @classmethod
    def from_doc(cls, doc: dict) -> PlannedLesson:
        return cls(
            lesson_id=doc["lesson_id"],
            title=doc.get("title") or "",
            summary=doc.get("summary") or "",
            band=_band(doc.get("band")),
            criterion=_criterion(doc.get("criterion")),
            topic=doc.get("topic"),
            from_path=doc.get("from_path"),
            steps=int(doc.get("steps") or 0),
            free_steps=doc.get("free_steps"),
            relevance=doc.get("relevance"),
            signals=doc.get("signals"),
            reasons=tuple(doc.get("reasons") or ()),
        )

    def as_dict(self) -> dict:
        return {
            "lesson_id": self.lesson_id,
            "title": self.title,
            "summary": self.summary,
            "band": self.band.value if self.band else None,
            "criterion": self.criterion.value if self.criterion else None,
            "topic": self.topic,
            "from_path": self.from_path,
            "steps": self.steps,
            "free_steps": self.free_steps,
            "relevance": self.relevance,
            "signals": self.signals,
            "reasons": list(self.reasons),
        }


@dataclass(frozen=True)
class PlannedUnit:
    """A group of a plan's lessons at one band."""

    title: str
    band: Band | None = None
    topic: str | None = None
    criterion: Criterion | None = None
    lessons: tuple[PlannedLesson, ...] = ()

    @classmethod
    def from_doc(cls, doc: dict) -> PlannedUnit:
        return cls(
            title=doc.get("title") or "",
            band=_band(doc.get("band")),
            topic=doc.get("topic"),
            criterion=_criterion(doc.get("criterion")),
            lessons=tuple(PlannedLesson.from_doc(i) for i in doc.get("lessons") or ()),
        )

    def as_dict(self) -> dict:
        return {
            "title": self.title,
            "band": self.band.value if self.band else None,
            "topic": self.topic,
            "criterion": self.criterion.value if self.criterion else None,
            "lessons": [i.as_dict() for i in self.lessons],
        }


@dataclass(frozen=True)
class OrderSummary:
    """What the path model learned about the order teachers put lessons in (D046)."""

    learned: bool
    pairs: int
    agreement: float | None
    weights: dict[str, float]  # each order feature's name and its weight

    @classmethod
    def from_doc(cls, doc: dict) -> OrderSummary:
        return cls(
            learned=bool(doc.get("learned")),
            pairs=int(doc.get("pairs") or 0),
            agreement=doc.get("agreement"),
            weights=dict(doc.get("weights") or {}),
        )

    def as_dict(self) -> dict:
        return {
            "learned": self.learned,
            "pairs": self.pairs,
            "agreement": self.agreement,
            "weights": dict(self.weights),
        }


@dataclass
class LearningPlan:
    """A path the path model composed for a learner, or proposed to a teacher (D046).

    Kept as one document: `goal` beside `plan`, and under `plan` the units with
    their lessons, the warnings, and on a composed plan how many lessons were
    looked at and the order model.
    """

    plan_id: str
    owner_id: str  # the account the plan is for; kept as `account_id`
    audience: Role  # a learner's own plan, or a teacher's proposal
    goal: PlanGoal
    units: list[PlannedUnit]
    active: bool
    created_at: str
    warnings: list[str] = field(default_factory=list)
    candidates: int | None = None  # the published lessons the model chose from
    order_model: OrderSummary | None = None

    @classmethod
    def from_doc(cls, row: dict) -> LearningPlan:
        out = fields(row, PLAN_FIELDS)
        plan = out["plan"] or {}  # type: ignore[index]
        order = plan.get("order_model")
        return cls(
            plan_id=out["plan_id"],  # type: ignore[index]
            owner_id=out["account_id"],  # type: ignore[index]
            audience=Role(out["audience"]),  # type: ignore[index]
            goal=PlanGoal.from_doc(out["goal"]),  # type: ignore[index]
            units=[PlannedUnit.from_doc(u) for u in plan.get("units") or ()],
            active=bool(out["active"]),  # type: ignore[index]
            created_at=out["created_at"],  # type: ignore[index]
            warnings=list(plan.get("warnings") or ()),
            candidates=plan.get("candidates"),
            order_model=OrderSummary.from_doc(order) if order else None,
        )

    def view(self) -> dict:
        return {
            "plan_id": self.plan_id,
            "account_id": self.owner_id,
            "audience": self.audience.value,
            "active": self.active,
            "created_at": self.created_at,
            "goal": self.goal.as_dict(),
            "plan": {
                "candidates": self.candidates,
                "order_model": self.order_model.as_dict() if self.order_model else None,
                "warnings": list(self.warnings),
                "units": [u.as_dict() for u in self.units],
            },
        }


class PlanRepository(MongoStore):
    def __init__(self, db_path: str | Path) -> None:
        self.db_path = str(db_path)
        ensure_indexes(self.db, PLAN_INDEXES, "plans")

    def save(self, account_id: str, audience: str, goal: dict, plan: dict) -> str:
        """Store a plan; a learner's new plan replaces their active one."""
        if audience not in AUDIENCES:
            raise ValueError(audience)
        audience = Role(audience).value
        plan_id = new_id("lp")
        plans = self.col("learning_plan")
        if audience == "student":
            plans.update_many(
                {"account_id": account_id, "audience": "student", "active": 1},
                {"$set": {"active": 0}},
            )
        plans.insert_one(
            {
                "plan_id": plan_id,
                "account_id": account_id,
                "audience": audience,
                "goal": goal,
                # The goal is its own field (D105): not repeated inside the plan.
                "plan": {k: v for k, v in plan.items() if k != "goal"},
                "active": 1,
                "created_at": _now(),
            }
        )
        return plan_id

    @staticmethod
    def _row(row) -> dict:
        return LearningPlan.from_doc(row).view()

    def get(self, plan_id: str) -> dict | None:
        row = self.col("learning_plan").find_one({"plan_id": plan_id})
        return self._row(row) if row else None

    def active(self, account_id: str) -> dict | None:
        """The learner's plan in force, if they asked for one."""
        row = self.col("learning_plan").find_one(
            {"account_id": account_id, "audience": "student", "active": 1},
            sort=[("created_at", DESCENDING), ("_id", DESCENDING)],
        )
        return self._row(row) if row else None

    def active_of(self, account_ids: list[str]) -> dict[str, dict]:
        """The plan in force of each of these learners who has one (D074: a class's bands)."""
        rows = self.col("learning_plan").find(
            {"account_id": {"$in": list(account_ids)}, "audience": "student", "active": 1},
            sort=[("created_at", ASCENDING), ("_id", ASCENDING)],
        )
        # Oldest first, so the newest active plan of an account wins.
        return {r["account_id"]: self._row(r) for r in rows}

    def close(self, account_id: str) -> int:
        """The learner sets their plan aside; it is kept, inactive."""
        done = self.col("learning_plan").update_many(
            {"account_id": account_id, "audience": "student", "active": 1},
            {"$set": {"active": 0}},
        )
        return done.modified_count

    def retire(self, plan_id: str) -> None:
        """A teacher's plan became a draft path; the plan itself is set aside."""
        self.col("learning_plan").update_one({"plan_id": plan_id}, {"$set": {"active": 0}})

    def of_account(self, account_id: str) -> list[dict]:
        """Every plan of one account, oldest first: the personal export."""
        rows = (
            self.col("learning_plan")
            .find({"account_id": account_id})
            .sort([("created_at", ASCENDING), ("_id", ASCENDING)])
        )
        return [self._row(r) for r in rows]

    def erase_account(self, account_id: str) -> int:
        return self.col("learning_plan").delete_many({"account_id": account_id}).deleted_count
