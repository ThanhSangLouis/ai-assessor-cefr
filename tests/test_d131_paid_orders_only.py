"""Layer 2 -- INTEGRATION: only an order somebody paid is kept (D131, SCRUM-200).

An order waits while its buyer is on the gateway's page: the gateway's message
needs it to know whom to credit and for how much. It never stands in the way
of a new order, and once it ends without money -- the gateway said failed or
cancelled, or its payment link can no longer be paid -- it is removed. Money
that arrives late through an older link is still credited. payOS is the fake
of `test_d095_payos.py`; the plans go through the sandbox gateway.
"""

from __future__ import annotations

from datetime import UTC, timedelta
from urllib.parse import parse_qs, urlparse

import pytest
from react_bundle import bundle_text
from test_billing import boot
from test_d095_payos import BODY, PRICE, path_of, payos, place, wallet, webhook  # noqa: F401
from test_lessons_integration import login_as

from aicefr.billing.payments import PENDING_MINUTES, OrderStatus
from aicefr.billing.service import RECONCILE_WINDOW

pytestmark = pytest.mark.integration


def kept(app) -> dict[str, str]:
    """Every order in the database, by its code: the status it is in."""
    return {o["order_id"]: o["status"] for o in app.billing_store.col("order").find({})}


def age(app, order_id: str, by: timedelta) -> None:
    """Make an order as old as `by`: placed then, and due at its usual time after."""
    placed = app.billing.now() - by
    app.billing_store.col("order").update_one(
        {"order_id": order_id},
        {
            "$set": {
                "created_at": placed.astimezone(UTC).isoformat(timespec="seconds"),
                "expires_at": (placed + timedelta(minutes=PENDING_MINUTES))
                .astimezone(UTC)
                .isoformat(timespec="seconds"),
            }
        },
    )


@pytest.fixture
def shop(tmp_path, monkeypatch):
    """The sandbox gateway, run packs and monthly plans on sale."""
    return boot(
        tmp_path,
        monkeypatch,
        AICEFR_BILLING="on",
        AICEFR_METERING="on",
        AICEFR_CREDIT_PACKS="5:10000,30:49000",
    )


def sandbox_choice(client, placed: dict, outcome: str):
    """The buyer's choice on the sandbox gateway's page, then the browser's way back."""
    token = parse_qs(urlparse(placed["checkout_url"]).query)["t"][0]
    return client.post(
        f"/billing/sandbox/{placed['order']['order_id']}/pay", data={"t": token, "outcome": outcome}
    )


# ================================================================= a waiting order blocks nothing


def test_a_waiting_order_never_blocks_a_new_one(payos):  # noqa: F811
    app, fake = payos
    buyer = login_as(app, "SV-001")
    first = place(buyer)["order"]

    second = place(buyer)["order"]  # at once: no fifteen minutes to sit out

    assert kept(app) == {first["order_id"]: "expired", second["order_id"]: "pending"}
    assert buyer.get("/api/v1/me/credit-packs").json()["orders"] == []


def test_a_waiting_plan_order_never_blocks_a_plan(shop):
    student = login_as(shop, "SV-001")
    left = student.post("/api/v1/me/plan-orders", json={"tier": "plus"})
    assert left.status_code == 200, left.text  # the buyer goes back without paying

    offer = student.get("/api/v1/me/credit-packs").json()["plan_offer"]
    assert offer["can_buy"] is True and not offer["why_not"]
    again = student.post("/api/v1/me/plan-orders", json={"tier": "pro"})

    assert again.status_code == 200, again.text
    assert kept(shop) == {
        left.json()["order"]["order_id"]: "expired",
        again.json()["order"]["order_id"]: "pending",
    }


def test_an_older_link_paid_late_is_still_credited(payos):  # noqa: F811
    app, fake = payos
    buyer = login_as(app, "SV-001")
    before = wallet(buyer)
    first = place(buyer)["order"]
    [old_link] = fake.links
    place(buyer)  # the first is set aside; its link is still open at payOS

    fake.pay(old_link)
    assert webhook(buyer, fake.links[old_link] | {"status": "PAID"}).status_code == 200

    assert wallet(buyer) == before + 10
    assert kept(app)[first["order_id"]] == "paid"
    [bought] = buyer.get("/api/v1/me/credit-packs").json()["orders"]
    assert bought["order_id"] == first["order_id"] and bought["credited"] is True


# ================================================================= ended without money: removed


@pytest.mark.parametrize(
    "outcome",
    ["cancelled", "failed"],
)
def test_an_order_the_gateway_closes_without_money_is_removed(shop, outcome):
    student = login_as(shop, "SV-001")
    before = wallet(student)
    placed = student.post("/api/v1/me/credit-orders", json={"runs": 5}).json()

    page = sandbox_choice(student, placed, outcome)

    # The state and the order are the facts the page carries; React words them.
    assert page.status_code == 200 and f'"state": "{outcome}"' in page.text
    assert placed["order"]["order_id"] in page.text
    assert kept(shop) == {} and wallet(student) == before
    assert student.get("/api/v1/me/credit-packs").json()["orders"] == []
    # What happened is still on record, in the audit log.
    said = login_as(shop, "QT-01", "admin").get("/api/v1/audit").json()
    assert (f"billing.{outcome}", placed["order"]["order_id"]) in [
        (a["action"], a["target_id"]) for a in said
    ]
    # And the buyer orders again at once.
    assert student.post("/api/v1/me/credit-orders", json={"runs": 5}).status_code == 200


def test_an_order_nobody_paid_is_removed_once_its_link_is_dead(payos):  # noqa: F811
    app, fake = payos
    buyer = login_as(app, "SV-001")
    old = place(buyer)["order"]["order_id"]
    recent = place(buyer)["order"]["order_id"]
    waiting = place(buyer)["order"]["order_id"]
    age(app, recent, timedelta(minutes=PENDING_MINUTES + 5))
    age(app, old, RECONCILE_WINDOW + timedelta(minutes=1))

    assert app.billing.reconcile() == []

    # Past its wait but inside the window: payOS is still asked about it, so it stays.
    assert kept(app) == {waiting: "pending", recent: "expired"}


def test_a_paid_order_is_never_removed(payos):  # noqa: F811
    app, fake = payos
    buyer = login_as(app, "SV-001")
    order = place(buyer)["order"]["order_id"]
    buyer.get(path_of(fake.pay(next(iter(fake.links)))))
    age(app, order, timedelta(days=400))

    app.billing.sweep()

    assert kept(app) == {order: "paid"}
    assert app.billing_store.forget(order) is False
    assert buyer.get(f"/billing/orders/{order}/receipt").status_code == 200


def test_unpaid_orders_kept_by_an_earlier_release_are_removed(payos):  # noqa: F811
    """What was stored before D131 goes at the first sweep; what was paid stays."""
    app, fake = payos
    buyer = login_as(app, "SV-001")
    paid = place(buyer)["order"]["order_id"]
    buyer.get(path_of(fake.pay(next(iter(fake.links)))))
    orders = app.billing_store.col("order")
    template = {k: v for k, v in orders.find_one({"order_id": paid}).items() if k != "_id"}
    for i, status in enumerate(("failed", "cancelled", "expired")):
        orders.insert_one(
            template
            | {
                "order_id": f"DL26010100000{i}",
                "status": status,
                "created_at": "2026-01-01T03:00:00+00:00",
                "runs_credited_at": None,
            }
        )
    assert len(kept(app)) == 4

    app.billing.sweep()

    assert kept(app) == {paid: "paid"}


# ================================================================= money for an order not kept


def test_money_for_an_order_no_longer_kept_is_reported_not_dropped(payos):  # noqa: F811
    app, fake = payos
    buyer = login_as(app, "SV-001")
    before = wallet(buyer)
    order = place(buyer)["order"]["order_id"]
    [link_id] = fake.links
    age(app, order, RECONCILE_WINDOW + timedelta(minutes=1))
    app.billing.sweep()
    assert kept(app) == {}

    late = webhook(buyer, fake.links[link_id] | {"status": "PAID"})

    assert late.status_code == 200 and wallet(buyer) == before
    said = login_as(app, "QT-01", "admin").get("/api/v1/audit").json()
    [lost] = [a for a in said if a["action"] == "billing.paid_without_order"]
    assert lost["target_id"] == order and f"amount={PRICE}" in lost["detail"]


# ================================================================= what the screens read


def test_the_lists_are_of_paid_orders_and_the_count_of_who_is_paying(payos):  # noqa: F811
    app, fake = payos
    buyer = login_as(app, "SV-001")
    paid = place(buyer)["order"]["order_id"]
    buyer.get(path_of(fake.pay(next(iter(fake.links)))))
    place(buyer)
    place(login_as(app, "SV-002"))
    admin = login_as(app, "QT-01", "admin")

    d = admin.get("/api/v1/admin/credit-orders").json()

    assert [o["order_id"] for o in d["orders"]] == [paid] and d["total"] == 1
    assert d["counts"] == {"paid": 1, "pending": 2}
    assert [o["order_id"] for o in buyer.get("/api/v1/me/credit-packs").json()["orders"]] == [paid]
    assert OrderStatus(d["orders"][0]["status"]) is OrderStatus.PAID


def test_the_page_of_a_buyer_who_left_says_they_may_order_again(payos):  # noqa: F811
    app, fake = payos
    buyer = login_as(app, "SV-001")
    place(buyer)

    page = buyer.get("/billing/return/payos?left=1&cancel=true&status=CANCELLED")

    assert '"state": "left"' in page.text and "hết hạn" not in page.text
    assert "Bạn đặt lại được ngay" in bundle_text()
    # The order itself still waits: its link at payOS may yet be paid.
    assert list(kept(app).values()) == ["pending"]
