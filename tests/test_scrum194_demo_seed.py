"""SCRUM-194: the demo data of the administrator's pages, written and taken away.

The plan is one simulation, so its figures must agree with each other (unit).
Written to a store, the administrator's own endpoints must read those figures
back, and a rollback must leave the store as it was (integration).
"""

from __future__ import annotations

from collections import Counter
from dataclasses import replace
from datetime import UTC, date, datetime, timedelta

import pytest
from fastapi.testclient import TestClient
from test_billing import m  # noqa: F401
from test_lessons_integration import login_as

from aicefr import demo_seed_cli as seed
from aicefr.billing.payments import OrderStatus
from aicefr.coach import usage
from aicefr.config import get_settings
from aicefr.contracts import Band, ResponseStatus
from aicefr.demo_seed_cli import SeedInput, Stores, build_plan
from aicefr.metering.pricing import UNITS_PER_RUN
from aicefr.practice.streak import LOCAL_TZ
from aicefr.scoring.band_map import DEFAULT_THRESHOLDS, to_band
from aicefr.storage.db import SYSTEM
from aicefr.storage.metering_repository import LedgerState, MeteredAction

PACKS = ((10, 19_000), (30, 49_000), (100, 149_000))
FREE = 3 * UNITS_PER_RUN
INPUT = SeedInput(until=date(2026, 12, 7), coach_before="2026-12-07", packs=PACKS, free_units=FREE)


@pytest.fixture(scope="module")
def plan():
    return build_plan(INPUT)


# ================================================================= the plan agrees with itself


@pytest.mark.unit
def test_the_same_input_gives_the_same_plan(plan):
    again = build_plan(INPUT)
    assert again.totals() == plan.totals()
    assert [a.response_id for a in again.attempts] == [a.response_id for a in plan.attempts]
    assert [p.order_id for p in again.purchases] == [p.order_id for p in plan.purchases]


@pytest.mark.unit
def test_a_longer_period_only_adds_to_a_shorter_one(plan):
    shorter = build_plan(replace(INPUT, until=date(2026, 11, 20)))
    assert {a.response_id for a in shorter.attempts} < {a.response_id for a in plan.attempts}
    assert {p.order_id for p in shorter.purchases} <= {p.order_id for p in plan.purchases}
    assert all(a.at.astimezone(LOCAL_TZ).date() <= date(2026, 11, 20) for a in shorter.attempts)


@pytest.mark.unit
def test_the_plan_covers_november_and_december(plan):
    days = {a.at.astimezone(LOCAL_TZ).date() for a in plan.attempts}
    assert min(days) >= seed.START and max(days) == INPUT.until
    months = plan.totals()["revenue_by_month"]
    assert months["2026-11"] > 0 and months["2026-12"] > 0
    # Every status and most bands have something to draw.
    assert set(plan.totals()["by_status"]) == {"COMPLETED", "REVIEW_REQUIRED", "REJECTED", "FAILED"}
    assert len(plan.totals()["by_band"]) >= 4


@pytest.mark.unit
def test_runs_bought_charged_and_left_agree(plan):
    """A paid order is a top-up, a charge from the wallet takes from it: the rest is the balance."""
    by_owner = Counter()
    for p in plan.purchases:
        if p.status is OrderStatus.PAID:
            by_owner[p.owner] += p.runs * UNITS_PER_RUN
    spent = Counter()
    for e in plan.ledger:
        if e.state is LedgerState.CHARGED:
            spent[e.user_ref] += e.from_wallet
    wallets = {w.owner: w for w in plan.wallets}
    for owner, w in wallets.items():
        assert w.balance == by_owner[owner] - spent[owner]
        assert w.balance >= 0
        assert sum(g["units"] for g in w.grants) == by_owner[owner]
    # Nobody bought or was charged without a wallet.
    assert set(by_owner) | set(spent) <= set(wallets)
    paid = {p.order_id for p in plan.purchases if p.status is OrderStatus.PAID}
    assert {g["ref"] for w in plan.wallets for g in w.grants} == paid


@pytest.mark.unit
def test_free_runs_stay_within_a_cycle(plan):
    free = Counter()
    for e in plan.ledger:
        if e.state is LedgerState.CHARGED:
            free[(e.user_ref, e.period)] += e.from_free
    assert free and max(free.values()) <= FREE
    for w in plan.wallets:
        assert 0 <= w.free_used <= FREE
        assert w.free_used == free[(w.owner, w.period)]


@pytest.mark.unit
def test_every_recording_has_the_ledger_entry_of_how_it_ended(plan):
    entries = {e.key: e for e in plan.ledger if e.action is MeteredAction.ASSESSMENT}
    assert set(entries) == {a.response_id for a in plan.attempts}
    for a in plan.attempts:
        e = entries[a.response_id]
        assert e.from_free + e.from_wallet == UNITS_PER_RUN
        if a.score is None:
            assert a.status in (ResponseStatus.REJECTED, ResponseStatus.FAILED)
            assert (e.state, e.charged) == (LedgerState.RELEASED, 0)
        else:
            assert a.status in (ResponseStatus.COMPLETED, ResponseStatus.REVIEW_REQUIRED)
            assert (e.state, e.charged) == (LedgerState.CHARGED, UNITS_PER_RUN)
            assert a.band is to_band(a.score, DEFAULT_THRESHOLDS)


@pytest.mark.unit
def test_a_teachers_decision_closes_the_recording_it_was_made_on(plan):
    teachers = {r.teacher: set(r.members) for r in plan.rooms}
    decided = [a for a in plan.attempts if a.decision is not None]
    assert decided
    for a in decided:
        assert a.status is ResponseStatus.COMPLETED
        assert a.owner in teachers[a.decision.teacher]  # D071: only the class's teacher
        assert a.decision.at > seed.stamp(a.at)
        if a.decision.new_score is None:
            assert (a.score, a.band) == (a.machine_score, a.machine_band)
        else:
            assert a.score == a.decision.new_score != a.machine_score
            assert a.band is a.decision.new_band is to_band(a.score, DEFAULT_THRESHOLDS)


@pytest.mark.unit
def test_rewrites_are_counted_on_their_day_and_never_on_the_current_one(plan):
    upgrades = [e for e in plan.ledger if e.action is MeteredAction.UPGRADE]
    charged = {a.response_id for a in plan.attempts if a.status is ResponseStatus.COMPLETED}
    by_day = Counter()
    for e in upgrades:
        # D107: the run of the recording paid for its rewrite.
        assert (e.included, e.charged, e.from_free, e.from_wallet) == (True, 0, 0, 0)
        assert e.key.removeprefix("upgrade-") in charged
        by_day[usage.provider_day(datetime.fromisoformat(e.created_at))] += 1
    assert {d: row["counts"]["upgrades"] for d, row in plan.coach.items()} == dict(by_day)
    assert max(plan.coach) < INPUT.coach_before
    for row in plan.coach.values():
        c = row["counts"]
        assert c["requests"] == c["free_requests"] == c["upgrades"]
        assert c["cost_usd"] == pytest.approx(
            (c["input_tokens"] * 0.30 + c["output_tokens"] * 2.50) / 1_000_000, abs=1e-6
        )
    with_upgrade = {a.response_id for a in plan.attempts if a.upgrade_at}
    assert with_upgrade == {e.key.removeprefix("upgrade-") for e in upgrades}
    assert all(a.band is not Band.C2 for a in plan.attempts if a.upgrade_at)


@pytest.mark.unit
def test_orders_are_packs_on_sale_and_say_they_are_demo(plan):
    assert {(p.runs, p.amount_vnd) for p in plan.purchases} <= set(PACKS)
    for p in plan.purchases:
        doc = seed._order_doc(p, "buyer")
        assert doc["checkout_ref"] is None  # nothing a gateway could be asked about
        if p.status is OrderStatus.EXPIRED:
            assert doc["settled_at"] is None and doc["reference"] is None
        else:
            assert doc["reference"] == seed.ORDER_REFERENCE
            assert "demo" in [e["kind"] for e in doc["events"]]
        assert (doc["credited_at"] is not None) == (p.status is OrderStatus.PAID)


@pytest.mark.unit
def test_a_period_before_the_start_is_refused():
    with pytest.raises(ValueError):
        build_plan(replace(INPUT, until=date(2026, 10, 31)))


# ================================================================= written to a store


def _stores() -> Stores:
    settings = get_settings()
    return Stores(settings.store("core"), settings.store("metering"))


def _yesterday() -> date:
    return datetime.now(LOCAL_TZ).date() - timedelta(days=1)


def _seeded(stores: Stores):
    inp = stores.seed_input(_yesterday())
    plan = build_plan(inp)
    return plan, inp, seed.apply(stores, plan, inp)


@pytest.mark.integration
def test_the_administrators_pages_read_what_was_seeded(m):  # noqa: F811
    admin = login_as(m, "QT-01", "admin", school=False)
    stores = _stores()
    plan, inp, manifest = _seeded(stores)
    totals = plan.totals()
    assert manifest["state"] == "applied"
    # The packs are the ones this deployment sells, not the module's own.
    assert {(p.runs, p.amount_vnd) for p in plan.purchases} <= {(10, 49_000), (30, 129_000)}

    stats = admin.get("/api/v1/stats").json()
    assert stats["total"] == totals["responses"]
    assert stats["by_status"] == totals["by_status"]
    assert stats["by_band"] == totals["by_band"]
    assert stats["teacher_verified"] == totals["teacher_verified"]

    accounts = admin.get("/api/v1/admin/accounts").json()
    seeded = [a for a in accounts if a["email"].startswith("seed-")]
    assert Counter(a["role"] for a in seeded) == totals["accounts"]
    assert sum(a["disabled"] for a in seeded) == totals["disabled"]
    assert all(a["full_name"] and a["email_verified"] for a in seeded)
    week_ago = (datetime.now(UTC) - timedelta(days=7)).isoformat(timespec="seconds")
    assert sum(a["last_login_at"] >= week_ago for a in seeded) >= 10
    # Nobody can sign in to a demo account, and none is mailed.
    guess = {"email": seeded[0]["email"], "password": "matkhau-kiem-thu"}
    assert TestClient(m.app).post("/api/v1/auth/login", json=guess).status_code == 401
    assert stores.core["account"].count_documents({"email_reminders": {"$ne": 0}}) == 1  # QT-01

    orders = admin.get("/api/v1/admin/credit-orders?page_size=100&days=3660").json()
    assert orders["counts"] == totals["orders"]
    assert orders["total"] == len(plan.purchases)
    names = {p.full_name for p in plan.people}
    assert {o["buyer"] for o in orders["orders"]} <= names
    window = {d["date"]: d for d in orders["days"]}
    expected = Counter()
    for p in plan.purchases:
        day = p.at.astimezone(LOCAL_TZ).date().isoformat()
        if p.status is OrderStatus.PAID and day in window:
            expected[day] += p.amount_vnd
    assert {d: v["revenue_vnd"] for d, v in window.items() if v["revenue_vnd"]} == dict(expected)
    assert sum(expected.values()) > 0

    days = stores.repo.coach_days(list(plan.coach))
    assert sum(d["requests"] for d in days) == totals["coach_requests"]
    assert [d["upgrades"] for d in days] == [r["counts"]["upgrades"] for r in plan.coach.values()]
    coach = admin.get("/api/v1/admin/coach").json()
    assert coach["today"]["requests"] == 0  # the current provider day was left alone
    shown = {d["day"]: d["requests"] for d in coach["days"] if d["requests"]}
    assert shown == {
        d: r["counts"]["requests"]
        for d, r in plan.coach.items()
        if d in {x["day"] for x in coach["days"]}
    }

    ids = dict(zip(manifest["emails"], manifest["account_ids"], strict=True))
    for w in plan.wallets:
        assert stores.metering.wallet(ids[w.owner]) == w.balance
    since, until = "2026-11-01T00:00:00+00:00", "2026-12-01T00:00:00+00:00"
    november = sum(
        e.charged
        for e in plan.ledger
        if e.action is MeteredAction.ASSESSMENT and since <= (e.settled_at or "") < until
    )
    assert stores.metering.totals(since, until)["assessment"] == november > 0

    classes = stores.classrooms.of_teacher(None)
    assert Counter(len(stores.classrooms.get(c["class_id"])["teacher_ids"]) for c in classes) == {
        1: 3
    }
    one = next(a for a in plan.attempts if a.decision and a.decision.new_score is not None)
    kept = stores.repo.get(one.response_id)
    assert kept.assessment.teacher_verified and kept.assessment.overall_0_6 == one.score
    [review] = kept.reviews
    assert (review.old_score, review.new_score) == (one.machine_score, one.score)
    assert review.reviewer_id == ids[one.decision.teacher]


@pytest.mark.integration
def test_a_seeded_wallet_works_with_the_real_ledger(m):  # noqa: F811
    """What the seed wrote is what `hold` and `settle` go on from."""
    stores = _stores()
    plan, _inp, manifest = _seeded(stores)
    ids = dict(zip(manifest["emails"], manifest["account_ids"], strict=True))
    rich = max(plan.wallets, key=lambda w: w.balance)
    aid = ids[rich.owner]
    assert rich.balance >= UNITS_PER_RUN
    held = stores.metering.hold(
        aid, MeteredAction.ASSESSMENT, "a-new-recording", UNITS_PER_RUN, free_ok=False
    )
    assert held["from_wallet"] == UNITS_PER_RUN
    assert stores.metering.wallet(aid) == rich.balance - UNITS_PER_RUN
    stores.metering.settle("a-new-recording", MeteredAction.ASSESSMENT, result=False)
    assert stores.metering.wallet(aid) == rich.balance
    # A paid order of the seed is credited already: the service finds nothing to credit.
    assert m.billing.credit_pending() == []
    assert stores.billing.uncredited() == []
    assert m.billing.reconcile() == []


def _snapshot(stores: Stores) -> dict:
    """Every document of the collections the seed writes to, without what a write stamps."""
    out = {}
    for db, names in (
        (stores.core, ("account", "response", "order", "classroom", "session", SYSTEM)),
        (stores.metering.db, ("ledger", "wallet")),
    ):
        for name in names:
            rows = []
            for row in db[name].find({}, {"_id": 0, "updated_at": 0}):
                if "cost_usd" in row:
                    row["cost_usd"] = round(row["cost_usd"], 6)
                rows.append(repr(sorted(row.items(), key=lambda kv: kv[0])))
            out[name] = sorted(rows)
    return out


@pytest.mark.integration
def test_rollback_leaves_the_store_as_it_was(m):  # noqa: F811
    """Real documents beside the demo ones are kept, a real day's AI counters too."""
    login_as(m, "QT-01", "admin", school=False)
    learner = login_as(m, "SV-001", school=False)
    assert learner.post("/api/v1/me/credit-orders", json={"runs": 10}).status_code == 200
    stores = _stores()
    plan = build_plan(stores.seed_input(_yesterday()))
    real_day = list(plan.coach)[len(plan.coach) // 2]
    stores.repo.record_coach(
        real_day,
        account_id="someone-real",
        requests=7,
        free_requests=7,
        upgrades=5,
        cost_usd=0.0123,
    )
    before = _snapshot(stores)

    _plan, _inp, manifest = _seeded(stores)
    assert manifest["coach"][real_day]["created"] is False
    [mixed] = stores.repo.coach_days([real_day])
    assert mixed["requests"] == 7 + plan.coach[real_day]["counts"]["requests"]
    with pytest.raises(seed.SeedRefused):
        seed.apply(stores, plan, stores.seed_input(_yesterday()))  # never twice

    gone = seed.rollback(stores)
    assert gone["account"] == len(plan.people) and gone["response"] == len(plan.attempts)
    assert gone["order"] == len(plan.purchases)
    assert _snapshot(stores) == before
    assert stores.manifest() is None
    with pytest.raises(seed.SeedRefused):
        seed.rollback(stores)


@pytest.mark.integration
def test_an_apply_that_stopped_half_way_can_be_rolled_back(m, monkeypatch):  # noqa: F811
    stores = _stores()
    before = _snapshot(stores)
    inp = stores.seed_input(_yesterday())
    plan = build_plan(inp)

    def broken(order):
        raise RuntimeError("the store went away")

    monkeypatch.setattr(stores.billing, "create_order", broken)
    with pytest.raises(RuntimeError):
        seed.apply(stores, plan, inp)
    assert stores.manifest()["state"] == "applying"
    assert stores.core["response"].count_documents({}) == len(plan.attempts)

    seed.rollback(stores)
    assert _snapshot(stores) == before


@pytest.mark.integration
def test_the_command_writes_only_when_told_to(m, capsys):  # noqa: F811
    stores = _stores()
    assert seed.main(["plan"]) == 0
    assert seed.main(["apply"]) == 1  # no --yes: nothing written
    assert seed.main(["rollback", "--yes"]) == 1  # nothing to roll back
    assert stores.manifest() is None and stores.core["response"].count_documents({}) == 0

    assert seed.main(["apply", "--yes", "--until", "2026-11-20"]) == 0
    assert stores.manifest()["until"] == "2026-11-20"
    assert seed.main(["status"]) == 0
    assert seed.main(["apply", "--yes"]) == 1  # a manifest is there
    assert seed.main(["rollback"]) == 1  # no --yes: nothing deleted
    assert stores.manifest() is not None
    assert seed.main(["rollback", "--yes"]) == 0
    assert stores.manifest() is None and stores.core["response"].count_documents({}) == 0
    assert "Đã gỡ dữ liệu demo" in capsys.readouterr().out
