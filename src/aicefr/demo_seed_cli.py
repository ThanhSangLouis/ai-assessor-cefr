"""Demo figures for the administrator's pages, from 01/11/2026 on (SCRUM-194).

A fresh deployment shows empty charts. This command writes a small, made-up
school -- teachers, students, classes, scored recordings, run-pack orders,
wallets with their ledger and the daily counters of the AI rewrite -- so every
figure on `/admin` has something to show, and takes all of it away again.

What is written is DEMO DATA, never a learner's: the accounts live on the
domain that receives no mail (`seed-...@demo.speakup.fit`), the scores come
from a random generator and are stamped with the model version `demo-seed`,
and the orders carry the reference `DEMO-SEED` -- no payment took place. None
of it is a result of the project's experiments.

The figures agree with each other, because one simulation makes them all:

* a recording takes a free run of its cycle, else a run of the wallet; a
  learner with neither buys a pack first, or does not record;
* a paid order is the wallet's top-up, the ledger's charges are the scored
  recordings, and the balance is what is left of the two;
* an AI rewrite belongs to a charged recording (D107) and is counted on the
  provider's day it was asked on.

Safe to run beside real data: it only adds documents of its own accounts, it
adds its counts on top of a day's real AI counters (and subtracts exactly
those on rollback), and it never touches the provider's current day, whose
counter decides the real daily cap. No gateway is asked, no mail is sent, no
audit entry is written.

Everything written is listed in one manifest (`system`, key
`demo_seed.manifest`), written before the first document: `rollback` deletes
what the manifest lists, also after an `apply` that stopped half-way.

Run:
    python -m aicefr.demo_seed_cli plan                 # the figures, nothing is written
    python -m aicefr.demo_seed_cli apply --yes
    python -m aicefr.demo_seed_cli status
    python -m aicefr.demo_seed_cli rollback --yes
"""

from __future__ import annotations

import argparse
import json
import random
import secrets
import sys
from collections import Counter
from dataclasses import dataclass, field, replace
from datetime import UTC, date, datetime, time, timedelta

from aicefr.accounts_cli import SEED_DOMAIN
from aicefr.billing.payments import PENDING_MINUTES, OrderStatus
from aicefr.coach import usage
from aicefr.config import get_settings
from aicefr.contracts import (
    Assessment,
    Band,
    CoachUpgrade,
    Criterion,
    CriterionCoverage,
    QcResult,
    QcStatus,
    ReasonCode,
    Response,
    ResponseStatus,
    Review,
)
from aicefr.metering.pricing import UNITS_PER_RUN
from aicefr.practice.assessment_bank import ASSESSMENT_PROMPTS
from aicefr.practice.streak import LOCAL_TZ
from aicefr.scoring.band_map import BAND_MAP_VERSION, DEFAULT_THRESHOLDS, to_band
from aicefr.storage.auth_repository import AuthRepository, Role
from aicefr.storage.billing_repository import BillingRepository, Order
from aicefr.storage.classroom_repository import Classroom, ClassroomRepository
from aicefr.storage.db import SYSTEM, get_setting, next_id, now_iso, set_setting
from aicefr.storage.metering_repository import (
    LedgerEntry,
    LedgerState,
    MeteredAction,
    MeteringRepository,
    cycle,
)
from aicefr.storage.repository import Repository

SEED = "speakup-demo-2026-11"
START = date(2026, 11, 1)
MANIFEST_KEY = "demo_seed.manifest"
ORDER_REFERENCE = "DEMO-SEED"
MODEL_VERSION = "demo-seed"
CONFIG_VERSION = "v1"
PROMPT_VERSION = "v1"
TEACHERS = 3
STUDENTS = 48
# What the rewrite of a demo recording says: no model was asked, so there is none.
UPGRADE_TEXT = "Demo data: no rewritten answer was generated for this recording."

FAMILY = ("Nguyễn", "Trần", "Lê", "Phạm", "Hoàng", "Huỳnh", "Phan", "Vũ", "Võ", "Đặng",
          "Bùi", "Đỗ", "Hồ", "Ngô", "Dương", "Lý")  # fmt: skip
MIDDLE = ("Văn", "Thị", "Minh", "Ngọc", "Thanh", "Quốc", "Gia", "Hoài", "Khánh", "Bảo",
          "Thuỳ", "Đức", "Anh", "Hữu")  # fmt: skip
GIVEN = ("An", "Bình", "Châu", "Dũng", "Giang", "Hà", "Hiếu", "Khoa", "Lan", "Linh", "Long",
         "Mai", "Nam", "Ngân", "Nhi", "Phúc", "Quân", "Quỳnh", "Sơn", "Tâm", "Thảo", "Trang",
         "Trí", "Tú", "Uyên", "Vy", "Yến", "Khôi", "Đạt", "My")  # fmt: skip
ROOM_NAMES = ("Speaking tối 2-4-6", "Speaking tối 3-5-7", "Speaking cuối tuần")
# The hours of a Vietnam day people record in, the evening most of all.
HOURS = (7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20, 21, 22)
HOUR_WEIGHTS = (2, 3, 3, 2, 2, 3, 2, 2, 2, 3, 4, 6, 9, 10, 8, 4)
REJECTIONS = (
    ReasonCode.AUDIO_TOO_SHORT,
    ReasonCode.HIGH_SILENCE_RATIO,
    ReasonCode.LOW_SNR,
)
KEPT = "Đồng ý với kết quả của máy."
RAISED = "Phát âm và độ trôi chảy tốt hơn máy ước lượng."
LOWERED = "Nhiều lỗi ngữ pháp máy chưa tính tới."


def stamp(at: datetime) -> str:
    """A moment as documents keep it: UTC, to the second."""
    return at.astimezone(UTC).isoformat(timespec="seconds")


def teacher_email(i: int) -> str:
    return f"seed-gv-{i:02d}@{SEED_DOMAIN}"


def student_email(i: int) -> str:
    return f"seed-hv-{i:03d}@{SEED_DOMAIN}"


@dataclass(frozen=True)
class SeedInput:
    """What the figures depend on, read from the deployment before anything is made."""

    until: date  # the last Vietnam day that gets data
    coach_before: str  # the provider's day no counter is written on, nor any later
    packs: tuple[tuple[int, int], ...]  # (runs, price in VND), as on sale
    free_units: int  # free runs of a cycle, in thousandths
    price_input_usd: float = 0.30
    price_output_usd: float = 2.50


@dataclass(frozen=True)
class Person:
    email: str
    role: Role
    full_name: str
    created_at: str
    last_login_at: str | None
    disabled: bool = False


@dataclass(frozen=True)
class Room:
    class_id: str
    name: str
    teacher: str  # email
    members: tuple[str, ...]  # emails, in joining order
    created_at: str


@dataclass(frozen=True)
class Decision:
    """A teacher keeping or correcting the machine's result."""

    teacher: str  # email
    at: str
    new_score: float | None  # None: kept
    new_band: Band
    reason: str


@dataclass(frozen=True)
class Attempt:
    """One recording handed in, and how it ended."""

    response_id: str
    owner: str  # email
    task_id: str
    at: datetime
    status: ResponseStatus
    score: float | None
    band: Band | None
    reasons: tuple[ReasonCode, ...]
    duration_ms: int
    # What the machine said, before a teacher's decision moved it.
    machine_score: float | None = None
    machine_band: Band | None = None
    decision: Decision | None = None
    upgrade_at: str | None = None


@dataclass(frozen=True)
class Purchase:
    order_id: str
    owner: str  # email
    runs: int
    amount_vnd: int
    status: OrderStatus
    at: datetime
    settled_at: str | None = None


@dataclass
class WalletState:
    owner: str  # email
    balance: int = 0
    period: str = ""
    free_used: int = 0
    grants: list[dict] = field(default_factory=list)


@dataclass
class Plan:
    """Everything `apply` writes; owners are emails until the accounts exist."""

    people: list[Person] = field(default_factory=list)
    rooms: list[Room] = field(default_factory=list)
    attempts: list[Attempt] = field(default_factory=list)
    purchases: list[Purchase] = field(default_factory=list)
    ledger: list[LedgerEntry] = field(default_factory=list)
    wallets: list[WalletState] = field(default_factory=list)
    # provider day -> the counters added on it, and who asked
    coach: dict[str, dict] = field(default_factory=dict)

    def totals(self) -> dict:
        paid = [p for p in self.purchases if p.status is OrderStatus.PAID]
        months = Counter()
        for p in paid:
            months[p.at.astimezone(LOCAL_TZ).strftime("%Y-%m")] += p.amount_vnd
        return {
            "accounts": dict(Counter(p.role.value for p in self.people)),
            "disabled": sum(p.disabled for p in self.people),
            "classes": len(self.rooms),
            "responses": len(self.attempts),
            "by_status": dict(Counter(a.status.value for a in self.attempts)),
            "by_band": dict(sorted(Counter(a.band.value for a in self.attempts if a.band).items())),
            "teacher_verified": sum(a.decision is not None for a in self.attempts),
            "orders": dict(Counter(p.status.value for p in self.purchases)),
            "revenue_vnd": sum(p.amount_vnd for p in paid),
            "revenue_by_month": dict(sorted(months.items())),
            "runs_sold": sum(p.runs for p in paid),
            "runs_charged": sum(
                e.charged for e in self.ledger if e.action is MeteredAction.ASSESSMENT
            )
            // UNITS_PER_RUN,
            "wallet_runs_left": sum(w.balance for w in self.wallets) // UNITS_PER_RUN,
            "coach_days": len(self.coach),
            "coach_requests": sum(d["counts"]["requests"] for d in self.coach.values()),
        }


# ================================================================= the simulation


def _name(rng: random.Random) -> str:
    return f"{rng.choice(FAMILY)} {rng.choice(MIDDLE)} {rng.choice(GIVEN)}"


def _moment(rng: random.Random, day: date) -> datetime:
    hour = rng.choices(HOURS, HOUR_WEIGHTS)[0]
    return datetime.combine(day, time(hour, rng.randrange(60), rng.randrange(60)), LOCAL_TZ)


def _hex(rng: random.Random, digits: int) -> str:
    return f"{rng.getrandbits(4 * digits):0{digits}x}"


def _event(kind: str, detail: dict, at: str) -> dict:
    """An order's event as `BillingRepository.add_event` keeps it."""
    fingerprint = json.dumps(detail, sort_keys=True, ensure_ascii=False)
    return {
        "kind": kind,
        "fingerprint": fingerprint,
        "detail": detail,
        "created_at": at,
        "repeats": 0,
        "last_at": None,
    }


class _Learner:
    """One student's weeks: recordings, the runs they took, the packs bought for them."""

    def __init__(self, index: int, inp: SeedInput, teacher: str, plan: Plan) -> None:
        self.inp = inp
        self.plan = plan
        self.teacher = teacher
        self.email = student_email(index)
        self.rng = rng = random.Random(f"{SEED}/hv/{index}")
        self.name = _name(rng)
        # Most people came in the first days; the others one by one since.
        early = rng.random() < 0.6
        self.joined = START + timedelta(days=rng.randrange(10) if early else rng.randrange(10, 36))
        self.ability = rng.triangular(1.0, 5.4, 3.1)
        self.keen = rng.choices((0.15, 0.28, 0.42, 0.60), (3, 4, 3, 2))[0]
        self.buyer = rng.random() < 0.55
        self.leaves_after = rng.randrange(5, 20) if rng.random() < 0.25 else None
        self.wallet = WalletState(owner=self.email)
        self.touched = False  # a wallet document exists once a run was held or bought
        self.scored = 0
        self.last_seen: datetime | None = None
        band = to_band(self.ability, DEFAULT_THRESHOLDS)
        self.tasks = [p.task_id for p in ASSESSMENT_PROMPTS if p.band is band] or [
            ASSESSMENT_PROMPTS[0].task_id
        ]

    @property
    def left_early(self) -> bool:
        return self.leaves_after is not None

    def run(self) -> None:
        end = self.inp.until
        if self.leaves_after is not None:
            end = min(end, self.joined + timedelta(days=self.leaves_after))
        day = self.joined
        while day <= end:
            rng = self.rng
            # Drawn every day, used or not: a longer period only adds days.
            chance, more, first = rng.random(), rng.random(), _moment(rng, day)
            weekend = 0.8 if day.weekday() >= 5 else 1.0
            if chance < self.keen * weekend:
                # One recording, often a second, now and then a third.
                for k in range(1 + (more < 0.45) + (more < 0.15)):
                    self.record(first + timedelta(minutes=11 * k))
            day += timedelta(days=1)

    # ------------------------------------------------------------ runs

    def _buy(self, at: datetime) -> bool:
        """Top the wallet up before recording at `at`; False when this learner does not buy."""
        rng = self.rng
        roll = rng.random()
        if not self.buyer:
            if roll < 0.06:  # opened the checkout and left
                self._order(at - timedelta(minutes=rng.randrange(2, 9)), OrderStatus.EXPIRED)
            return False
        if roll < 0.12:
            self._order(at - timedelta(minutes=rng.randrange(25, 40)), OrderStatus.EXPIRED)
        elif roll < 0.20:
            self._order(at - timedelta(minutes=rng.randrange(10, 20)), OrderStatus.CANCELLED)
        elif roll < 0.24:
            self._order(at - timedelta(minutes=rng.randrange(10, 20)), OrderStatus.FAILED)
        paid = self._order(at - timedelta(minutes=rng.randrange(2, 9)), OrderStatus.PAID)
        credited = stamp(datetime.fromisoformat(paid.settled_at) + timedelta(seconds=1))
        self.wallet.balance += paid.runs * UNITS_PER_RUN
        self.wallet.grants.append(
            {
                "grant_id": _hex(rng, 16),
                "units": paid.runs * UNITS_PER_RUN,
                "source": "order",
                "ref": paid.order_id,
                "by": None,
                "created_at": credited,
            }
        )
        self.touched = True
        return True

    def _order(self, at: datetime, status: OrderStatus) -> Purchase:
        rng = self.rng
        packs = self.inp.packs
        # The small pack sells most: each larger one a sixth as often.
        runs, price = rng.choices(packs, [6 ** (len(packs) - i) for i in range(len(packs))])[0]
        settled = None
        if status is not OrderStatus.EXPIRED:
            settled = stamp(at + timedelta(seconds=rng.randrange(40, 180)))
        made = Purchase(
            order_id=f"DL{at.astimezone(LOCAL_TZ):%y%m%d}{rng.getrandbits(24):06X}",
            owner=self.email,
            runs=runs,
            amount_vnd=price,
            status=status,
            at=at,
            settled_at=settled,
        )
        self.plan.purchases.append(made)
        return made

    def _hold(self, at: datetime) -> tuple[int, int, str] | None:
        """Take one run for a recording at `at`: (free, wallet, cycle), or None when refused."""
        w, units = self.wallet, UNITS_PER_RUN
        period = cycle(at.astimezone(UTC))
        left = self.inp.free_units - (w.free_used if w.period == period else 0)
        free = max(0, min(units, left))
        rest = units - free
        if rest > w.balance and not self._buy(at):
            return None
        if w.period != period:
            w.period, w.free_used = period, 0
        w.free_used += free
        w.balance -= rest
        self.touched = True
        return free, rest, period

    def _release(self, free: int, rest: int, period: str) -> None:
        """Give a hold back where it came from: nothing was scored."""
        self.wallet.balance += rest
        if self.wallet.period == period:
            self.wallet.free_used -= free

    # ------------------------------------------------------------ a recording

    def record(self, at: datetime) -> None:
        rng = self.rng
        # Every draw of a recording is made here, whatever becomes of it.
        rid, entry_id, upgrade_id = _hex(rng, 12), _hex(rng, 16), _hex(rng, 16)
        task_id = rng.choice(self.tasks)
        outcome, noise = rng.random(), rng.gauss(0, 0.28)
        seconds, took = rng.uniform(40, 60), rng.randrange(18, 55)
        why = rng.choice(REJECTIONS)
        wants_upgrade, upgrade_in = rng.random() < 0.6, rng.randrange(120, 900)
        tokens = (rng.randrange(900, 1500), rng.randrange(300, 620))
        # Most are decided within two days; a slow week happens.
        slow = rng.random() < 0.3
        wait = rng.randrange(60, 200) if slow else rng.randrange(4, 60)
        review = (wait, rng.random(), rng.uniform(0.3, 0.6))

        held = self._hold(at)
        if held is None:
            return
        free, rest, period = held
        self.last_seen = at
        settled = stamp(at + timedelta(seconds=took))

        if outcome < 0.06:
            status, score, reasons = ResponseStatus.REJECTED, None, (why,)
            if why is ReasonCode.AUDIO_TOO_SHORT:
                seconds = seconds / 6
        elif outcome < 0.09:
            status, score, reasons = (
                ResponseStatus.FAILED,
                None,
                (ReasonCode.PROCESSING_INTERRUPTED,),
            )
        else:
            waits = outcome < 0.20
            status = ResponseStatus.REVIEW_REQUIRED if waits else ResponseStatus.COMPLETED
            reasons = (ReasonCode.ASR_LOW_CONFIDENCE,) if waits else ()
            # A little better with every scored recording, up to a point.
            gain = min(0.6, 0.035 * self.scored)
            score = round(min(5.6, max(0.8, self.ability + gain + noise)), 2)
            self.scored += 1

        charged = UNITS_PER_RUN if score is not None else 0
        if not charged:
            self._release(free, rest, period)
        self.plan.ledger.append(
            LedgerEntry(
                entry_id=entry_id,
                user_ref=self.email,
                action=MeteredAction.ASSESSMENT,
                key=rid,
                from_free=free,
                from_wallet=rest,
                charged=charged,
                state=LedgerState.CHARGED if charged else LedgerState.RELEASED,
                period=period,
                created_at=stamp(at),
                settled_at=settled,
            )
        )

        band = to_band(score, DEFAULT_THRESHOLDS) if score is not None else None
        machine_score, machine_band = score, band
        decision = None
        if status is ResponseStatus.REVIEW_REQUIRED:
            decision = self._decide(at, score, band, review)
            if decision is not None:
                status = ResponseStatus.COMPLETED
                if decision.new_score is not None:
                    score, band = decision.new_score, decision.new_band

        upgrade_at = None
        if status is ResponseStatus.COMPLETED and wants_upgrade and band is not Band.C2:
            upgrade_at = self._upgrade(at + timedelta(seconds=upgrade_in), rid, upgrade_id, tokens)

        self.plan.attempts.append(
            Attempt(
                response_id=rid,
                owner=self.email,
                task_id=task_id,
                at=at,
                status=status,
                score=score,
                band=band,
                reasons=reasons,
                duration_ms=int(seconds * 1000),
                machine_score=machine_score,
                machine_band=machine_band,
                decision=decision,
                upgrade_at=upgrade_at,
            )
        )

    def _decide(
        self, at: datetime, score: float, band: Band, drawn: tuple[int, float, float]
    ) -> Decision | None:
        """The class's teacher decides a waiting recording, some hours or days later.

        A recording of the last days may still wait when the period ends: those
        are the ones left in the review queue.
        """
        hours, edit, step = drawn
        when = at + timedelta(hours=hours)
        if when.astimezone(LOCAL_TZ).date() > self.inp.until:
            return None
        if edit < 0.75:
            return Decision(self.teacher, stamp(when), None, band, KEPT)
        up = edit < 0.9
        new = round(min(5.6, max(0.8, score + (step if up else -step))), 2)
        return Decision(
            self.teacher,
            stamp(when),
            new,
            to_band(new, DEFAULT_THRESHOLDS),
            RAISED if up else LOWERED,
        )

    def _upgrade(
        self, at: datetime, rid: str, entry_id: str, tokens: tuple[int, int]
    ) -> str | None:
        """The AI rewrite of a charged recording (D107: the run paid for it)."""
        day = usage.provider_day(at.astimezone(UTC))
        # Never the provider's current day: its counter decides the real cap.
        if day >= self.inp.coach_before or at.astimezone(LOCAL_TZ).date() > self.inp.until:
            return None
        asked = stamp(at)
        self.plan.ledger.append(
            LedgerEntry(
                entry_id=entry_id,
                user_ref=self.email,
                action=MeteredAction.UPGRADE,
                key=f"upgrade-{rid}",
                from_free=0,
                from_wallet=0,
                charged=0,
                state=LedgerState.CHARGED,
                period=cycle(at.astimezone(UTC)),
                created_at=asked,
                settled_at=stamp(at + timedelta(seconds=6)),
                included=True,
            )
        )
        row = self.plan.coach.setdefault(day, {"counts": Counter(), "accounts": set()})
        row["counts"].update(
            requests=1,
            free_requests=1,
            upgrades=1,
            input_tokens=tokens[0],
            output_tokens=tokens[1],
        )
        row["accounts"].add(self.email)
        return asked


def build_plan(inp: SeedInput) -> Plan:
    """The whole demo school up to `inp.until`; the same input gives the same plan."""
    if inp.until < START:
        raise ValueError(f"ngày cuối phải từ {START.isoformat()} trở đi")
    if not inp.packs:
        raise ValueError("không có gói lượt nào đang bán")
    plan = Plan()
    last_moment = datetime.combine(inp.until, time(21, 30), LOCAL_TZ)

    teachers = []
    for i in range(1, TEACHERS + 1):
        rng = random.Random(f"{SEED}/gv/{i}")
        created = datetime.combine(START, time(8, 10 * i), LOCAL_TZ)
        teachers.append(teacher_email(i))
        plan.people.append(
            Person(
                email=teacher_email(i),
                role=Role.TEACHER,
                full_name=_name(rng),
                created_at=stamp(created),
                last_login_at=stamp(last_moment - timedelta(hours=i)),
            )
        )

    members: dict[str, list[tuple[date, str]]] = {t: [] for t in teachers}
    disabled = 0
    for i in range(1, STUDENTS + 1):
        # Everyone studies in a class: a teacher reviews only their classes (D071),
        # and a recording nobody may review would wait in the queue for ever.
        teacher = teachers[i % TEACHERS]
        learner = _Learner(i, inp, teacher, plan)
        if learner.joined > inp.until:
            continue
        learner.run()
        members[teacher].append((learner.joined, learner.email))
        if learner.touched:
            plan.wallets.append(learner.wallet)
        # Two who left early and never paid were turned off by the administrator.
        off = learner.left_early and not learner.buyer and disabled < 2
        disabled += off
        seen = learner.last_seen or datetime.combine(learner.joined, time(19, 0), LOCAL_TZ)
        plan.people.append(
            Person(
                email=learner.email,
                role=Role.STUDENT,
                full_name=learner.name,
                created_at=stamp(datetime.combine(learner.joined, time(18, i % 60), LOCAL_TZ)),
                last_login_at=stamp(seen - timedelta(minutes=3)),
                disabled=off,
            )
        )

    for i, teacher in enumerate(teachers):
        rng = random.Random(f"{SEED}/lop/{i}")
        plan.rooms.append(
            Room(
                class_id="lop-" + _hex(rng, 10),
                name=ROOM_NAMES[i],
                teacher=teacher,
                members=tuple(email for _, email in sorted(members[teacher])),
                created_at=stamp(datetime.combine(START, time(9, 15 * i), LOCAL_TZ)),
            )
        )

    plan.attempts.sort(key=lambda a: (a.at, a.response_id))
    plan.purchases.sort(key=lambda p: (p.at, p.order_id))
    plan.ledger.sort(key=lambda e: (e.created_at, e.entry_id))
    for row in plan.coach.values():
        counts = row["counts"]
        counts["cost_usd"] = round(
            (
                counts["input_tokens"] * inp.price_input_usd
                + counts["output_tokens"] * inp.price_output_usd
            )
            / 1_000_000,
            6,
        )
    plan.coach = dict(sorted(plan.coach.items()))
    return plan


# ================================================================= documents


def _response(a: Attempt) -> Response:
    rejected = a.status is ResponseStatus.REJECTED
    qc = QcResult(
        duration_ms=a.duration_ms,
        sample_rate_hz=16000,
        channels=1,
        silence_ratio=0.62 if ReasonCode.HIGH_SILENCE_RATIO in a.reasons else 0.18,
        clipping_ratio=0.0,
        snr_db=6.0 if ReasonCode.LOW_SNR in a.reasons else 24.0,
        qc_status=QcStatus.REJECT if rejected else QcStatus.PASS,
        reasons=list(a.reasons) if rejected else [],
    )
    assessment = None
    if a.score is not None:
        assessment = Assessment(
            overall_0_6=a.score,
            overall_band=a.band,
            criteria=[CriterionCoverage(criterion=c, coverage=1.0) for c in Criterion],
            model_version=MODEL_VERSION,
            band_map_version=BAND_MAP_VERSION,
            scored_at=stamp(a.at + timedelta(seconds=30)),
            reasons=[] if rejected else list(a.reasons),
            teacher_verified=a.decision is not None,
        )
    return Response(
        response_id=a.response_id,
        status=a.status,
        qc=qc,
        assessment=assessment,
        reasons=list(a.reasons),
        config_version=CONFIG_VERSION,
        prompt_version=PROMPT_VERSION,
    )


def _order_doc(p: Purchase, buyer_id: str) -> dict:
    created = stamp(p.at)
    events = [_event("created", {"amount": p.amount_vnd, "runs": p.runs}, created)]
    credited = None
    if p.settled_at:
        # What a gateway would have said is not made up: the event says what this is.
        events.append(
            _event(
                "demo",
                {"outcome": p.status.value, "note": "demo data, no payment took place"},
                p.settled_at,
            )
        )
    if p.status is OrderStatus.PAID:
        credited = stamp(datetime.fromisoformat(p.settled_at) + timedelta(seconds=1))  # type: ignore[arg-type]
        events.append(_event("credited", {"runs": p.runs}, credited))
    return Order(
        order_id=p.order_id,
        runs=p.runs,
        amount_vnd=p.amount_vnd,
        status=p.status,
        buyer_id=buyer_id,
        created_at=created,
        expires_at=stamp(p.at + timedelta(minutes=PENDING_MINUTES)),
        credited_at=credited,
        reference=ORDER_REFERENCE if p.settled_at else None,
        settled_at=p.settled_at,
        events=events,
    ).to_doc()


# ================================================================= the stores


class Stores:
    """The two stores the demo data lives in: the core's and the ledger's."""

    def __init__(self, core: str, metering: str) -> None:
        self.core_target, self.metering_target = core, metering
        self.repo = Repository(core)
        self.auth = AuthRepository(core)
        self.classrooms = ClassroomRepository(core)
        self.billing = BillingRepository(core)
        self.metering = MeteringRepository(metering)

    @property
    def core(self):
        return self.repo.db

    def manifest(self) -> dict | None:
        return get_setting(self.core, MANIFEST_KEY)

    def seed_input(self, until: date) -> SeedInput:
        settings = get_settings()
        prices = self.metering.price_list()
        packs = (
            tuple((int(p["runs"]), int(p["price_vnd"])) for p in prices.get("packs", []))
            if prices
            else tuple(settings.credit_packs)
        )
        return SeedInput(
            until=until,
            coach_before=usage.provider_day(),
            packs=tuple(sorted(packs)),
            free_units=self.metering.free_units,
            price_input_usd=settings.coach_price_input_usd,
            price_output_usd=settings.coach_price_output_usd,
        )


class SeedRefused(Exception):
    """The store is not in a state this command may write to."""


def _check_free(stores: Stores, plan: Plan) -> None:
    """Nothing the plan names may exist: the seed adds, it never replaces."""
    if stores.manifest() is not None:
        raise SeedRefused("đã có dữ liệu demo trong kho: chạy rollback trước khi seed lại")
    emails = [p.email for p in plan.people]
    taken = stores.core["account"].count_documents({"email": {"$in": emails}})
    rids = [a.response_id for a in plan.attempts]
    oids = [p.order_id for p in plan.purchases]
    clash = (
        taken
        + stores.core["response"].count_documents({"response_id": {"$in": rids}})
        + stores.core["order"].count_documents({"order_id": {"$in": oids}})
        + stores.core["classroom"].count_documents(
            {"class_id": {"$in": [r.class_id for r in plan.rooms]}}
        )
    )
    if clash:
        raise SeedRefused(f"{clash} tài liệu trùng mã với dữ liệu demo đã có trong kho")


def apply(stores: Stores, plan: Plan, inp: SeedInput) -> dict:
    """Write the plan. The manifest goes first, so a run that stops can be rolled back."""
    _check_free(stores, plan)
    core = stores.core
    days = list(plan.coach)
    # A day real requests were counted on already: which counters it has, so a
    # rollback takes the seed's part away and leaves no counter it did not have.
    existing = {
        r["day"]: sorted(set(r) & set(Repository.COACH_DAY_FIELDS))
        for r in core[SYSTEM].find({"key": {"$in": ["coach_usage." + d for d in days]}})
    }
    manifest = {
        "seed": SEED,
        "state": "applying",
        "until": inp.until.isoformat(),
        "started_at": now_iso(),
        "emails": [p.email for p in plan.people],
        "account_ids": [],
        "class_ids": [r.class_id for r in plan.rooms],
        "response_ids": [a.response_id for a in plan.attempts],
        "order_ids": [p.order_id for p in plan.purchases],
        "coach": {
            d: {
                "counts": dict(row["counts"]),
                "accounts": [],
                "created": d not in existing,
                "had": existing.get(d, []),
            }
            for d, row in plan.coach.items()
        },
        "totals": plan.totals(),
    }
    set_setting(core, MANIFEST_KEY, manifest, by="demo_seed_cli")

    ids: dict[str, str] = {}
    for p in plan.people:
        # A password nobody knows: the account is opened by an administrator's
        # reset, never by a default written in this repository.
        aid = stores.auth.create_account(
            p.email, secrets.token_urlsafe(32), p.role, False, p.full_name
        )
        ids[p.email] = aid
        core["account"].update_one(
            {"account_id": aid},
            {
                "$set": {
                    "created_at": p.created_at,
                    "last_login_at": p.last_login_at,
                    "disabled": int(p.disabled),
                    "email_reminders": 0,  # the demo domain receives no mail
                }
            },
        )
    manifest["account_ids"] = list(ids.values())
    for d, row in plan.coach.items():
        manifest["coach"][d]["accounts"] = sorted(ids[e] for e in row["accounts"])
    set_setting(core, MANIFEST_KEY, manifest, by="demo_seed_cli")

    for r in plan.rooms:
        core["classroom"].insert_one(
            Classroom(
                class_id=r.class_id,
                name=r.name,
                created_at=r.created_at,
                teacher_ids=[ids[r.teacher]],
                members=[ids[m] for m in r.members],
            ).to_doc()
        )

    for a in plan.attempts:
        stores.repo.save(_response(a), a.task_id, account_id=ids[a.owner])
        extra: dict = {
            "created_at": stamp(a.at),
            "started_at": stamp(a.at + timedelta(seconds=2)),
        }
        if a.decision is not None:
            d = a.decision
            extra["reviews"] = [
                Review(
                    review_id=next_id(core, "review"),
                    reviewer_id=ids[d.teacher],
                    old_score=a.machine_score,
                    new_score=d.new_score,
                    old_band=a.machine_band,
                    new_band=d.new_band,
                    reason=d.reason,
                    created_at=d.at,
                ).model_dump(mode="json")
            ]
        if a.upgrade_at is not None and a.band is not None:
            higher = list(Band)[a.band.rank + 1]
            extra["coach_upgrade"] = CoachUpgrade(
                from_band=a.band, to_band=higher, upgraded=UPGRADE_TEXT, created_at=a.upgrade_at
            ).model_dump(mode="json")
        core["response"].update_one({"response_id": a.response_id}, {"$set": extra})

    for p in plan.purchases:
        stores.billing.create_order(_order_doc(p, ids[p.owner]))

    ledger = stores.metering.col("ledger")
    if plan.ledger:
        ledger.insert_many([replace(e, user_ref=ids[e.user_ref]).to_doc() for e in plan.ledger])
    for w in plan.wallets:
        stores.metering.col("wallet").update_one(
            {"user_ref": ids[w.owner]},
            {
                "$set": {
                    "balance": w.balance,
                    "period": w.period,
                    "free_used": w.free_used,
                    "grants": w.grants,
                }
            },
            upsert=True,
        )

    for d, row in manifest["coach"].items():
        core[SYSTEM].update_one(
            {"key": "coach_usage." + d},
            {
                "$set": {"day": d, "updated_at": now_iso()},
                "$inc": row["counts"],
                "$addToSet": {"accounts": {"$each": row["accounts"]}},
            },
            upsert=True,
        )

    manifest["state"] = "applied"
    manifest["finished_at"] = now_iso()
    set_setting(core, MANIFEST_KEY, manifest, by="demo_seed_cli")
    return manifest


def rollback(stores: Stores) -> dict:
    """Delete what the manifest lists, and the manifest. The counts of what went."""
    manifest = stores.manifest()
    if manifest is None:
        raise SeedRefused("kho không có dữ liệu demo nào để gỡ")
    core, metering = stores.core, stores.metering
    emails = manifest["emails"]
    ids = sorted(
        {a["account_id"] for a in core["account"].find({"email": {"$in": emails}})}
        | set(manifest.get("account_ids", []))
    )
    mine = {"$in": ids}
    gone = {
        # Also what such an account did after the seed, if it was ever opened.
        "response": core["response"].delete_many({"account_id": mine}).deleted_count,
        "order": core["order"].delete_many({"buyer_id": mine}).deleted_count,
        "ledger": metering.col("ledger").delete_many({"user_ref": mine}).deleted_count,
        "wallet": metering.col("wallet").delete_many({"user_ref": mine}).deleted_count,
        "classroom": core["classroom"]
        .delete_many({"class_id": {"$in": manifest["class_ids"]}})
        .deleted_count,
        "session": core["session"].delete_many({"account_id": mine}).deleted_count,
    }
    for aid in ids:
        stores.classrooms.forget_account(aid)

    days = 0
    for d, row in manifest["coach"].items():
        key = {"key": "coach_usage." + d}
        found = core[SYSTEM].find_one(key)
        if found is None:
            continue
        days += 1
        counts = row["counts"]
        left = int(found.get("requests", 0)) - int(counts.get("requests", 0))
        if row.get("created") and left <= 0:
            core[SYSTEM].delete_one(key)
            continue
        # A day with real requests keeps them: only what the seed added goes.
        back = {k: found.get(k, 0) - v for k, v in counts.items()}
        back["cost_usd"] = max(0.0, round(float(back["cost_usd"]), 6))
        had = set(row.get("had", []))
        update: dict = {
            "$set": {k: v for k, v in back.items() if k in had},
            "$pull": {"accounts": {"$in": row["accounts"]}},
        }
        if set(back) - had:
            update["$unset"] = dict.fromkeys(sorted(set(back) - had), "")
        core[SYSTEM].update_one(key, {k: v for k, v in update.items() if v})
    gone["coach_day"] = days
    gone["account"] = (
        core["account"].delete_many({"account_id": mine, "email": {"$in": emails}}).deleted_count
    )
    core[SYSTEM].delete_one({"key": MANIFEST_KEY})
    return gone


# ================================================================= the command line


def _print_totals(t: dict) -> None:
    roles = t["accounts"]
    print(
        f"  Tài khoản   : {roles.get('teacher', 0)} giảng viên, {roles.get('student', 0)} học viên"
        f" ({t['disabled']} đã tắt), {t['classes']} lớp"
    )
    print(f"  Bài nói     : {t['responses']} · theo trạng thái {t['by_status']}")
    print(f"  Theo band   : {t['by_band']} · giảng viên đã duyệt {t['teacher_verified']}")
    print(f"  Đơn hàng    : {t['orders']}")
    print(f"  Doanh thu   : {t['revenue_vnd']:,} đ · theo tháng {t['revenue_by_month']}")
    print(
        f"  Lượt        : bán {t['runs_sold']}, đã trừ {t['runs_charged']}"
        f" (gồm lượt miễn phí), còn trong ví {t['wallet_runs_left']}"
    )
    print(f"  AI viết lại : {t['coach_requests']} lần gọi trên {t['coach_days']} ngày")


def _until(args: argparse.Namespace) -> date:
    if args.until:
        return date.fromisoformat(args.until)
    return datetime.now(LOCAL_TZ).date() - timedelta(days=1)


def _stores(args: argparse.Namespace) -> Stores:
    settings = get_settings()
    return Stores(args.db or settings.store("core"), args.metering_db or settings.store("metering"))


def _plan(args: argparse.Namespace) -> int:
    stores = _stores(args)
    inp = stores.seed_input(_until(args))
    plan = build_plan(inp)
    print(f"Dữ liệu demo từ {START.isoformat()} tới {inp.until.isoformat()} (chưa ghi gì):")
    _print_totals(plan.totals())
    print(f"  Kho         : {stores.core_target} · sổ lượt {stores.metering_target}")
    return 0


def _apply(args: argparse.Namespace) -> int:
    stores = _stores(args)
    inp = stores.seed_input(_until(args))
    plan = build_plan(inp)
    if not args.yes:
        print("Chưa ghi gì. Thêm --yes để ghi dữ liệu demo sau vào kho:")
        _print_totals(plan.totals())
        return 1
    try:
        manifest = apply(stores, plan, inp)
    except SeedRefused as e:
        print(f"Từ chối: {e}.", file=sys.stderr)
        return 1
    print(f"Đã ghi dữ liệu demo tới {inp.until.isoformat()}:")
    _print_totals(manifest["totals"])
    print("Gỡ bằng: python -m aicefr.demo_seed_cli rollback --yes")
    return 0


def _status(args: argparse.Namespace) -> int:
    stores = _stores(args)
    manifest = stores.manifest()
    if manifest is None:
        print("Kho không có dữ liệu demo.")
        return 0
    print(
        f"Dữ liệu demo: trạng thái {manifest['state']}, tới {manifest['until']},"
        f" ghi lúc {manifest['started_at']}"
    )
    _print_totals(manifest["totals"])
    ids = {"$in": manifest.get("account_ids", [])}
    print(
        f"  Đang có     : {stores.core['account'].count_documents({'account_id': ids})} tài khoản,"
        f" {stores.core['response'].count_documents({'account_id': ids})} bài nói,"
        f" {stores.core['order'].count_documents({'buyer_id': ids})} đơn"
    )
    return 0


def _rollback(args: argparse.Namespace) -> int:
    stores = _stores(args)
    if not args.yes:
        print("Chưa xoá gì. Thêm --yes để gỡ toàn bộ dữ liệu demo.")
        return 1
    try:
        gone = rollback(stores)
    except SeedRefused as e:
        print(f"Từ chối: {e}.", file=sys.stderr)
        return 1
    print("Đã gỡ dữ liệu demo: " + ", ".join(f"{n} {k}" for k, n in gone.items()))
    return 0


def main(argv: list[str] | None = None) -> int:
    ap = argparse.ArgumentParser(description="Dữ liệu demo cho trang quản trị SpeakUp")
    ap.add_argument("--db", default="", help="kho của dịch vụ lõi (URL mongodb://)")
    ap.add_argument("--metering-db", default="", help="kho sổ lượt; mặc định theo cấu hình")
    sub = ap.add_subparsers(dest="command", required=True)
    for name, run, text in (
        ("plan", _plan, "in số liệu sẽ ghi, không ghi gì"),
        ("apply", _apply, "ghi dữ liệu demo"),
    ):
        p = sub.add_parser(name, help=text)
        p.add_argument(
            "--until", default="", help="ngày cuối có dữ liệu (YYYY-MM-DD), mặc định hôm qua"
        )
        p.add_argument("--yes", action="store_true", help="xác nhận ghi")
        p.set_defaults(run=run)
    sub.add_parser("status", help="dữ liệu demo đang có trong kho").set_defaults(run=_status)
    p = sub.add_parser("rollback", help="gỡ toàn bộ dữ liệu demo")
    p.add_argument("--yes", action="store_true", help="xác nhận xoá")
    p.set_defaults(run=_rollback)
    args = ap.parse_args(argv)
    return args.run(args)


if __name__ == "__main__":
    sys.exit(main())
