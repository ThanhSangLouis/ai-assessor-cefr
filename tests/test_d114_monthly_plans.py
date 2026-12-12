"""D114: monthly plans -- a number of scored recordings for 30 days, one plan a cycle.

The ledger first: a plan pays after the free runs and before the bought runs,
a refund goes back where it came from, what a plan leaves unused ends with it,
and two plans never run at once (the second waits for its own cycle). Then the
buyer's side through the real API and the sandbox gateway: a plan is bought, a
second one in the same cycle is refused until its last days, the cheaper plan
is raised to the dearer one for the difference, and run packs stay on sale
throughout.
"""

from __future__ import annotations

from datetime import UTC, datetime, timedelta
from urllib.parse import urlencode

import pytest
from test_billing import boot
from test_lessons_integration import login_as

from aicefr.metering.pricing import DEFAULT_PLANS, RENEW_DAYS, cheapest_first
from aicefr.storage.metering_repository import (
    InsufficientCredits,
    MeteredAction,
    MeteringRepository,
)

pytestmark = pytest.mark.integration

RUN = 1000
START = datetime(2026, 12, 1, 3, 0, tzinfo=UTC)


@pytest.fixture
def ledger(tmp_path) -> MeteringRepository:
    store = MeteringRepository(tmp_path / "metering.db", free_units=1 * RUN)
    store.clock = lambda: START
    return store


def at(store: MeteringRepository, moment: datetime) -> None:
    store.clock = lambda: moment


# ================================================================= the ledger


def test_a_plan_pays_after_the_free_runs_and_before_the_bought_ones(ledger):
    ledger.grant("a1", 5 * RUN, "admin", "r1", None)
    ledger.start_plan("a1", "GT1", "plus", "Plus", 2 * RUN, 30)
    taken = [ledger.hold("a1", MeteredAction.ASSESSMENT, f"r{i}", RUN) for i in range(4)]
    assert [(e["from_free"], e["from_plan"], e["from_wallet"]) for e in taken] == [
        (RUN, 0, 0),
        (0, RUN, 0),
        (0, RUN, 0),
        (0, 0, RUN),
    ]
    assert ledger.plan_left("a1") == 0 and ledger.wallet("a1") == 4 * RUN


def test_a_released_recording_gives_its_run_back_to_the_plan(ledger):
    ledger.free_units  # noqa: B018 - one free run, used first
    ledger.hold("a1", MeteredAction.ASSESSMENT, "free", RUN)
    ledger.start_plan("a1", "GT1", "plus", "Plus", 3 * RUN, 30)
    held = ledger.hold("a1", MeteredAction.ASSESSMENT, "r1", RUN)
    assert held["from_plan"] == RUN and held["plan_ref"] == "GT1"
    ledger.settle("r1", MeteredAction.ASSESSMENT, result=False)
    assert ledger.plan_left("a1") == 3 * RUN


def test_what_a_plan_leaves_unused_ends_with_it_and_bought_runs_stay(ledger):
    ledger.hold("a1", MeteredAction.ASSESSMENT, "free", RUN)
    ledger.grant("a1", 2 * RUN, "order", "DL1", None)
    ledger.start_plan("a1", "GT1", "plus", "Plus", 60 * RUN, 30)
    at(ledger, START + timedelta(days=30, seconds=1))
    assert ledger.plan_left("a1") == 0
    entry = ledger.hold("a1", MeteredAction.ASSESSMENT, "r1", RUN)
    assert (entry["from_plan"], entry["from_wallet"]) == (0, RUN)
    with pytest.raises(InsufficientCredits):
        ledger.hold("a1", MeteredAction.ASSESSMENT, "r2", 2 * RUN)


def test_a_plan_is_put_on_the_wallet_once_per_order(ledger):
    first = ledger.start_plan("a1", "GT1", "plus", "Plus", 60 * RUN, 30)
    again = ledger.start_plan("a1", "GT1", "plus", "Plus", 60 * RUN, 30)
    assert first == again
    assert len(ledger._wallet("a1").plans) == 1


def test_a_second_plan_waits_for_its_own_cycle(ledger):
    first = ledger.start_plan("a1", "GT1", "plus", "Plus", 60 * RUN, 30)
    second = ledger.start_plan("a1", "GT2", "pro", "Pro", 150 * RUN, 30)
    assert second["starts_at"] == first["ends_at"]
    state = ledger.plan_state("a1")
    assert state["current"]["order_id"] == "GT1" and state["next"]["order_id"] == "GT2"
    at(ledger, START + timedelta(days=31))
    assert ledger.plan_state("a1")["current"]["order_id"] == "GT2"
    assert ledger.plan_left("a1") == 150 * RUN


def test_an_upgrade_adds_recordings_and_keeps_the_end(ledger):
    plan = ledger.start_plan("a1", "GT1", "plus", "Plus", 60 * RUN, 30)
    raised = ledger.upgrade_plan("a1", "NG1", "pro", "Pro", 90 * RUN)
    assert (raised["tier"], raised["milli_runs"], raised["ends_at"]) == (
        "pro",
        150 * RUN,
        plan["ends_at"],
    )
    assert ledger.upgrade_plan("a1", "NG1", "pro", "Pro", 90 * RUN)["milli_runs"] == 150 * RUN
    at(ledger, START + timedelta(days=40))
    assert ledger.upgrade_plan("a1", "NG2", "pro", "Pro", 90 * RUN) is None


def test_the_plans_on_sale_are_the_defaults_until_an_administrator_sets_others():
    plans = cheapest_first(DEFAULT_PLANS)
    assert [(p.tier, p.runs, p.price_vnd, p.days) for p in plans] == [
        ("plus", 60, 49_000, 30),
        ("pro", 150, 99_000, 30),
    ]


# ================================================================= the buyer's side


@pytest.fixture
def m(tmp_path, monkeypatch):
    return boot(
        tmp_path,
        monkeypatch,
        AICEFR_BILLING="on",
        AICEFR_METERING="on",
        AICEFR_CREDIT_PACKS="5:10000,30:49000",
    )


def pay(m, client, order: dict) -> None:
    gw = m.billing.gateways["sandbox"]
    signed = gw.result(order["order_id"], order["amount_vnd"], "paid", datetime.now(UTC))
    assert (
        client.get("/api/v1/billing/notify/sandbox?" + urlencode(signed)).json()["RspCode"] == "00"
    )


def buy(m, client, path: str, body: dict) -> dict:
    placed = client.post(path, json=body)
    assert placed.status_code == 200, placed.text
    pay(m, client, placed.json()["order"])
    return placed.json()["order"]


def metering(m) -> MeteringRepository:
    return m.core_parts.state["metering"]


def test_a_learner_buys_a_plan_and_a_second_one_in_the_cycle_is_refused(m):
    student = login_as(m, "SV-001")
    offer = student.get("/api/v1/me/credit-packs").json()["plan_offer"]
    assert offer["can_buy"] and [p["tier"] for p in offer["plans"]] == ["plus", "pro"]
    buy(m, student, "/api/v1/me/plan-orders", {"tier": "plus"})
    plan = student.get("/api/v1/me/credits").json()["plan"]["current"]
    assert (plan["tier"], plan["runs"], plan["left"]) == ("plus", 60, 60)

    again = student.post("/api/v1/me/plan-orders", json={"tier": "pro"})
    assert again.status_code == 409 and "Mỗi chu kỳ một gói" in again.json()["detail"]
    # Past the plan, run packs as before.
    assert student.post("/api/v1/me/credit-orders", json={"runs": 5}).status_code == 200


def test_the_next_cycle_may_be_bought_in_the_last_days_and_starts_where_this_ends(m):
    student = login_as(m, "SV-002")
    buy(m, student, "/api/v1/me/plan-orders", {"tier": "plus"})
    store = metering(m)
    current = store.plan_state(account_of(m, "SV-002"))["current"]
    ends = datetime.fromisoformat(current["ends_at"])
    store.clock = lambda: ends - timedelta(days=RENEW_DAYS, seconds=-60)
    offer = student.get("/api/v1/me/credit-packs").json()["plan_offer"]
    assert offer["can_buy"] and offer["renews"]
    buy(m, student, "/api/v1/me/plan-orders", {"tier": "pro"})
    after = student.get("/api/v1/me/credits").json()["plan"]["next"]
    assert after["tier"] == "pro" and after["starts_at"] == current["ends_at"]
    refused = student.post("/api/v1/me/plan-orders", json={"tier": "pro"})
    assert refused.status_code == 409


def test_plus_is_raised_to_pro_for_the_difference(m):
    student = login_as(m, "SV-003")
    buy(m, student, "/api/v1/me/plan-orders", {"tier": "plus"})
    offer = student.get("/api/v1/me/credit-packs").json()["plan_offer"]
    assert offer["upgrade"] == {"tier": "pro", "name": "Pro", "add_runs": 90, "price_vnd": 50_000}
    order = buy(m, student, "/api/v1/me/plan-upgrades", {})
    assert order["amount_vnd"] == 50_000
    plan = student.get("/api/v1/me/credits").json()["plan"]["current"]
    assert (plan["tier"], plan["runs"]) == ("pro", 150)
    assert student.get("/api/v1/me/credit-packs").json()["plan_offer"]["upgrade"] is None


def account_of(m, code: str) -> str:
    from test_lessons_integration import account_id

    return account_id(m, code)


def test_an_administrator_sets_the_plans_and_a_form_without_them_keeps_them(m):
    admin = login_as(m, "QT-01", "admin")
    prices = admin.get("/api/v1/admin/prices").json()
    body = {k: prices[k] for k in (
        "first_minute_runs", "extra_minute_runs", "upgrade_runs", "passage_runs",
        "lesson_minute_runs", "lesson_free_per_day", "lesson_daily_cap", "idpoint_per_run",
        "free_runs", "packs",
    )}  # fmt: skip
    plans = [p | ({"price_vnd": 39_000} if p["tier"] == "plus" else {}) for p in prices["plans"]]
    saved = admin.put("/api/v1/admin/prices", json=body | {"plans": plans})
    assert saved.status_code == 200, saved.text
    assert saved.json()["plans"][0] == {
        "tier": "plus", "name": "Plus", "runs": 60, "price_vnd": 39_000, "days": 30,
    }  # fmt: skip
    kept = admin.put("/api/v1/admin/prices", json=body).json()["plans"]
    assert kept[0]["price_vnd"] == 39_000
    student = login_as(m, "SV-004")
    offer = student.get("/api/v1/me/credit-packs").json()["plan_offer"]
    assert offer["plans"][0]["price_vnd"] == 39_000
