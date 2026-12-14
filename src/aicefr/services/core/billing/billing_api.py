"""HTTP side of payments: run packs a learner or a teacher buys (D035, D053, D075).

Three audiences, three kinds of route:

* the buyer: the run packs on sale and their own orders, and an order with the
  gateway picked (`/api/v1/me/credit-...`);
* the buyer's browser coming back from the gateway: the return page, which
  applies the result it stands for -- signed into the address (the sandbox)
  or read back from the gateway (payOS) -- and says what happened, and the
  receipt;
* the gateway's own server: the notification address, POST for payOS's
  webhook and GET for the sandbox. No session there: the signature is the
  only credential, and the answer is in the shape each gateway expects;

and the sandbox gateway's page, which stands in for a real gateway's page when
no money should move. D075: the institution's plans and licences are gone;
nothing here sells them.

Wired once at start-up through `configure`, like the other routers.
"""

from __future__ import annotations

import hmac
import logging
from collections.abc import Callable
from dataclasses import dataclass
from datetime import UTC, date, datetime, time, timedelta
from urllib.parse import quote, urlencode

from fastapi import APIRouter, Depends, Form, HTTPException, Query, Request
from fastapi.responses import HTMLResponse, JSONResponse, RedirectResponse, Response
from pydantic import BaseModel, Field
from starlette.concurrency import run_in_threadpool

from aicefr.api import period
from aicefr.api.deps import (
    ADMIN_ONLY,
    optional_account,
    require_login,
)
from aicefr.api.web import templates
from aicefr.billing.gateways import SandboxGateway
from aicefr.billing.order_state import CLOSED_UNPAID, state_of
from aicefr.billing.payments import Ack, GatewayError, Incoming, OrderStatus
from aicefr.billing.service import (
    BillingOff,
    BillingService,
    OrderError,
    PaymentUnavailable,
    TooManyOrders,
)
from aicefr.config import get_settings
from aicefr.practice.streak import LOCAL_TZ
from aicefr.storage.auth_repository import Account, Role

router = APIRouter()
logger = logging.getLogger(__name__)


def _vnd(amount: int) -> str:
    """12000000 -> "12.000.000 đ", the way Vietnamese prices are written."""
    return f"{int(amount):,}".replace(",", ".") + " đ"


def _dmy(iso: str | None) -> str:
    """2026-10-07 -> 07/10/2026."""
    return "-".join(reversed((iso or "")[:10].split("-"))).replace("-", "/") if iso else "—"


def _when(iso: str | None) -> str:
    """A stored UTC moment as Vietnam time: 2026-10-06T20:05:00+00:00 -> 07/10/2026 03:05."""
    if not iso:
        return "—"
    return datetime.fromisoformat(iso).astimezone(LOCAL_TZ).strftime("%d/%m/%Y %H:%M")


templates.env.filters["vnd"] = _vnd
templates.env.filters["dmy"] = _dmy
templates.env.filters["vn_time"] = _when


@dataclass
class Services:
    billing: BillingService
    # D099: account ids -> names, from the identity service; for the
    # administrator's order list. None: the ids are shown as they are.
    display_names: Callable[[list[str]], dict[str, str]] | None = None
    # The accounts whose name or email holds a text: how an order is found by its buyer.
    find_accounts: Callable[[str], list[str]] | None = None


_services: Services | None = None


def configure(services: Services) -> None:
    global _services
    _services = services


def svc() -> Services:
    if _services is None:  # pragma: no cover - configured at import of main
        raise RuntimeError("billing API used before configure()")
    return _services


def _billing() -> BillingService:
    return svc().billing


def _site(request: Request) -> str:
    """This system's address as a gateway reaches it: return and notification addresses are full."""
    return (get_settings().public_url or str(request.base_url)).rstrip("/")


# ================================================================= run packs (D053)


class CreditOrderIn(BaseModel):
    runs: int = Field(ge=1, le=10_000)
    gateway: str | None = Field(default=None, max_length=20)


@router.get("/api/v1/me/credit-packs", tags=["student"])
def my_credit_packs(account: Account = Depends(require_login)) -> dict:
    """The run packs on sale, the gateways, and this account's own pack orders."""
    billing = _billing()
    if not billing.sells_credits:
        return {"on_sale": False}
    billing.sweep()
    for order in billing.store.paid_by(account.account_id):
        billing.credit_order(order)  # a pack paid while the metering service was away
    return {
        "on_sale": True,
        "packs": billing.credit_packs(),
        # D114: the monthly plans, and what this account may buy of them now.
        "plan_offer": billing.plan_offer(account.account_id) if billing.sells_plans else None,
        "gateways": [
            {"name": g.name, "title": g.title, "live": g.live} for g in billing.gateways.values()
        ],
        # D131: what this account bought. An order nobody paid is not shown, nor kept.
        "orders": [billing.order_view(o) for o in billing.store.paid_by(account.account_id)],
    }


@router.get("/api/v1/me/credit-orders", tags=["student"])
def my_credit_orders(
    window: dict[str, str] = Depends(period.days),
    offset: int = Depends(period.offset),
    limit: int = Depends(period.limit),
    account: Account = Depends(require_login),
) -> dict:
    """SCRUM-212: what this account bought, a page at a time, over a range of days."""
    billing = _billing()
    if not billing.sells_credits:
        return {"items": [], "total": 0}
    rows, total = billing.store.paid_page(
        account.account_id, window=window, skip=offset, limit=limit
    )
    return {"items": [billing.order_view(o) for o in rows], "total": total}


@router.post("/api/v1/me/credit-orders", tags=["student"])
def my_credit_order(
    body: CreditOrderIn, request: Request, account: Account = Depends(require_login)
) -> dict:
    """Order one run pack; the answer carries the address of the gateway's payment page."""
    billing = _billing()
    try:
        order, url = billing.place_credit_order(
            body.runs,
            account.account_id,
            _site(request),
            request.client.host if request.client else "127.0.0.1",
            body.gateway,
        )
    except BillingOff:
        raise HTTPException(409, "bản triển khai này không bán gói lượt") from None
    except TooManyOrders as e:
        raise HTTPException(429, str(e)) from e
    except OrderError as e:
        raise HTTPException(422, str(e)) from e
    except PaymentUnavailable as e:
        raise HTTPException(502, str(e)) from e
    return {"order": billing.order_view(order), "checkout_url": url}


# ================================================================= monthly plans (D114)


class PlanOrderIn(BaseModel):
    tier: str = Field(min_length=1, max_length=20)
    gateway: str | None = Field(default=None, max_length=20)


class UpgradeOrderIn(BaseModel):
    gateway: str | None = Field(default=None, max_length=20)


def _place_or_raise(place) -> dict:
    billing = _billing()
    try:
        order, url = place()
    except BillingOff:
        raise HTTPException(409, "bản triển khai này không bán gói tháng") from None
    except TooManyOrders as e:
        raise HTTPException(429, str(e)) from e
    except OrderError as e:
        # One plan a cycle: a second one is a conflict with the one running.
        raise HTTPException(409, str(e)) from e
    except PaymentUnavailable as e:
        raise HTTPException(502, str(e)) from e
    return {"order": billing.order_view(order), "checkout_url": url}


@router.post("/api/v1/me/plan-orders", tags=["student"])
def my_plan_order(
    body: PlanOrderIn, request: Request, account: Account = Depends(require_login)
) -> dict:
    """Order a monthly plan (D114): refused while a plan runs, past its last days."""
    ip = request.client.host if request.client else "127.0.0.1"
    return _place_or_raise(
        lambda: _billing().place_plan_order(
            body.tier, account.account_id, _site(request), ip, body.gateway
        )
    )


@router.post("/api/v1/me/plan-upgrades", tags=["student"])
def my_plan_upgrade(
    body: UpgradeOrderIn, request: Request, account: Account = Depends(require_login)
) -> dict:
    """Raise the running plan to the dearer one, paying the difference (D114)."""
    ip = request.client.host if request.client else "127.0.0.1"
    return _place_or_raise(
        lambda: _billing().place_upgrade_order(account.account_id, _site(request), ip, body.gateway)
    )


# ================================================================= the administrator's side (D099)

ADMIN_DAYS = 14
ADMIN_PAGE_SIZE = 20
ADMIN_PAGE_MAX = 100


# D131: the two counts the administrator reads: what was bought, and who is paying now.
SHOWN_COUNTS = (OrderStatus.PAID.value, OrderStatus.PENDING.value)


@router.get("/api/v1/admin/credit-orders", tags=["admin"])
def admin_credit_orders(
    q: str = Query("", max_length=80),
    days: int = Query(0, ge=0, le=3660),
    page: int = Query(1, ge=1),
    page_size: int = Query(ADMIN_PAGE_SIZE, ge=1, le=ADMIN_PAGE_MAX),
    account: Account = ADMIN_ONLY,
) -> dict:
    """The paid orders, newest first, a page at a time; the counts and each day's money.

    D131: the list is of what was bought. An order nobody paid is not kept, so
    it is not listed; `counts.pending` says how many buyers are paying right now.
    `q` (the order's code, the gateway's reference, or the buyer's name or email)
    and `days` (placed in the last N days, today included; 0 = ever) narrow the
    list; `total` is how many orders match. The counts and the daily money are
    of every order, whatever the filter.
    """
    billing = _billing()
    if not billing.enabled:
        return {"on_sale": False}
    billing.sweep()
    today = billing.today()
    first = today - timedelta(days=ADMIN_DAYS - 1)
    # A day starts at midnight in Vietnam; a day earlier in UTC covers it.
    since = (first - timedelta(days=1)).isoformat()
    by_day = {(first + timedelta(days=i)).isoformat(): [0, 0] for i in range(ADMIN_DAYS)}
    for order in billing.store.paid_since(since):
        day = datetime.fromisoformat(order["created_at"]).astimezone(LOCAL_TZ).date().isoformat()
        if day in by_day:
            by_day[day][0] += 1
            by_day[day][1] += int(order["amount_vnd"])
    text = q.strip()
    finder = svc().find_accounts
    rows, total = billing.store.page(
        limit=page_size,
        skip=(page - 1) * page_size,
        status=OrderStatus.PAID.value,
        since=_day_start(today - timedelta(days=days - 1)) if days else None,
        text=text,
        buyer_ids=finder(text) if finder and text else None,
    )
    lookup = svc().display_names
    ids = sorted({o["buyer_id"] for o in rows})
    names = lookup(ids) if lookup and ids else {}
    return {
        "on_sale": billing.sells_credits,
        "live": any(g.live for g in billing.gateways.values()),
        "counts": {k: n for k, n in billing.store.count_by_status().items() if k in SHOWN_COUNTS},
        "days": [{"date": d, "paid": n, "revenue_vnd": v} for d, (n, v) in by_day.items()],
        "orders": [
            billing.order_view(o) | {"buyer": names.get(o["buyer_id"], o["buyer_id"])} for o in rows
        ],
        "total": total,
        "page": page,
        "page_size": page_size,
    }


def _day_start(day: date) -> str:
    """Midnight in Vietnam at the start of `day`, as orders are stamped (UTC, to the second)."""
    return datetime.combine(day, time.min, LOCAL_TZ).astimezone(UTC).isoformat(timespec="seconds")


@router.get("/api/v1/admin/credit-orders/{order_id}/events", tags=["admin"])
def admin_credit_order_events(order_id: str, account: Account = ADMIN_ONLY) -> dict:
    """What the gateway said about one order, in order: for a dispute or a refund."""
    billing = _billing()
    order = billing.store.order(order_id) if billing.enabled else None
    if order is None:
        raise HTTPException(404, "không có đơn này")
    return {"order": billing.order_view(order), "events": billing.store.events(order_id)}


# ================================================================= the gateway's side


def _gateway_or_404(name: str):
    billing = _billing()
    gateway = billing.gateway(name) if billing.enabled else None
    if gateway is None:
        raise HTTPException(404, "không có cổng thanh toán này")
    return gateway


# A gateway's notification is a few kilobytes; anything far larger is not one.
NOTIFY_MAX_BYTES = 256 * 1024


def _answer(ack: Ack) -> Response:
    if ack.body is None:
        return Response(status_code=ack.status)
    return JSONResponse(ack.body, status_code=ack.status)


def _notified(gw, message: Incoming) -> Response:
    billing = _billing()
    try:
        result = gw.verify_notification(message, billing.now())
    except Exception:  # noqa: BLE001 - input from outside; whatever breaks, it is not signed
        logger.warning("billing: unreadable notification from %s", gw.name, exc_info=True)
        result = None
    if result is None:
        logger.warning("billing: notification with a bad signature from %s", gw.name)
        return _answer(gw.acknowledge("signature"))
    try:
        what = billing.settle(result, "notify", gw.name)
    except Exception:  # noqa: BLE001 - the gateway sends it again on an error answer
        logger.exception("billing: could not settle %s", result.order_id)
        return _answer(gw.acknowledge("error"))
    return _answer(gw.acknowledge(what))


# Two decorators, not api_route(methods=[...]): one function under two methods would
# share one OpenAPI operation id (DF-O2).
_NOTIFY = "/api/v1/billing/notify/{gateway}"


@router.get(_NOTIFY, tags=["billing"], operation_id="billing_notify_get")
@router.post(_NOTIFY, tags=["billing"], operation_id="billing_notify_post")
async def billing_notify(gateway: str, request: Request) -> Response:
    """The gateway's server reports a result. The signature is the only credential.

    POST for payOS's webhook, GET for the sandbox (D097: one real gateway); each
    adapter reads the part its gateway signs, and answers the way it expects.
    """
    gw = _gateway_or_404(gateway)
    body = b""
    if request.method == "POST":
        # Refused before it is held in memory: by what the sender declares,
        # then by what actually arrives.
        declared = request.headers.get("content-length", "")
        if declared.isdigit() and int(declared) > NOTIFY_MAX_BYTES:
            return Response(status_code=413)
        received = bytearray()
        async for chunk in request.stream():
            received += chunk
            if len(received) > NOTIFY_MAX_BYTES:
                return Response(status_code=413)
        body = bytes(received)
    message = Incoming(
        query=dict(request.query_params),
        headers={k.lower(): v for k, v in request.headers.items()},
        body=body,
    )
    return await run_in_threadpool(_notified, gw, message)


@router.get("/billing/return/{gateway}", response_class=HTMLResponse, tags=["web"])
def billing_return(
    gateway: str, request: Request, account: Account | None = Depends(optional_account)
):
    """Where the gateway sends the browser back. Applies the result the address stands for.

    Works without a session on purpose: a session that expired while the
    person was paying must not lose the payment. The page shows only what the
    gateway vouched for, and the plan it bought. `left=1` is this system's own
    mark on the address of a payer who left the gateway's page without paying
    (payOS's cancel address): nothing is settled, the payment simply expires.
    """
    gw = _gateway_or_404(gateway)
    billing = _billing()
    query = dict(request.query_params)
    context: dict = {
        "account": account,
        "nav_here": "credits",
        "test": not gw.live,
        "gateway": gw.title,
        "order": None,
        "message": "",
        "support_email": get_settings().support_email,
    }
    if query.get("left") == "1":
        context["state"] = "left"
        return templates.TemplateResponse(request, "billing_result.html", context)
    reference = gw.return_reference(query)
    if reference is not None:
        known = billing.store.order_by_checkout(reference)
        if known is None:
            # Not a checkout of ours: the gateway is not asked about it, so a
            # stranger cannot spend this system's allowance of calls to payOS.
            context["state"] = "invalid"
            return templates.TemplateResponse(request, "billing_result.html", context)
        if state_of(known["status"]).final:
            # Settled already: the page says so from the database, and nobody
            # replaying this address makes the system call the gateway again.
            context.update(state=known["status"], order=billing.order_view(known))
            return templates.TemplateResponse(request, "billing_result.html", context)
    try:
        result = gw.verify_return(query)
    except GatewayError:
        logger.warning("billing: could not confirm a return with %s", gw.name)
        context["state"] = "unconfirmed"
        return templates.TemplateResponse(request, "billing_result.html", context)
    except Exception:  # noqa: BLE001 - an address from outside; whatever breaks, it is not signed
        logger.warning("billing: unreadable return to %s", gw.name, exc_info=True)
        result = None
    if result is None:
        context["state"] = "invalid"
        return templates.TemplateResponse(request, "billing_result.html", context)
    what = billing.settle(result, "return", gw.name)
    order = billing.store.order(result.order_id) if what not in ("not_found", "amount") else None
    if order is None and what != "amount" and result.outcome in CLOSED_UNPAID:
        # D131: an order the gateway closed without money is not kept. The page
        # says what the gateway vouched for: this order, this amount, not paid.
        context.update(
            state=result.outcome.value,
            order={"order_id": result.order_id, "amount_vnd": result.amount_vnd},
            message=result.message,
        )
    elif order is None:
        context["state"] = "amount" if what == "amount" else "not_found"
    else:
        context.update(
            state=order["status"],
            order=billing.order_view(order),
            message=result.message,
        )
    return templates.TemplateResponse(request, "billing_result.html", context)


# ================================================================= sandbox gateway


def _sandbox_order(order_id: str, token: str) -> tuple[SandboxGateway, dict]:
    billing = _billing()
    gw = billing.gateway("sandbox")
    order = billing.store.order(order_id) if billing.enabled else None
    if not isinstance(gw, SandboxGateway) or order is None:
        raise HTTPException(404, "không có đơn này")
    if not hmac.compare_digest(gw.token(order_id, order["amount_vnd"]), token):
        raise HTTPException(404, "không có đơn này")
    return gw, order


@router.get("/billing/sandbox/{order_id}", response_class=HTMLResponse, tags=["web"])
def sandbox_page(
    order_id: str,
    request: Request,
    t: str = "",
    account: Account | None = Depends(optional_account),
):
    """The sandbox gateway's payment page: the order, and the outcome to simulate.

    The token is the gate, not the session: a signed-in buyer sees the usual
    header, a visitor with the link sees the guest header.
    """
    _gw, order = _sandbox_order(order_id, t)
    billing = _billing()
    return templates.TemplateResponse(
        request,
        "billing_sandbox.html",
        {
            "account": account,
            "nav_here": "credits",
            "order": billing.order_view(order),
            "token": t,
            "payable": state_of(order["status"]).settleable,
        },
    )


@router.post("/billing/sandbox/{order_id}/pay", tags=["web"])
def sandbox_pay(order_id: str, t: str = Form(""), outcome: str = Form("")):
    """Simulate the payer's choice, the way a gateway reports it.

    First the notification, as a real gateway's server sends it, then the
    browser goes back to the return page with the same signed result: both
    paths are exercised, and the second changes nothing.
    """
    gw, order = _sandbox_order(order_id, t)
    if outcome not in ("paid", "failed", "cancelled"):
        raise HTTPException(422, "kết quả thử không hợp lệ")
    billing = _billing()
    params = gw.result(order_id, order["amount_vnd"], outcome, billing.now())
    result = gw.verify(params)
    if result is not None:
        billing.settle(result, "notify", gw.name)
    return RedirectResponse("/billing/return/sandbox?" + urlencode(params), status_code=303)


# ================================================================= receipt


@router.get("/billing/orders/{order_id}/receipt", response_class=HTMLResponse, tags=["web"])
def billing_receipt(
    order_id: str, request: Request, account: Account | None = Depends(optional_account)
):
    """A printable receipt for a paid order. Not a VAT invoice, and it says so."""
    if account is None:
        return RedirectResponse(f"/login?next={quote(request.url.path)}", status_code=303)
    billing = _billing()
    order = billing.store.order(order_id)
    if order is None or order["status"] != OrderStatus.PAID.value:
        raise HTTPException(404, "không có biên nhận cho đơn này")
    # A run pack's receipt is its buyer's, and the administrator's (D053).
    buyer = order["buyer_id"] == account.account_id
    if account.role is not Role.ADMIN and not buyer:
        raise HTTPException(403, "biên nhận này của người mua khác")
    return templates.TemplateResponse(
        request,
        "billing_receipt.html",
        {
            "account": account,
            "nav_here": "credits",
            "order": billing.order_view(order),
            "tier": order.get("tier"),
            "test": not billing.order_view(order)["live"],
            "support_email": get_settings().support_email,
        },
    )
