"""Payments for run packs: a learner or a teacher buys runs, a gateway takes the money (D053, D075).

One centre runs this deployment and nobody sells it plans any more (D075):
the institution's service plans, licences, trial and licence keys of D033 and
D034 are gone, and every staff tool is open. What is left is the one thing
that takes money: a pack of runs for the metered channel (D049), ordered by
the person who will use it, paid through a gateway (D035), credited to their
wallet once.

Off while `AICEFR_BILLING` is off: nothing is sold and no gateway is opened.
"""

from __future__ import annotations

import logging
import secrets
from collections.abc import Callable
from datetime import UTC, date, datetime, timedelta

from aicefr.billing.order_state import CLOSED_UNPAID, TransitionRefused, state_of
from aicefr.billing.payments import (
    PENDING_MINUTES,
    GatewayError,
    OrderStatus,
    PaymentResult,
)
from aicefr.contracts import ORDER_SETTLED
from aicefr.practice.streak import LOCAL_TZ

logger = logging.getLogger(__name__)

# D096: the outcomes announced on the bus as `ORDER_SETTLED`, for whoever tells
# the buyer (the identity service emails them). The publisher does not know who
# listens; a payload names the order, never the payer's email.
ANNOUNCED = frozenset({OrderStatus.PAID, OrderStatus.FAILED})

# D099: at most this many orders nobody paid, per buyer, opened within the
# window -- each one opens a payment link at the gateway. D131: an order set
# aside by a newer one counts too, or ordering again would lift the limit.
OPEN_ORDER_LIMIT = 5
OPEN_ORDER_WINDOW = timedelta(minutes=10)
# D099: how far back reconciliation asks the gateway about orders still open.
# A payOS link lives PENDING_MINUTES + 1; an hour covers it with room to spare.
RECONCILE_WINDOW = timedelta(hours=1)


class BillingOff(Exception):
    """The deployment sells nothing (AICEFR_BILLING is off, or nothing is metered)."""


class OrderError(ValueError):
    """An order that cannot be placed; the message says why, for the person."""


class TooManyOrders(OrderError):
    """The buyer already has OPEN_ORDER_LIMIT orders waiting; nothing was opened (D099)."""


class PaymentUnavailable(Exception):
    """The gateway would not open the payment; the order is marked failed. Says why."""


class BillingService:
    def __init__(
        self,
        store,  # aicefr.storage.billing_repository.BillingRepository
        settings,  # aicefr.config.Settings
        gateways,  # {name: aicefr.ports.PaymentGateway}, in the order offered; may be empty
        audit: Callable[[str, str, str | None, str | None], None],
        clock: Callable[[], datetime] = lambda: datetime.now(UTC),
        gateway_problems: list[str] | None = None,
        # D053: put runs in a buyer's wallet once per order -- the metering
        # service's `credit`; None where nothing is metered.
        credit: Callable[[str, int, str], bool] | None = None,
        # D078: the run packs on sale, as an administrator set them; the
        # settings' packs where nothing is metered.
        packs: Callable[[], tuple[tuple[int, int], ...]] | None = None,
        # D096: where a settled order is announced (the message bus); None: nowhere.
        publish: Callable[[str, dict], None] | None = None,
        # D114: the monthly plans -- the metering service's `plans`,
        # `plan_state`, `start_plan` and `upgrade_plan`; None where nothing is metered.
        plans: Callable[[], list[dict]] | None = None,
        plan_state: Callable[[str], dict] | None = None,
        start_plan: Callable[[str, str, str, str, int, int], bool] | None = None,
        upgrade_plan: Callable[[str, str, str, str, int], bool] | None = None,
    ) -> None:
        self.store = store
        self.settings = settings
        self.gateways = dict(gateways)
        # Why a gateway the settings ask for is off, for whoever reads the logs.
        self.gateway_problems = list(gateway_problems or [])
        self._audit = audit
        self._clock = clock
        self._credit = credit
        self._packs = packs or (lambda: tuple(self.settings.credit_packs))
        self._publish = publish
        self._plans = plans
        self._plan_state = plan_state
        self._start_plan = start_plan
        self._upgrade_plan = upgrade_plan

    # ------------------------------------------------------------ basics

    @property
    def enabled(self) -> bool:
        return bool(self.settings.billing_enabled)

    def gateway(self, name: str):
        """The gateway of that name if this deployment offers it, else None."""
        return self.gateways.get(name)

    @property
    def active(self):
        """The one gateway this deployment runs (D103), or None.

        The registry never runs a test gateway beside one that moves real
        money, so an order's gateway and money mode are the deployment's: they
        are not kept on each payment.
        """
        return next(iter(self.gateways.values()), None)

    def now(self) -> datetime:
        return self._clock()

    def today(self) -> date:
        return self.now().astimezone(LOCAL_TZ).date()

    def _stamp(self) -> str:
        return self.now().astimezone(UTC).isoformat(timespec="seconds")

    def _chosen_gateway(self, name: str | None):
        """The gateway asked for, or the first offered; OrderError when there is none."""
        if not self.gateways:
            raise OrderError("cổng thanh toán chưa được cấu hình trên bản triển khai này")
        gateway = self.gateways.get(name or next(iter(self.gateways)))
        if gateway is None:
            raise OrderError("bản triển khai này không có cổng thanh toán đó")
        return gateway

    @staticmethod
    def _new_order_id(prefix: str, now: datetime) -> str:
        """DL (a run pack), the local date, six random hex digits."""
        return prefix + now.astimezone(LOCAL_TZ).strftime("%y%m%d") + secrets.token_hex(3).upper()

    @staticmethod
    def _dated(order_id: str) -> bool:
        """Whether an id carries a real date, as `_new_order_id` writes one.

        A gateway's sample message names an order no day ever had; one of ours
        that is no longer kept still reads as a day.
        """
        try:
            datetime.strptime(order_id[2:8], "%y%m%d")
        except ValueError:
            return False
        return True

    @staticmethod
    def _expiry(now: datetime) -> str:
        """When a pending order nobody paid expires (payments.PENDING_MINUTES)."""
        return (
            (now + timedelta(minutes=PENDING_MINUTES)).astimezone(UTC).isoformat(timespec="seconds")
        )

    def _open_checkout(
        self,
        gateway,
        order_id: str,
        amount: int,
        description: str,
        site: str,
        client_ip: str,
        now: datetime,
    ) -> str:
        """Open the gateway's payment for an order just created; the address to send the payer."""
        site = site.rstrip("/")
        try:
            checkout = gateway.checkout(
                order_id,
                amount,
                description,
                f"{site}/billing/return/{gateway.name}",
                f"{site}/api/v1/billing/notify/{gateway.name}",
                client_ip,
                now,
            )
        except GatewayError as e:
            # Nothing was opened, so nothing can be paid: the order ends here.
            refused = PaymentResult(order_id, OrderStatus.FAILED, amount, "", e.code, str(e))
            self.settle(refused, "checkout", gateway.name)
            # Named once: "payOS không mở được…", not "payOS: payOS không mở được…".
            reason = str(e)
            said = reason if reason.startswith(gateway.title) else f"{gateway.title}: {reason}"
            raise PaymentUnavailable(said) from e
        if checkout.reference:
            self.store.set_checkout_ref(order_id, checkout.reference)
        return checkout.url

    # ------------------------------------------------------------ run packs (D053)

    @property
    def sells_credits(self) -> bool:
        return self.enabled and self._credit is not None and bool(self._packs())

    def credit_packs(self) -> list[dict]:
        return [
            {"runs": runs, "price_vnd": price, "per_run_vnd": round(price / runs)}
            for runs, price in self._packs()
        ]

    def place_credit_order(
        self,
        runs: int,
        by_account: str,
        site: str,
        client_ip: str,
        gateway_name: str | None = None,
    ) -> tuple[dict, str]:
        """A learner's order for one run pack, and the address to pay it at.

        The runs go to the account that ordered, never to another: the order
        names its buyer, and only the payment's settlement credits them.
        """
        if not self.sells_credits:
            raise BillingOff
        price = dict(self._packs()).get(runs)
        if price is None:
            raise OrderError("không có gói lượt này")
        gateway = self._chosen_gateway(gateway_name)
        now = self.now()
        self.store.expire_pending(self._stamp())
        since = (now - OPEN_ORDER_WINDOW).astimezone(UTC).isoformat(timespec="seconds")
        if self.store.opened_count(by_account, since) >= OPEN_ORDER_LIMIT:
            raise TooManyOrders("Bạn vừa mở nhiều đơn liên tiếp. Đợi vài phút rồi thử lại.")
        # D131: an order still waiting never stands in the way of a new one.
        self.store.retire_waiting(by_account)
        order_id = self._new_order_id("DL", now)
        self.store.create_order(
            {
                "order_id": order_id,
                "runs": runs,
                "amount_vnd": price,
                "status": OrderStatus.PENDING.value,
                "buyer_id": by_account,
                "created_at": self._stamp(),
                "expires_at": self._expiry(now),
            }
        )
        self.store.add_event(order_id, "created", {"amount": price, "runs": runs})
        self._audit(by_account, "billing.credit_order", order_id, f"runs={runs} amount={price}")
        url = self._open_checkout(
            gateway,
            order_id,
            price,
            f"Thanh toan don {order_id} goi {runs} luot",
            site,
            client_ip,
            now,
        )
        return self.store.order(order_id), url  # type: ignore[return-value]

    # ------------------------------------------------------------ monthly plans (D114)

    @property
    def sells_plans(self) -> bool:
        return self.enabled and self._plans is not None and bool(self._plans())

    def plans(self) -> list[dict]:
        return list(self._plans()) if self._plans is not None else []

    def _plan(self, tier: str) -> dict:
        plan = next((p for p in self.plans() if p["tier"] == tier), None)
        if plan is None:
            raise OrderError("không có gói tháng này")
        return plan

    def plan_offer(self, account_id: str) -> dict:
        """What this account may buy now: a plan, the next cycle's, an upgrade; and why not.

        D114, one plan a cycle: with a plan running, a plan may be bought only
        in its last days and only once (it starts when this one ends); an
        upgrade may be bought to a dearer plan, once, paying the difference.
        Past the plan's recordings, run packs as before.
        """
        state = self._plan_state(account_id) if self._plan_state else {}
        current, after = state.get("current"), state.get("next")
        plans = self.plans()
        upgrade = None
        if current is not None and after is None:
            now_plan = next((p for p in plans if p["tier"] == current["tier"]), None)
            dearer = [p for p in plans if now_plan and p["price_vnd"] > now_plan["price_vnd"]]
            if now_plan and dearer:
                top = dearer[0]
                upgrade = {
                    "tier": top["tier"],
                    "name": top["name"],
                    "add_runs": max(0, top["runs"] - now_plan["runs"]),
                    "price_vnd": top["price_vnd"] - now_plan["price_vnd"],
                }
        # D131: an order waiting for payment is no reason: ordering again sets it aside.
        if after is not None:
            why = "Bạn đã mua gói cho chu kỳ sau."
        elif current is not None and not state.get("renew_open"):
            why = "Mỗi chu kỳ một gói tháng. Hết bài thì mua thêm lượt lẻ."
        else:
            why = ""
        return {
            "plans": plans,
            "current": current,
            "next": after,
            "can_buy": not why,
            "renews": current is not None and not why,
            "why_not": why,
            "upgrade": upgrade if upgrade and upgrade["price_vnd"] > 0 else None,
        }

    def _place(self, by_account, gateway_name, order, description, site, client_ip):
        """Create an order already checked and open its payment; (order, address)."""
        gateway = self._chosen_gateway(gateway_name)
        now = self.now()
        self.store.expire_pending(self._stamp())
        since = (now - OPEN_ORDER_WINDOW).astimezone(UTC).isoformat(timespec="seconds")
        if self.store.opened_count(by_account, since) >= OPEN_ORDER_LIMIT:
            raise TooManyOrders("Bạn vừa mở nhiều đơn liên tiếp. Đợi vài phút rồi thử lại.")
        # D131: an order still waiting never stands in the way of a new one.
        self.store.retire_waiting(by_account)
        order |= {
            "status": OrderStatus.PENDING.value,
            "buyer_id": by_account,
            "created_at": self._stamp(),
            "expires_at": self._expiry(now),
        }
        self.store.create_order(order)
        self.store.add_event(
            order["order_id"],
            "created",
            {
                "amount": order["amount_vnd"],
                "runs": order["runs"],
                "order_type": order["order_type"],
            },
        )
        self._audit(
            by_account, f"billing.{order['order_type']}_order", order["order_id"],
            f"tier={order.get('tier')} runs={order['runs']} amount={order['amount_vnd']}",
        )  # fmt: skip
        url = self._open_checkout(
            gateway, order["order_id"], order["amount_vnd"], description, site, client_ip, now
        )
        return self.store.order(order["order_id"]), url

    def place_plan_order(
        self, tier: str, by_account: str, site: str, client_ip: str, gateway_name: str | None = None
    ) -> tuple[dict, str]:
        """A monthly plan for the account that orders it (D114), and the address to pay it at."""
        if not self.sells_plans:
            raise BillingOff
        plan = self._plan(tier)
        self.store.expire_pending(self._stamp())
        offer = self.plan_offer(by_account)
        if not offer["can_buy"]:
            raise OrderError(offer["why_not"])
        order_id = self._new_order_id("GT", self.now())
        return self._place(
            by_account, gateway_name,
            {"order_id": order_id, "order_type": "plan", "tier": plan["tier"], "runs": plan["runs"],
             "days": plan["days"], "amount_vnd": plan["price_vnd"]},
            f"Thanh toan don {order_id} goi {plan['name']}", site, client_ip,
        )  # fmt: skip

    def place_upgrade_order(
        self, by_account: str, site: str, client_ip: str, gateway_name: str | None = None
    ) -> tuple[dict, str]:
        """Raise the running plan to the dearer one, paying the difference (D114)."""
        if not self.sells_plans:
            raise BillingOff
        self.store.expire_pending(self._stamp())
        up = self.plan_offer(by_account)["upgrade"]
        if up is None:
            raise OrderError("Không nâng được gói lúc này.")
        order_id = self._new_order_id("NG", self.now())
        return self._place(
            by_account, gateway_name,
            {"order_id": order_id, "order_type": "plan_upgrade", "tier": up["tier"],
             "runs": up["add_runs"], "amount_vnd": up["price_vnd"]},
            f"Thanh toan don {order_id} nang len {up['name']}", site, client_ip,
        )  # fmt: skip

    def _plan_name(self, tier: str | None) -> str:
        plan = next((p for p in self.plans() if p["tier"] == tier), None)
        return plan["name"] if plan else (tier or "").capitalize()

    def credit_order(self, order: dict) -> bool:
        """Put a paid run pack in its buyer's wallet; True once it is there.

        Safe to call any number of times: the metering service credits once
        per order id, and a failure (the service unreachable) leaves the order
        uncredited for the next call -- the return page, the learner's page,
        or `credit_pending`.
        """
        if order["status"] != OrderStatus.PAID.value:
            return False
        if order.get("runs_credited_at"):
            return True
        kind = order.get("order_type") or "pack"
        try:
            if kind == "plan":
                if self._start_plan is None:
                    return False
                self._start_plan(
                    order["buyer_id"], order["order_id"], order["tier"],
                    self._plan_name(order["tier"]), int(order["runs"]), int(order["days"] or 30),
                )  # fmt: skip
            elif kind == "plan_upgrade":
                if self._upgrade_plan is None:
                    return False
                self._upgrade_plan(
                    order["buyer_id"], order["order_id"], order["tier"],
                    self._plan_name(order["tier"]), int(order["runs"]),
                )  # fmt: skip
            else:
                if self._credit is None:
                    return False
                self._credit(order["buyer_id"], int(order["runs"]), order["order_id"])
        except Exception:  # noqa: BLE001 - retried later; the payment itself is kept
            logger.exception("crediting order %s failed; will retry", order["order_id"])
            return False
        if self.store.mark_credited(order["order_id"]):
            self.store.add_event(order["order_id"], "credited", {"runs": order["runs"]})
        return True

    def credit_pending(self) -> list[str]:
        """Credit every paid run pack that has not reached its wallet yet."""
        return [o["order_id"] for o in self.store.uncredited() if self.credit_order(o)]

    def reconcile(self) -> list[str]:
        """Ask the gateway about every order still open, and settle what it says (D099).

        For the payment whose webhook never arrived and whose payer closed the
        page before coming back: the money moved, and nobody told this system.
        Only gateways that can be asked about a checkout (`look_up`, payOS) are
        asked, only about orders of the last RECONCILE_WINDOW that opened one,
        and only a final word is applied. Returns the orders it moved.
        """
        if not self.enabled:
            return []
        self.store.expire_pending(self._stamp())
        since = (self.now() - RECONCILE_WINDOW).astimezone(UTC).isoformat(timespec="seconds")
        moved = []
        gateway = self.active
        look_up = getattr(gateway, "look_up", None)
        for order in self.store.open_since(since):
            if look_up is None or not order["gateway_checkout_id"]:
                continue
            try:
                result = look_up(order["gateway_checkout_id"])
            except GatewayError as e:
                logger.warning("billing: reconcile %s: %s", order["order_id"], e)
                continue
            if result is None or result.outcome is OrderStatus.PENDING:
                continue  # no final word yet: nothing to keep, asked again next time
            if self.settle(result, "reconcile", gateway.name) == "ok":
                moved.append(order["order_id"])
        self.credit_pending()
        self.sweep()
        return moved

    def sweep(self) -> None:
        """Expire what waited too long, and forget what ended without money (D131).

        Only an order somebody paid is kept. An expired one stays for
        RECONCILE_WINDOW from when it was opened: until then its payment link
        may still be open, and the gateway is still asked about it.
        """
        self.store.expire_pending(self._stamp())
        before = (self.now() - RECONCILE_WINDOW).astimezone(UTC).isoformat(timespec="seconds")
        self.store.forget_unpaid(before)

    def settle(self, result: PaymentResult, via: str, gateway: str) -> str:
        """Apply a verified result from `gateway` once. Returns what happened, in VNPay's terms.

        "ok" the order moved; "already" it had been settled; "pending" the
        gateway has no final word yet and nothing changes; "amount" the amount
        is not the order's and nothing changes (BR-33); "not_found", also for a
        result that is not this order's to settle (BR-35): from a gateway this
        deployment does not run -- a test card never pays for a real order, nor
        the other way round -- or about another checkout than the one the order
        opened. Every message about a
        known order is kept as an event; an identical repeat is counted, not
        stored again.
        """
        order = self.store.order(result.order_id) if result.order_id else None
        if order is None:
            known = self.gateways.get(gateway) is not None and self._dated(result.order_id)
            if result.outcome is OrderStatus.PAID and known:
                # D131: unpaid orders are not kept, so money for one of them has
                # no order to go to. Never dropped in silence: a person settles it.
                logger.error("billing: %s paid for an order not kept: %s", gateway, result.order_id)
                self._audit(
                    f"gateway:{gateway}",
                    "billing.paid_without_order",
                    result.order_id,
                    f"amount={result.amount_vnd} ref={result.reference} via={via}",
                )
            return "not_found"
        said = {"outcome": result.outcome.value, "code": result.code, "reference": result.reference}
        if self.gateways.get(gateway) is None or (
            order["gateway_checkout_id"] and result.checkout != order["gateway_checkout_id"]
        ):
            said |= {"via": via, "from": gateway, "checkout": result.checkout}
            self.store.add_event(order["order_id"], "rejected", said)
            return "not_found"
        if result.outcome is OrderStatus.PENDING:
            self.store.add_event(
                order["order_id"], via, said | dict(result.details) | {"applied": False}
            )
            return "pending"
        if result.amount_vnd != order["amount_vnd"]:
            self.store.add_event(
                order["order_id"], "rejected", said | {"via": via, "amount": result.amount_vnd}
            )
            return "amount"
        # D098: the order's state says whether the gateway's word may still move
        # it, and where to; the store's update is guarded by the same table.
        changed = False
        state = state_of(order["status"])
        if state.settleable:
            try:
                target = state.settle(result.outcome)
            except TransitionRefused:
                self.store.add_event(order["order_id"], "rejected", said | {"via": via})
                return "already"
            changed = self.store.settle(order["order_id"], target, result.reference)
        self.store.add_event(
            order["order_id"], via, said | dict(result.details) | {"applied": changed}
        )
        if not changed:
            return "already"
        self._audit(
            f"gateway:{gateway}",
            f"billing.{result.outcome.value}",
            order["order_id"],
            f"amount={result.amount_vnd} ref={result.reference} code={result.code}",
        )
        if result.outcome is OrderStatus.PAID:
            self.credit_order(self.store.order(order["order_id"]))
        # A gateway that would not even open its page ("checkout") failed in
        # front of the buyer, who reads why on the screen: no email for that.
        if result.outcome in ANNOUNCED and via != "checkout":
            self._announce(self.store.order(order["order_id"]))
        if result.outcome in CLOSED_UNPAID:
            # D131: the gateway closed it without money, so there is nothing to keep.
            self.store.forget(order["order_id"])
        return "ok"

    def _announce(self, order: dict) -> None:
        """Tell whoever listens that this order was settled; never fails the settlement."""
        if self._publish is None:
            return
        payload = {
            "order_id": order["order_id"],
            "account_id": order["buyer_id"],
            "status": order["status"],
            "runs": int(order["runs"]),
            "amount_vnd": int(order["amount_vnd"]),
            # D114: what was bought, as the buyer reads it.
            "order_type": order.get("order_type") or "pack",
            "plan_name": self._order_name(order),
            "days": order.get("days"),
            "gateway_title": self._gateway_title(),
            "bank_transaction_code": order["bank_transaction_code"] or "",
            "live": self._live(),
            "settled_at": order["settled_at"] or self._stamp(),
        }
        try:
            self._publish(ORDER_SETTLED, payload)
        except Exception:  # noqa: BLE001 - the money moved; an email must not undo that
            logger.exception("billing: could not announce order %s", order["order_id"])

    # ------------------------------------------------------------ what the screens read

    def _order_name(self, order: dict) -> str:
        """What the order bought, as a buyer reads it."""
        kind = order.get("order_type") or "pack"
        if kind == "plan":
            name, days = self._plan_name(order.get("tier")), order.get("days") or 30
            return f"Gói {name} · {order['runs']} lượt / {days} ngày"
        if kind == "plan_upgrade":
            return f"Nâng lên gói {self._plan_name(order.get('tier'))} · thêm {order['runs']} lượt"
        return f"Gói {order['runs']} lượt"

    def order_view(self, order: dict) -> dict:
        state = state_of(order["status"])
        return {
            "order_id": order["order_id"],
            "plan_name": self._order_name(order),
            "order_type": order.get("order_type") or "pack",
            "days": order.get("days"),
            "runs": order["runs"],
            "credited": bool(order.get("runs_credited_at")),
            "amount_vnd": order["amount_vnd"],
            "status": state.status.value,
            "status_name": state.name,
            "gateway_title": self._gateway_title(),
            "live": self._live(),
            "bank_transaction_code": order["bank_transaction_code"],
            "created_at": order["created_at"],
            "settled_at": order["settled_at"],
        }

    def _gateway_title(self) -> str:
        """The name a buyer reads for the deployment's gateway."""
        return self.active.title if self.active is not None else "Chưa có cổng thanh toán"

    def _live(self) -> bool:
        """Whether the deployment's gateway moves real money."""
        return bool(self.active is not None and self.active.live)
