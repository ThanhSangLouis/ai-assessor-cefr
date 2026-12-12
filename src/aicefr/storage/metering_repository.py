"""The ledger of the metered channel (D049): holds, charges, releases, balances.

Three collections (D060, D078), as the class diagram has them:

* `wallet` -- one document per account (`Wallet`): what it has paid for in
  advance (on the NetID channel, what NetID reports as prepaid IDPoint), the
  free runs used in the current monthly cycle, the lesson recordings of the
  current Vietnam day (D094: how many were measured, how many of them free),
  and every top-up (`grants`), each kept once per (source, reference) so a
  payment notification replayed never credits twice;
* `ledger` -- one `LedgerEntry` per (response, purpose): what was held when the
  recording came in, what was charged when it had a result, or that it was
  released. Unique on (key, action), so a retried submission or a duplicated
  event never charges twice. Entries grow with every recording, so they are
  documents of their own, pointing at the wallet by its owner;
* `price_list` -- one document, the prices an administrator set on the
  dashboard (D078): what a recording, a practice attempt and an upgraded
  answer cost, the free runs each month and the run packs on sale, with every
  earlier version and who set it. Absent until the first change: the settings
  (`AICEFR_PRICE_*`) stand until then.

No multi-document transactions (D048): every step that must not race is one
conditional update of one document. A top-up records itself and raises the
balance in the same update; a hold takes from the free runs and the balance
before its ledger entry is written, giving back what it took when the entry
turns out to exist already. Entries hold no recording, transcript or name: an
account id, a purpose, units and times.
"""

from __future__ import annotations

import uuid
from dataclasses import asdict, dataclass, field
from datetime import UTC, datetime, timedelta
from enum import Enum
from pathlib import Path

from pymongo import DESCENDING, ReturnDocument

from aicefr.metering.pricing import FREE_UNITS_PER_CYCLE, UNITS_PER_RUN
from aicefr.storage.db import IntegrityError, MongoStore
from aicefr.storage.db import now_iso as _now
from aicefr.storage.migrations import ensure_current


class MeteredAction(str, Enum):
    """What a ledger entry paid for: a recording, (D072) an upgraded answer,
    (D075) a teacher's lesson draft, (D090) a reading passage, or (D094) a
    recording on the lesson path. PRACTICE is a recording of a practice task
    (D023): none is made since D083, the entries made before keep it."""

    ASSESSMENT = "assessment"
    PRACTICE = "practice"
    UPGRADE = "upgrade"
    LESSON_DRAFT = "lesson_draft"
    DRILL_PASSAGE = "drill_passage"
    LESSON = "lesson"


class LedgerState(str, Enum):
    """Where a ledger entry is: held at submission, then charged or released, once."""

    HELD = "held"
    CHARGED = "charged"
    RELEASED = "released"


@dataclass
class LedgerEntry:
    """What one recording held, and what it was charged or given back."""

    entry_id: str
    account_id: str  # the wallet's owner
    action: MeteredAction
    charge_key: str  # the response; "upgrade-<response id>" for an upgraded answer
    from_free: int
    from_wallet: int
    charged: int
    state: LedgerState
    billing_period: str  # the monthly cycle the free runs came from
    created_at: str
    settled_at: str | None = None
    # D094, a lesson recording: the Vietnam day whose count it took, and
    # whether it was one of that day's free recordings.
    lesson_day: str | None = None
    used_free_lesson: bool | None = None
    # D107: an AI answer a scored recording's run already paid for (its
    # rewrite, or the reading passage that run brought): held and charged 0.
    covered_by_run: bool | None = None
    # D114: what the monthly plan paid, and which plan (its order id).
    from_plan: int = 0
    plan_ref: str | None = None

    @classmethod
    def from_doc(cls, doc: dict) -> LedgerEntry:
        known = cls.__dataclass_fields__
        found = {k: v for k, v in doc.items() if k in known}
        found["action"] = MeteredAction(doc["action"])
        found["state"] = LedgerState(doc["state"])
        return cls(**found)

    @property
    def held(self) -> int:
        """What was held: free runs, (D114) plan runs and wallet runs together (D103)."""
        return self.from_free + self.from_plan + self.from_wallet

    def to_doc(self) -> dict:
        return {**asdict(self), "action": self.action.value, "state": self.state.value}


@dataclass
class MonthlyPlan:
    """D114: one monthly plan bought, a cycle of its own on the wallet.

    Kept inside its wallet (`Wallet.plans`), never alone: it lives and dies
    with the wallet. `plan_id` names it; `order_id` is the order that paid for
    it, one plan an order.
    """

    plan_id: str
    order_id: str  # the order that bought it (`Order`)
    tier: str
    name: str
    milli_runs: int  # what the plan gives, in thousandths of a run
    used: int
    starts_at: str
    ends_at: str
    upgrades: list[str] = field(default_factory=list)  # upgrade orders applied

    def left(self) -> int:
        """The units still to use."""
        return max(0, self.milli_runs - self.used)

    @classmethod
    def from_doc(cls, doc: dict) -> MonthlyPlan:
        names = cls.__dataclass_fields__
        return cls(**{k: v for k, v in doc.items() if k in names})


@dataclass(frozen=True)
class Grant:
    """One top-up of a wallet, kept once per (source, ref)."""

    grant_id: str
    milli_runs: int  # what was added, in thousandths of a run
    source: str  # where it came from: an order, an administrator
    ref: str  # the order, or the administrator's own reference
    by: str | None  # the administrator who gave it; None for an order
    created_at: str

    @classmethod
    def from_doc(cls, doc: dict) -> Grant:
        return cls(
            grant_id=doc.get("grant_id") or "",
            milli_runs=int(doc.get("milli_runs") or 0),
            source=doc.get("source") or "",
            ref=doc.get("ref") or "",
            by=doc.get("by"),
            created_at=doc.get("created_at") or "",
        )


@dataclass
class Wallet:
    """One account's runs: prepaid balance, this cycle's free runs used, top-ups."""

    owner_id: str  # the owner's account; kept as `account_id`
    balance: int = 0
    billing_period: str = ""  # the cycle `free_used` counts in
    free_used: int = 0
    grants: list[Grant] = field(default_factory=list)
    # D094: the lesson recordings of `lesson_day`, and how many were free.
    lesson_day: str = ""
    lesson_used: int = 0
    lesson_free_used: int = 0
    # D114: the monthly plans bought (`MonthlyPlan`, kept as documents),
    # oldest first. Each one a cycle that does not overlap another; at most one
    # is running at a moment.
    plans: list[MonthlyPlan] = field(default_factory=list)

    @classmethod
    def from_doc(cls, doc: dict) -> Wallet:
        return cls(
            owner_id=doc["account_id"],
            balance=int(doc.get("balance", 0)),
            billing_period=doc.get("billing_period", ""),
            free_used=int(doc.get("free_used", 0)),
            grants=[Grant.from_doc(g) for g in doc.get("grants", [])],
            lesson_day=doc.get("lesson_day", ""),
            lesson_used=int(doc.get("lesson_used", 0)),
            lesson_free_used=int(doc.get("lesson_free_used", 0)),
            plans=[MonthlyPlan.from_doc(p) for p in doc.get("plans", [])],
        )

    def plan_at(self, now: str) -> MonthlyPlan | None:
        """D114: the plan running at `now` (ISO, UTC), or None."""
        return next((p for p in self.plans if p.starts_at <= now < p.ends_at), None)

    def plan_after(self, now: str) -> MonthlyPlan | None:
        """D114: a plan bought for a later cycle, not started yet at `now`."""
        return next((p for p in self.plans if p.starts_at > now), None)

    def available(self, free_units: int, period: str, now: str | None = None) -> int:
        """What can be spent now: free runs left in `period`, (D114) the plan's, the balance."""
        used = self.free_used if self.billing_period == period else 0
        plan = self.plan_at(now or _now())
        plan_left = plan.left() if plan else 0
        return max(0, free_units - used) + plan_left + self.balance


def _entry(row: dict | None) -> dict | None:
    if not row:
        return None
    entry = LedgerEntry.from_doc(row)
    return {**entry.to_doc(), "held": entry.held}


class InsufficientCredits(Exception):
    """Neither the free runs left nor the wallet cover what the action needs."""

    def __init__(self, needed: int, available: int) -> None:
        super().__init__(f"needed {needed} units, {available} available")
        self.needed = needed
        self.available = available


class DailyCapReached(Exception):
    """D094: the lesson recordings of this day reached the cap."""

    def __init__(self, cap: int) -> None:
        super().__init__(f"{cap} lesson recordings today")
        self.cap = cap


def cycle(now: datetime | None = None) -> str:
    """The monthly cycle `now` falls in, named by the month it starts in.

    Cycles start on the 16th, as NetID's accounts renew (`Chu kỳ sử dụng`), so
    the free runs come back on the same day the user's NetID month does.
    """
    now = now or datetime.now(UTC)
    year, month = now.year, now.month
    if now.day < 16:
        year, month = (year - 1, 12) if month == 1 else (year, month - 1)
    return f"{year:04d}-{month:02d}"


class MeteringRepository(MongoStore):
    def __init__(self, db_path: str | Path, free_units: int = FREE_UNITS_PER_CYCLE) -> None:
        self.db_path = str(db_path)
        self._free_units = free_units
        # D114: when a plan runs is a matter of the clock; tests move it.
        self.clock = lambda: datetime.now(UTC)
        ensure_current(self.db_path)

    def _stamp(self, at: datetime | None = None) -> str:
        """A moment as plans keep it: UTC ISO to the second, comparable as text."""
        return (at or self.clock()).astimezone(UTC).isoformat(timespec="seconds")

    # ------------------------------------------------------------ prices (D078)

    def price_list(self) -> dict | None:
        """The prices an administrator set, or None while the settings stand."""
        return self.col("price_list").find_one({"_id": "current"}, {"_id": 0})

    def price_history(self, limit: int = 10) -> list[dict]:
        """The versions before the one in force, newest first, from the audit log (D105).

        Each change of the prices is audited (`metering.prices`, its version as
        the detail): that is the history, so the price list keeps no copy.
        """
        current = (self.price_list() or {}).get("version")
        rows = (
            self.col("audit_log")
            .find({"service": "metering", "action": "metering.prices"})
            .sort("id", DESCENDING)
            .limit(limit + 1)
        )
        return [
            {"version": r["detail"], "changed_at": r["created_at"]}
            for r in rows
            if r.get("detail") != current
        ][:limit]

    def set_price_list(self, values: dict) -> dict:
        """A new version of the prices, numbered on from the one in force."""
        before = self.price_list()
        number = int(str((before or {}).get("version", "0")).rsplit("-", 1)[-1] or 0) + 1
        doc = {**values, "version": f"price-admin-{number}", "changed_at": _now()}
        self.col("price_list").replace_one({"_id": "current"}, doc, upsert=True)
        return doc

    @property
    def free_units(self) -> int:
        """Free runs each month, in thousandths: the administrator's, else the setting."""
        doc = self.price_list()
        if doc and doc.get("free_runs") is not None:
            return int(round(float(doc["free_runs"]) * UNITS_PER_RUN))
        return self._free_units

    def _wallet(self, account_id: str) -> Wallet:
        row = self.col("wallet").find_one({"account_id": account_id})
        return Wallet.from_doc(row) if row else Wallet(owner_id=account_id)

    def _ensure_wallet(self, account_id: str) -> None:
        try:
            self.col("wallet").update_one(
                {"account_id": account_id},
                {
                    "$setOnInsert": {
                        "balance": 0,
                        "billing_period": "",
                        "free_used": 0,
                        "grants": [],
                    }
                },
                upsert=True,
            )
        except IntegrityError:
            pass  # made a moment ago by another request

    # ------------------------------------------------------------ balances

    def wallet(self, account_id: str) -> int:
        return self._wallet(account_id).balance

    def free_left(self, account_id: str, period: str | None = None, free: bool = True) -> int:
        """The free units left in `period`; none for an account not allowed them (D101)."""
        if not free:
            return 0
        w = self._wallet(account_id)
        used = w.free_used if w.billing_period == (period or cycle()) else 0
        return max(0, self.free_units - used)

    def balance(self, account_id: str, free: bool = True) -> dict:
        return {
            "wallet": self.wallet(account_id),
            "free_left": self.free_left(account_id, free=free),
        }

    def available(self, account_id: str, free: bool = True) -> int:
        return self._wallet(account_id).available(
            self.free_units if free else 0, cycle(), self._stamp()
        )

    # ------------------------------------------------------------ monthly plans (D114)

    def plan_left(self, account_id: str) -> int:
        """The units the running plan still has; 0 without one."""
        plan = self._wallet(account_id).plan_at(self._stamp())
        return plan.left() if plan else 0

    def plan_state(self, account_id: str) -> dict:
        """The plan running now and the one bought for the next cycle, either may be None."""
        w = self._wallet(account_id)
        now = self._stamp()
        current, after = w.plan_at(now), w.plan_after(now)
        return {
            "current": asdict(current) if current else None,
            "next": asdict(after) if after else None,
            "now": now,
        }

    def start_plan(
        self, account_id: str, order_id: str, tier: str, name: str, units: int, days: int
    ) -> dict:
        """Put a paid plan on the wallet once per order; the plan as kept.

        It starts now, or where the plan running now ends: two cycles never
        overlap, so a second plan paid in the same cycle (the next one bought
        early, or two payments of a double click) waits for its own cycle.
        """
        if units <= 0 or days <= 0:
            raise ValueError("gói tháng phải có số bài và số ngày dương")
        self._ensure_wallet(account_id)
        for _ in range(4):
            w = self._wallet(account_id)
            kept = next((p for p in w.plans if p.order_id == order_id), None)
            if kept is not None:
                return asdict(kept)
            now = self._stamp()
            later = [p.ends_at for p in w.plans if p.ends_at > now]
            starts = max([now, *later])
            ends = self._stamp(datetime.fromisoformat(starts) + timedelta(days=days))
            plan = asdict(
                MonthlyPlan(uuid.uuid4().hex[:12], order_id, tier, name, units, 0, starts, ends)
            )
            # Only onto the wallet as it was read: a plan pushed in between
            # moves the start, so the loop reads again.
            # The list as read: no element past its end, and (when it has
            # one) the same last plan.
            where: dict = {
                "account_id": account_id,
                "plans": {"$not": {"$elemMatch": {"order_id": order_id}}},
                f"plans.{len(w.plans)}": {"$exists": False},
            }
            if w.plans:
                where[f"plans.{len(w.plans) - 1}.order_id"] = w.plans[-1].order_id
            done = self.col("wallet").update_one(where, {"$push": {"plans": plan}})
            if done.modified_count:
                return plan
        raise RuntimeError("không ghi được gói tháng, thử lại")

    def upgrade_plan(
        self, account_id: str, order_id: str, tier: str, name: str, add_units: int
    ) -> dict | None:
        """Raise the running plan to `tier`, `add_units` more, same end; once per order.

        None when no plan is running any more (the cycle ended before the
        payment came): the caller then credits the runs to the wallet instead.
        """
        w = self._wallet(account_id)
        done_before = next((p for p in w.plans if order_id in p.upgrades), None)
        if done_before is not None:
            return asdict(done_before)
        plan = w.plan_at(self._stamp())
        if plan is None:
            return None
        # Plans are only ever appended, so the running one keeps its place.
        i = w.plans.index(plan)
        moved = self.col("wallet").find_one_and_update(
            {
                "account_id": account_id,
                f"plans.{i}.order_id": plan.order_id,
                f"plans.{i}.upgrades": {"$ne": order_id},
            },
            {
                "$inc": {f"plans.{i}.milli_runs": add_units},
                "$set": {f"plans.{i}.tier": tier, f"plans.{i}.name": name},
                "$push": {f"plans.{i}.upgrades": order_id},
            },
            return_document=ReturnDocument.AFTER,
        )
        if moved is None:
            return self.upgrade_plan(account_id, order_id, tier, name, add_units)
        return next(p for p in moved["plans"] if p["order_id"] == plan.order_id)

    def _take_plan(self, account_id: str, wanted: int) -> tuple[int, str | None]:
        """Take up to `wanted` units of the running plan, atomically; (taken, its order id)."""
        for _ in range(8):
            w = self._wallet(account_id)
            plan = w.plan_at(self._stamp())
            if plan is None:
                return 0, None
            take = min(wanted, plan.left())
            if take <= 0:
                return 0, None
            # Compare-and-set on the count read, as for the free runs; plans
            # are only ever appended, so its place in the list holds.
            i = w.plans.index(plan)
            done = self.col("wallet").update_one(
                {
                    "account_id": account_id,
                    f"plans.{i}.order_id": plan.order_id,
                    f"plans.{i}.used": plan.used,
                },
                {"$inc": {f"plans.{i}.used": take}},
            )
            if done.modified_count:
                return take, plan.order_id
        return 0, None

    def _give_back_plan(self, account_id: str, plan_ref: str | None, units: int) -> None:
        """Back into the plan it came from; a plan that has ended keeps it, unused."""
        if not (units and plan_ref):
            return
        plans = self._wallet(account_id).plans
        i = next((n for n, p in enumerate(plans) if p.order_id == plan_ref), None)
        if i is not None:
            self.col("wallet").update_one(
                {
                    "account_id": account_id,
                    f"plans.{i}.order_id": plan_ref,
                    f"plans.{i}.used": {"$gte": units},
                },
                {"$inc": {f"plans.{i}.used": -units}},
            )

    def grant(self, account_id: str, units: int, source: str, ref: str, by: str | None) -> bool:
        """Credit `units` once per (source, ref); False when this top-up was credited before.

        One update records the top-up and raises the balance, and only where
        no top-up of that (source, ref) is recorded yet.
        """
        if units <= 0:
            raise ValueError("số lượt cộng phải dương")
        self._ensure_wallet(account_id)
        top_up = Grant(
            grant_id=uuid.uuid4().hex[:16],
            milli_runs=units,
            source=source,
            ref=ref,
            by=by,
            created_at=_now(),
        )
        done = self.col("wallet").update_one(
            {
                "account_id": account_id,
                "grants": {"$not": {"$elemMatch": {"source": source, "ref": ref}}},
            },
            {"$push": {"grants": asdict(top_up)}, "$inc": {"balance": units}},
        )
        return bool(done.modified_count)

    def _add_to_wallet(self, account_id: str, units: int) -> None:
        if units:
            self._ensure_wallet(account_id)
            self.col("wallet").update_one({"account_id": account_id}, {"$inc": {"balance": units}})

    # ------------------------------------------------------------ hold, charge, release

    def _take_free(self, account_id: str, period: str, wanted: int) -> int:
        """Take up to `wanted` free units of this cycle, atomically; what was taken."""
        wallets = self.col("wallet")
        self._ensure_wallet(account_id)
        # A new cycle starts from nothing used.
        wallets.update_one(
            {"account_id": account_id, "billing_period": {"$ne": period}},
            {"$set": {"billing_period": period, "free_used": 0}},
        )
        for _ in range(8):
            w = self._wallet(account_id)
            take = min(wanted, self.free_units - w.free_used)
            if take <= 0:
                return 0
            # Compare-and-set on the count read: two holds at once never both
            # take the last free run.
            done = wallets.update_one(
                {"account_id": account_id, "billing_period": period, "free_used": w.free_used},
                {"$inc": {"free_used": take}},
            )
            if done.modified_count:
                return take
        return 0

    def _give_back(
        self,
        account_id: str,
        period: str,
        free: int,
        wallet: int,
        plan: int = 0,
        plan_ref: str | None = None,
    ) -> None:
        self._give_back_plan(account_id, plan_ref, plan)
        if free:
            # Only into the cycle it came from: a new cycle starts afresh anyway.
            self.col("wallet").update_one(
                {"account_id": account_id, "billing_period": period}, {"$inc": {"free_used": -free}}
            )
        self._add_to_wallet(account_id, wallet)

    def entry(self, key: str, action: MeteredAction) -> dict | None:
        return _entry(self.col("run_ledger").find_one({"charge_key": key, "action": action.value}))

    def _take(
        self, account_id: str, period: str, units: int, free_ok: bool = True
    ) -> tuple[int, int, int, str | None]:
        """Take `units`: free runs of `period`, (D114) the running plan, then the wallet.

        Returns (free, plan, wallet, the plan's order id). The plan comes before
        the wallet because it ends and the wallet does not: a run bought in a
        pack is never lost to a plan's unused recordings. Without `free_ok`
        (D101: an email not yet verified) the free runs are skipped; a plan or
        a pack was paid for and is not. Raises InsufficientCredits, taking
        nothing, when they fall short together.
        """
        free = self._take_free(account_id, period, units) if free_ok else 0
        plan, plan_ref = self._take_plan(account_id, units - free) if units - free else (0, None)
        rest = units - free - plan
        if rest:
            paid = self.col("wallet").update_one(
                {"account_id": account_id, "balance": {"$gte": rest}}, {"$inc": {"balance": -rest}}
            )
            if not paid.modified_count:
                self._give_back(account_id, period, free, 0, plan, plan_ref)
                raise InsufficientCredits(units, self.available(account_id, free_ok))
        return free, plan, rest, plan_ref

    def hold(
        self,
        account_id: str,
        action: MeteredAction,
        key: str,
        units: int,
        free_ok: bool = True,
        included: bool = False,
    ) -> dict:
        """Hold `units` for `key`: free runs first (when `free_ok`), then the wallet.

        Idempotent: holding a key held before returns the existing entry and
        takes nothing. Raises InsufficientCredits, holding nothing, when the
        two together fall short. `included` (D107): a run already paid for it,
        so nothing is taken and the entry says so.
        """
        existing = self.entry(key, action)
        if existing is not None:
            return existing
        period = cycle()
        free, plan, rest, plan_ref = (
            (0, 0, 0, None) if included else self._take(account_id, period, units, free_ok)
        )
        entry = LedgerEntry(
            entry_id=uuid.uuid4().hex[:16],
            account_id=account_id,
            action=MeteredAction(action.value),
            charge_key=key,
            from_free=free,
            from_wallet=rest,
            charged=0,
            state=LedgerState.HELD,
            billing_period=period,
            created_at=_now(),
            covered_by_run=True if included else None,
            from_plan=plan,
            plan_ref=plan_ref,
        )
        try:
            self.col("run_ledger").insert_one(entry.to_doc())
        except IntegrityError:
            # The same key held by a concurrent request: give back what this one took.
            self._give_back(account_id, period, free, rest, plan, plan_ref)
            return self.entry(key, action)  # type: ignore[return-value]
        return _entry(entry.to_doc())

    # ------------------------------------------------------------ lesson recordings (D094)

    def lesson_today(self, account_id: str, day: str) -> dict:
        """The lesson recordings of `day` so far: measured, and free among them."""
        w = self._wallet(account_id)
        if w.lesson_day != day:
            return {"used": 0, "free_used": 0}
        return {"used": w.lesson_used, "free_used": w.lesson_free_used}

    def _take_lesson_slot(self, account_id: str, day: str, cap: int) -> str:
        """Count one more lesson recording of `day`, or raise DailyCapReached.

        One conditional update moves the count up only while it is under the
        cap, so two recordings at once never both take the last place (and
        `_take_free_lesson` does the same for the free ones). Returns the day
        counted in: `day`, unless another request already moved the wallet on
        to the next one.
        """
        wallets = self.col("wallet")
        self._ensure_wallet(account_id)
        # A new day starts from nothing. Only forward: a request computed a
        # moment before midnight never takes the wallet back a day.
        wallets.update_one(
            {
                "account_id": account_id,
                "$or": [{"lesson_day": {"$exists": False}}, {"lesson_day": {"$lt": day}}],
            },
            {"$set": {"lesson_day": day, "lesson_used": 0, "lesson_free_used": 0}},
        )
        for _ in range(3):
            day = max(day, self._wallet(account_id).lesson_day)
            counted = wallets.update_one(
                {"account_id": account_id, "lesson_day": day, "lesson_used": {"$lt": cap}},
                {"$inc": {"lesson_used": 1}},
            )
            if counted.modified_count:
                return day
            if self._wallet(account_id).lesson_day == day:
                raise DailyCapReached(cap)
        raise DailyCapReached(cap)

    def _take_free_lesson(self, account_id: str, day: str, free_per_day: int) -> bool:
        took = self.col("wallet").update_one(
            {
                "account_id": account_id,
                "lesson_day": day,
                "lesson_free_used": {"$lt": free_per_day},
            },
            {"$inc": {"lesson_free_used": 1}},
        )
        return bool(took.modified_count)

    def _give_back_slot(self, account_id: str, day: str, free_slot: bool) -> None:
        """Uncount a lesson recording of `day` that got no result; a later day is left alone."""
        give: dict = {"lesson_used": -1}
        where: dict = {"account_id": account_id, "lesson_day": day, "lesson_used": {"$gt": 0}}
        if free_slot:
            give["lesson_free_used"] = -1
            where["lesson_free_used"] = {"$gt": 0}
        self.col("wallet").update_one(where, {"$inc": give})

    def hold_lesson(
        self,
        account_id: str,
        key: str,
        units: int,
        day: str,
        free_per_day: int,
        cap: int,
        free_ok: bool = True,
    ) -> dict:
        """Hold one lesson recording (D094): a place among the day's `cap`, then its price.

        The first `free_per_day` recordings of a day hold nothing; the others
        hold `units`, free runs of the month first, then the wallet. Raises
        DailyCapReached when the day is full, InsufficientCredits when the
        runs fall short; either way nothing is counted or taken. Idempotent on
        `key`, as `hold` is.
        """
        existing = self.entry(key, MeteredAction.LESSON)
        if existing is not None:
            return existing
        day = self._take_lesson_slot(account_id, day, cap)
        # D101: no free recording of the day, nor free run of the month, for
        # an account whose email is not verified yet.
        free_slot = free_ok and self._take_free_lesson(account_id, day, free_per_day)
        units = 0 if free_slot else units
        period = cycle()
        try:
            free, plan, rest, plan_ref = self._take(account_id, period, units, free_ok)
        except InsufficientCredits:
            self._give_back_slot(account_id, day, free_slot)
            raise
        entry = LedgerEntry(
            entry_id=uuid.uuid4().hex[:16],
            account_id=account_id,
            action=MeteredAction.LESSON,
            charge_key=key,
            from_free=free,
            from_wallet=rest,
            charged=0,
            state=LedgerState.HELD,
            billing_period=period,
            created_at=_now(),
            lesson_day=day,
            used_free_lesson=free_slot,
            from_plan=plan,
            plan_ref=plan_ref,
        )
        try:
            self.col("run_ledger").insert_one(entry.to_doc())
        except IntegrityError:
            self._give_back(account_id, period, free, rest, plan, plan_ref)
            self._give_back_slot(account_id, day, free_slot)
            return self.entry(key, MeteredAction.LESSON)  # type: ignore[return-value]
        return _entry(entry.to_doc())

    def settle(
        self,
        key: str,
        action: MeteredAction,
        result: bool,
        charge: int | None = None,
    ) -> dict | None:
        """Charge a held entry when the person got a result, release it otherwise.

        `charge` is what the recording really cost (the whole hold when not
        given), never more than was held; the rest goes back, to the wallet
        first.
        Settling twice changes nothing: the state moves from `held` once, by
        one conditional update.
        """
        current = self.entry(key, action)
        if current is None:
            return None
        if current["state"] != LedgerState.HELD.value:
            return current
        charged = (
            min(current["held"] if charge is None else charge, current["held"]) if result else 0
        )
        to = LedgerState.CHARGED if result else LedgerState.RELEASED
        moved = self.col("run_ledger").find_one_and_update(
            {"charge_key": key, "action": action.value, "state": LedgerState.HELD.value},
            {"$set": {"state": to.value, "charged": charged, "settled_at": _now()}},
            return_document=ReturnDocument.AFTER,
        )
        if moved is None:
            return self.entry(key, action)  # settled by another event a moment ago
        # What goes back goes where it came from: the wallet first, then
        # (D114) the plan, then the free runs.
        refund = current["held"] - charged
        to_wallet = min(refund, current["from_wallet"])
        to_plan = min(refund - to_wallet, int(current.get("from_plan") or 0))
        self._give_back(
            current["account_id"],
            current["billing_period"],
            refund - to_wallet - to_plan,
            to_wallet,
            to_plan,
            current.get("plan_ref"),
        )
        if not result and current.get("lesson_day"):
            # D094: a lesson recording with no result gives its place of the day back.
            self._give_back_slot(
                current["account_id"], current["lesson_day"], bool(current["used_free_lesson"])
            )
        return _entry(moved)

    def release_stale(self, cutoff: str) -> list[str]:
        """Release every hold older than `cutoff`: its result will never come."""
        stale = self.col("run_ledger").find(
            {"state": LedgerState.HELD.value, "created_at": {"$lte": cutoff}},
            {"charge_key": 1, "action": 1},
        )
        released = []
        for row in list(stale):
            done = self.settle(row["charge_key"], MeteredAction(row["action"]), result=False)
            if done and done["state"] == LedgerState.RELEASED.value:
                released.append(row["charge_key"])
        return released

    def runs_paid(self, account_id: str) -> int:
        """D107: the scored recordings a run was charged for, ever."""
        return self.col("run_ledger").count_documents(
            {
                "account_id": account_id,
                "action": MeteredAction.ASSESSMENT.value,
                "state": LedgerState.CHARGED.value,
                "charged": {"$gt": 0},
            }
        )

    def included_taken(self, account_id: str, action: MeteredAction) -> int:
        """D107: the `action` answers a run paid for, held or charged (not released)."""
        return self.col("run_ledger").count_documents(
            {
                "account_id": account_id,
                "action": action.value,
                "covered_by_run": True,
                "state": {"$ne": LedgerState.RELEASED.value},
            }
        )

    def history(self, account_id: str, limit: int = 50) -> list[dict]:
        rows = (
            self.col("run_ledger")
            .find({"account_id": account_id})
            .sort([("created_at", DESCENDING), ("_id", DESCENDING)])
            .limit(limit)
        )
        return [_entry(r) for r in rows]  # type: ignore[misc]

    def history_page(
        self, account_id: str, *, window: dict[str, str], skip: int, limit: int
    ) -> tuple[list[dict], int]:
        """One page of an account's ledger, newest first, and how many rows match.

        SCRUM-212: `window` is `activity.day_window`, on the row's `created_at`.
        """
        query: dict = {"account_id": account_id}
        if window:
            query["created_at"] = window
        rows = (
            self.col("run_ledger")
            .find(query)
            .sort([("created_at", DESCENDING), ("_id", DESCENDING)])
            .skip(skip)
            .limit(limit)
        )
        total = self.col("run_ledger").count_documents(query)
        return [_entry(r) for r in rows], total  # type: ignore[misc]

    def totals(self, since: str, until: str) -> dict[str, int]:
        """Units charged per purpose in [since, until): the statement to reconcile."""
        out: dict[str, int] = {}
        rows = self.col("run_ledger").find(
            {"state": LedgerState.CHARGED.value, "settled_at": {"$gte": since, "$lt": until}},
            {"action": 1, "charged": 1},
        )
        for r in rows:
            out[r["action"]] = out.get(r["action"], 0) + int(r["charged"])
        return out
