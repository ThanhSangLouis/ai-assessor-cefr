"""Storage of orders (D033, D060, D104): run packs bought through a gateway.

An order is what was bought -- the runs, the money, its status, the account
that placed it -- and how the gateway took the money: the checkout and
transaction numbers, and everything the gateway said about it as `events`.
D084 kept the gateway's part in a `payment` collection of its own, one per
order; D104 folds it back, since it was never read without its order. Nothing
about a person beyond the account is held: no card number, bank account or
payer name ever reaches this file (BR-32).

Marking an order paid is one conditional update, guarded by the order's
status: when the browser's return and the gateway's notification report the
same payment at once, exactly one of them settles it, and the same update
writes the result.

D075: one centre and no service plans. The `license` collection of D033 is
neither read nor written any more; what a deployment already holds there is
left as it was.
"""

from __future__ import annotations

import json
import re
from dataclasses import asdict, dataclass, field
from dataclasses import fields as dc_fields
from pathlib import Path

from pymongo import DESCENDING

from aicefr.billing.order_state import CLOSED_UNPAID, SETTLEABLE, sources
from aicefr.billing.payments import OrderStatus
from aicefr.storage.db import (
    MongoStore,
    ensure_indexes,
    ensure_system,
    get_setting,
    set_setting,
    setting_once,
)
from aicefr.storage.db import now_iso as _now

# order: runs of the pack, amount_vnd what was paid, checkout_ref the gateway's
# id for the checkout. Which gateway, and whether it moves real money, is the
# deployment's (D103): it runs one gateway. An event's fingerprint is its
# detail without "applied" (D035): repeats of an identical message are counted
# on the first.
INDEXES = {
    "order": [
        (("order_id",), True),
        (("created_at",), False),
        (("status", "expires_at"), False),
        (("buyer_id",), False),
        (("gateway_checkout_id",), False),
    ],
}
SETTING = "billing."  # this part's keys in `system`
NO_EVENTS = {"events": 0}  # what a list of orders reads: everything but the gateway's messages
_NO_MONEY = sorted(s.value for s in CLOSED_UNPAID)


def _known(cls, doc: dict) -> dict:
    names = {f.name for f in dc_fields(cls)}
    return {k: v for k, v in doc.items() if k in names}


@dataclass
class OrderEvent:
    """One message the gateway sent about an order, kept once (D035, D104).

    `detail` is the gateway's own message, whatever keys it carries;
    `fingerprint` is that message without "applied", and `repeats` how many
    more times the very same message came.
    """

    event_type: str
    fingerprint: str
    detail: dict
    created_at: str
    repeats: int = 0
    last_at: str | None = None

    @classmethod
    def from_doc(cls, doc: dict) -> OrderEvent:
        return cls(
            event_type=doc["event_type"],
            fingerprint=doc.get("fingerprint") or "",
            detail=dict(doc.get("detail") or {}),
            created_at=doc["created_at"],
            repeats=int(doc.get("repeats") or 0),
            last_at=doc.get("last_at"),
        )

    def view(self) -> dict:
        """The event as the screens read it: without its fingerprint."""
        return {k: v for k, v in asdict(self).items() if k != "fingerprint"}


@dataclass
class Order:
    """One purchase: a pack of runs for the account that ordered it (D053, D075).

    The account is the buyer -- a learner, or a teacher for their lesson drafts
    -- and the runs go to that account's wallet once the payment is settled.
    """

    order_id: str
    runs: int
    amount_vnd: int
    status: OrderStatus
    buyer_id: str  # the account that bought the runs (D110)
    created_at: str
    expires_at: str | None = None
    runs_credited_at: str | None = None  # when the runs reached the wallet or the plan
    gateway_checkout_id: str | None = None  # the gateway's id for the checkout opened
    bank_transaction_code: str | None = None  # the gateway's transaction number
    # When the gateway's result was written: paid, but also failed or cancelled.
    settled_at: str | None = None
    events: list[OrderEvent] = field(default_factory=list)  # what the gateway said
    # D114: what was bought -- "pack" (runs, the default and every order
    # before D114), "plan" (a monthly plan of `runs` recordings for `days`) or
    # "plan_upgrade" (the running plan raised to `tier`, `runs` more).
    order_type: str = "pack"
    tier: str | None = None
    days: int | None = None

    @classmethod
    def from_doc(cls, doc: dict) -> Order:
        found = _known(cls, doc)
        found["runs"] = int(doc["runs"])
        found["status"] = OrderStatus(doc["status"])
        found["events"] = [OrderEvent.from_doc(e) for e in doc.get("events") or []]
        return cls(**found)

    def to_doc(self) -> dict:
        return {**asdict(self), "status": self.status.value}


def _view(order: dict | None) -> dict | None:
    """An order as the screens and the service read it: without its events."""
    if order is None:
        return None
    return {k: v for k, v in Order.from_doc(order).to_doc().items() if k != "events"}


class BillingRepository(MongoStore):
    def __init__(self, db_path: str | Path) -> None:
        self.db_path = str(db_path)
        ensure_indexes(self.db, INDEXES, "billing")
        ensure_system(self.db)

    # ------------------------------------------------------------ orders

    def create_order(self, order: dict) -> dict:
        made = Order.from_doc(order)
        self.col("order").insert_one(made.to_doc())
        return _view(made.to_doc())  # type: ignore[return-value]

    def set_checkout_ref(self, order_id: str, reference: str) -> None:
        self.col("order").update_one(
            {"order_id": order_id}, {"$set": {"gateway_checkout_id": reference}}
        )

    def _views(self, rows: list[dict]) -> list[dict]:
        return [_view(r) for r in rows]  # type: ignore[misc]

    def order_by_checkout(self, reference: str) -> dict | None:
        """The order whose checkout the gateway knows by `reference` (a payOS payment link id)."""
        return _view(self.col("order").find_one({"gateway_checkout_id": reference}, NO_EVENTS))

    def order(self, order_id: str) -> dict | None:
        return _view(self.col("order").find_one({"order_id": order_id}, NO_EVENTS))

    def open_since(self, since: str) -> list[dict]:
        """Pending or expired orders created since `since`: the ones a gateway may still settle."""
        may_settle = [s.value for s in sources(OrderStatus.PAID)]
        rows = list(
            self.col("order").find(
                {"status": {"$in": may_settle}, "created_at": {"$gte": since}}, NO_EVENTS
            )
        )
        return self._views(rows)

    def opened_count(self, account_id: str, since: str) -> int:
        """How many orders this account opened since `since` that nobody paid (D099, D131).

        Waiting or set aside alike: each one opened a payment link at the
        gateway, and that is what the limit counts.
        """
        return self.col("order").count_documents(
            {
                "buyer_id": account_id,
                "status": {"$in": [s.value for s in SETTLEABLE]},
                "created_at": {"$gte": since},
            }
        )

    def paid_by(self, account_id: str, limit: int = 20) -> list[dict]:
        """What one account bought, newest first: the orders a buyer is shown (D131)."""
        rows = list(
            self.col("order")
            .find({"buyer_id": account_id, "status": OrderStatus.PAID.value}, NO_EVENTS)
            .sort([("created_at", DESCENDING), ("_id", DESCENDING)])
            .limit(limit)
        )
        return self._views(rows)

    def paid_page(
        self, account_id: str, *, window: dict[str, str], skip: int, limit: int
    ) -> tuple[list[dict], int]:
        """One page of what an account bought, newest first, and how many (SCRUM-212)."""
        query: dict = {"buyer_id": account_id, "status": OrderStatus.PAID.value}
        if window:
            query["created_at"] = window
        rows = list(
            self.col("order")
            .find(query, NO_EVENTS)
            .sort([("created_at", DESCENDING), ("_id", DESCENDING)])
            .skip(skip)
            .limit(limit)
        )
        return self._views(rows), self.col("order").count_documents(query)

    def recent(self, limit: int = 200, status: str | None = None) -> list[dict]:
        """Every account's run packs, newest first: the administrator's order list (D099)."""
        return self.page(limit=limit, status=status)[0]

    def page(
        self,
        *,
        limit: int,
        skip: int = 0,
        status: str | None = None,
        since: str | None = None,
        text: str = "",
        buyer_ids: list[str] | None = None,
    ) -> tuple[list[dict], int]:
        """One page of the administrator's order list, newest first, and how many match.

        `text` is looked for in the order's code and the gateway's reference;
        `buyer_ids` are the accounts whose name or email matched the same text,
        so either one finds the order. `since` keeps orders placed from then on.
        """
        query: dict = {}
        if status:
            query["status"] = status
        if since:
            query["created_at"] = {"$gte": since}
        if text or buyer_ids:
            either: list[dict] = []
            if text:
                like = {"$regex": re.escape(text), "$options": "i"}
                either += [{"order_id": like}, {"bank_transaction_code": like}]
            if buyer_ids:
                either.append({"buyer_id": {"$in": buyer_ids}})
            query["$or"] = either
        rows = list(
            self.col("order")
            .find(query, NO_EVENTS)
            .sort([("created_at", DESCENDING), ("_id", DESCENDING)])
            .skip(skip)
            .limit(limit)
        )
        return self._views(rows), self.col("order").count_documents(query)

    def count_by_status(self) -> dict[str, int]:
        """How many run packs are in each status, all time (D099)."""
        rows = self.col("order").aggregate([{"$group": {"_id": "$status", "n": {"$sum": 1}}}])
        return {r["_id"]: r["n"] for r in rows}

    def paid_since(self, since: str) -> list[dict]:
        """Paid run packs ordered since `since`: what the daily totals add up (D099)."""
        rows = list(
            self.col("order").find(
                {"status": OrderStatus.PAID.value, "created_at": {"$gte": since}}
            )
        )
        return self._views(rows)

    def uncredited(self) -> list[dict]:
        """Paid run packs whose runs have not reached the wallet yet (D053)."""
        rows = list(
            self.col("order").find(
                {"status": OrderStatus.PAID.value, "runs_credited_at": None}, NO_EVENTS
            )
        )
        return self._views(rows)

    def mark_credited(self, order_id: str) -> bool:
        done = self.col("order").update_one(
            {"order_id": order_id, "runs_credited_at": None}, {"$set": {"runs_credited_at": _now()}}
        )
        return bool(done.modified_count)

    def expire_pending(self, now: str) -> list[str]:
        """Pending orders past their time: expired. Returns their ids."""
        orders = self.col("order")
        # D098: only the states that may expire (pending) are looked at.
        may_expire = [s.value for s in sources(OrderStatus.EXPIRED)]
        rows = orders.find(
            {"status": {"$in": may_expire}, "expires_at": {"$lte": now}}, {"order_id": 1}
        )
        ids = []
        for r in rows:
            # Each one guarded by its status: one paid meanwhile stays paid.
            done = orders.update_one(
                {"order_id": r["order_id"], "status": {"$in": may_expire}},
                {"$set": {"status": OrderStatus.EXPIRED.value}},
            )
            if done.modified_count:
                ids.append(r["order_id"])
        return ids

    def retire_waiting(self, account_id: str) -> int:
        """The buyer orders again: their waiting orders are set aside (D131).

        Expired, not removed: the payment link of each may still be open at
        the gateway, and money that arrives through it must find its order.
        """
        may_expire = [s.value for s in sources(OrderStatus.EXPIRED)]
        done = self.col("order").update_many(
            {"buyer_id": account_id, "status": {"$in": may_expire}},
            {"$set": {"status": OrderStatus.EXPIRED.value}},
        )
        return done.modified_count

    def forget(self, order_id: str) -> bool:
        """Remove an order the gateway closed without money (D131); never a paid one."""
        done = self.col("order").delete_one({"order_id": order_id, "status": {"$in": _NO_MONEY}})
        return bool(done.deleted_count)

    def forget_unpaid(self, opened_before: str) -> int:
        """Remove what ended without money: only an order somebody paid is kept (D131).

        A failed or cancelled order goes whenever it is found. An expired one
        goes once it was opened before `opened_before`: until then its payment
        link may still be open, and the gateway is still asked about it.
        """
        done = self.col("order").delete_many(
            {
                "$or": [
                    {"status": {"$in": _NO_MONEY}},
                    {
                        "status": OrderStatus.EXPIRED.value,
                        "created_at": {"$lt": opened_before},
                    },
                ]
            }
        )
        return done.deleted_count

    def settle(
        self,
        order_id: str,
        status: OrderStatus,
        reference: str,
    ) -> bool:
        """Move an order to `status`, from a state that allows the move (D098).

        Guarded by the status the order is in, in one atomic update: returns
        False, and changes nothing, when another message settled the order
        first. The same update writes the gateway's result (D104).
        """
        allowed = [s.value for s in sources(status)]
        done = self.col("order").update_one(
            {"order_id": order_id, "status": {"$in": allowed}},
            {
                "$set": {
                    "status": status.value,
                    "bank_transaction_code": reference,
                    "settled_at": _now(),
                }
            },
        )
        return bool(done.modified_count)

    # ------------------------------------------------------------ events and settings

    def add_event(self, order_id: str, kind: str, detail: dict | None = None) -> None:
        """Keep what the gateway said about an order, on the order (D104).

        A message identical to one already kept -- same kind, same content,
        whether or not it was applied -- is counted on that event rather than
        kept again: a signed address replayed a thousand times is one event
        that says a thousand, not a thousand events. Appending is conditional
        on no such event being there, so two writers at once keep it once.
        """
        detail = detail or {}
        # A string, sorted: MongoDB compares embedded documents field by field
        # in order, so two dicts with the same content could differ.
        fingerprint = json.dumps(
            {k: v for k, v in detail.items() if k != "applied"}, sort_keys=True, ensure_ascii=False
        )
        same = {"event_type": kind, "fingerprint": fingerprint}
        orders = self.col("order")
        now = _now()
        for _ in range(2):
            counted = orders.update_one(
                {"order_id": order_id, "events": {"$elemMatch": same}},
                {"$inc": {"events.$.repeats": 1}, "$set": {"events.$.last_at": now}},
            )
            if counted.matched_count:
                return
            added = orders.update_one(
                {"order_id": order_id, "events": {"$not": {"$elemMatch": same}}},
                {"$push": {"events": asdict(OrderEvent(kind, fingerprint, detail, now))}},
            )
            if added.modified_count:
                return

    def events(self, order_id: str) -> list[dict]:
        row = self.col("order").find_one({"order_id": order_id}, {"events": 1})
        return [OrderEvent.from_doc(e).view() for e in (row or {}).get("events", [])]

    def setting(self, key: str) -> str | None:
        return get_setting(self.db, SETTING + key)

    def set_setting(self, key: str, value: str, by: str | None = None) -> None:
        set_setting(self.db, SETTING + key, value, by)

    def setting_once(self, key: str, value: str) -> str:
        """Store `value` unless the key already has one; return the value kept."""
        return setting_once(self.db, SETTING + key, value)[0]
