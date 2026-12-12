"""The metered channel's pages for people (D049): my runs, and a top-up by an administrator."""

from __future__ import annotations

from dataclasses import dataclass
from typing import Any

from fastapi import APIRouter, Depends, HTTPException, Query
from pydantic import BaseModel, Field

from aicefr.api import period
from aicefr.api.deps import ADMIN_ONLY, require_login
from aicefr.metering.pricing import (
    MAX_SECONDS,
    UNITS_PER_RUN,
    PriceList,
    as_idpoint,
    as_runs,
    hold_for,
)
from aicefr.services.core.metering.price_book import PriceBook
from aicefr.storage.audit_repository import AuditLog
from aicefr.storage.auth_repository import Account
from aicefr.storage.metering_repository import MeteringRepository, cycle

router = APIRouter()


@dataclass
class Services:
    store: MeteringRepository
    audit: AuditLog
    peers: Any
    enabled: bool
    book: PriceBook

    @property
    def prices(self) -> PriceList:
        return self.book.current()


_services: Services | None = None


def configure(services: Services) -> None:
    global _services
    _services = services


def svc() -> Services:
    if _services is None:
        raise RuntimeError("metering is not configured")
    return _services


def _entry(e: dict, prices: PriceList) -> dict:
    """A ledger entry as its owner reads it: no internal ids, runs rather than units."""
    return {
        "action": e["action"],
        "state": e["state"],
        "held_runs": as_runs(e["held"]),
        "charged_runs": as_runs(e["charged"]),
        "charged_idpoint": as_idpoint(prices, e["charged"]),
        "created_at": e["created_at"],
        "settled_at": e["settled_at"],
        # D094: one of the day's free lesson recordings.
        "used_free_lesson": bool(e.get("used_free_lesson")),
        # D107: an AI answer a scored recording's run already paid for.
        "covered_by_run": bool(e.get("covered_by_run")),
    }


def _renews_on(period: str) -> str:
    """D107: the day the free runs of cycle `period` ("YYYY-MM") come back: the next 16th."""
    year, month = (int(x) for x in period.split("-"))
    year, month = (year + 1, 1) if month == 12 else (year, month + 1)
    return f"{year:04d}-{month:02d}-16"


@router.get("/api/v1/me/credits", tags=["student"])
def my_credits(account: Account = Depends(require_login)) -> dict:
    """Runs left this cycle, the price list, and the latest charges (D049)."""
    s = svc()
    if not s.enabled:
        return {"metering": False}
    locked = s.peers.metering.free_runs_locked(account_id=account.account_id)
    balance = s.store.balance(account.account_id, free=not locked)
    return {
        "metering": True,
        # D101: the free runs wait for a verified email.
        "free_locked": locked,
        "free_runs_per_cycle": as_runs(s.store.free_units),
        "price_version": s.prices.version,
        "prices": s.prices.as_dict(),
        "cycle": cycle(),
        "free_runs_renew_on": _renews_on(cycle()),
        "free_runs_left": as_runs(balance["free_left"]),
        "wallet_runs": as_runs(balance["wallet"]),
        "wallet_idpoint": as_idpoint(s.prices, balance["wallet"]),
        # D114: the monthly plan running, and the one bought for the next cycle.
        "plan": s.peers.metering.plan_state(account_id=account.account_id),
        # What a one-minute recording costs, for people to read (D057).
        "one_minute": {"assessment": as_runs(hold_for(s.prices, 60.0))},
        "lesson": s.peers.metering.lesson_quote(account_id=account.account_id),
        "history": [_entry(e, s.prices) for e in s.store.history(account.account_id, limit=20)],
    }


@router.get("/api/v1/me/credits/history", tags=["student"])
def my_credit_history(
    window: dict[str, str] = Depends(period.days),
    offset: int = Depends(period.offset),
    limit: int = Depends(period.limit),
    account: Account = Depends(require_login),
) -> dict:
    """SCRUM-212: the runs spent, a page at a time, over a range of days."""
    s = svc()
    if not s.enabled:
        return {"items": [], "total": 0}
    rows, total = s.store.history_page(account.account_id, window=window, skip=offset, limit=limit)
    return {"items": [_entry(e, s.prices) for e in rows], "total": total}


@router.get("/api/v1/me/credits/quote", tags=["student"])
def quote(
    seconds: float = Query(gt=0, le=MAX_SECONDS),
    account: Account = Depends(require_login),
) -> dict:
    """The most a recording of up to `seconds` costs: what the submission screen shows (D057)."""
    s = svc()
    if not s.enabled:
        return {"metering": False}
    units = hold_for(s.prices, seconds)
    locked = s.peers.metering.free_runs_locked(account_id=account.account_id)
    return {
        "metering": True,
        "runs": as_runs(units),
        "idpoint": as_idpoint(s.prices, units),
        "free_locked": locked,
        "free_runs_left": as_runs(s.store.free_left(account.account_id, free=not locked)),
        "wallet_runs": as_runs(s.store.wallet(account.account_id)),
        # D114: the recordings the monthly plan running still has.
        "plan_runs_left": as_runs(s.store.plan_left(account.account_id)),
    }


@router.get("/api/v1/me/credits/lesson", tags=["student"])
def lesson_quote(account: Account = Depends(require_login)) -> dict:
    """What a lesson recording costs me now (D094): the free ones left today, the cap, the price."""
    quote = svc().peers.metering.lesson_quote(account_id=account.account_id)
    return {"metering": False} if quote is None else {"metering": True, **quote}


class GrantIn(BaseModel):
    email: str = Field(min_length=3, max_length=254)
    runs: int = Field(ge=1, le=10_000)
    # What the top-up answers to: a NetID statement line, a receipt number.
    reference: str = Field(min_length=1, max_length=80)


@router.post("/api/v1/admin/credits/grant", tags=["admin"])
def grant_credits(body: GrantIn, account: Account = ADMIN_ONLY) -> dict:
    """Credit runs to an account once per reference (D049); until NetID's API exists."""
    s = svc()
    if not s.enabled:
        raise HTTPException(409, "bản triển khai này không tính lượt (AICEFR_METERING=off)")
    who = s.peers.identity.by_email(email=body.email)
    if who is None:
        raise HTTPException(404, "không có tài khoản này")
    credited = s.store.grant(
        who["account_id"], body.runs * UNITS_PER_RUN, "admin", body.reference, account.account_id
    )
    if credited:
        s.audit.write(account.account_id, "metering.grant", who["account_id"], f"runs={body.runs}")
    return {"credited": credited, "wallet_runs": as_runs(s.store.wallet(who["account_id"]))}


# ================================================================= prices (D078)


class PackIn(BaseModel):
    runs: int = Field(ge=1, le=10_000)
    price_vnd: int = Field(ge=1, le=100_000_000)


class PlanIn(BaseModel):
    """D114: one monthly plan: its code, the name a learner reads, recordings, price, days."""

    tier: str = Field(min_length=1, max_length=20, pattern=r"^[a-z0-9_-]+$")
    name: str = Field(min_length=1, max_length=30)
    runs: int = Field(ge=1, le=10_000)
    price_vnd: int = Field(ge=1, le=100_000_000)
    days: int = Field(default=30, ge=1, le=366)


class PricesIn(BaseModel):
    first_minute_runs: float = Field(ge=0, le=100)
    extra_minute_runs: float = Field(ge=0, le=100)
    upgrade_runs: float = Field(ge=0, le=100)
    # D094: defaults, so a dashboard of before keeps working. D107: one run.
    passage_runs: float = Field(default=1, ge=0, le=100)
    lesson_minute_runs: float = Field(default=0, ge=0, le=100)
    lesson_free_per_day: int = Field(default=5, ge=0, le=1000)
    lesson_daily_cap: int = Field(default=30, ge=1, le=1000)
    idpoint_per_run: int = Field(ge=0, le=10_000_000)
    free_runs: float = Field(ge=0, le=1000)
    packs: list[PackIn] = Field(min_length=1, max_length=10)
    # D114: None keeps the plans on sale (a dashboard of before sends none).
    plans: list[PlanIn] | None = Field(default=None, max_length=5)


@router.get("/api/v1/admin/prices", tags=["admin"])
def prices(account: Account = ADMIN_ONLY) -> dict:
    """The prices in force, where they come from, and the earlier versions."""
    s = svc()
    return {"metering": s.enabled, **s.book.view()}


@router.put("/api/v1/admin/prices", tags=["admin"])
def set_prices(body: PricesIn, account: Account = ADMIN_ONLY) -> dict:
    """A new version of the prices; charges already made keep theirs."""
    s = svc()
    try:
        values = body.model_dump()
        if values.get("plans") is None:
            values.pop("plans", None)
        saved = s.book.set(values)
    except ValueError as e:
        raise HTTPException(422, str(e)) from e
    s.audit.write(account.account_id, "metering.prices", None, saved["version"])
    return {"metering": s.enabled, **s.book.view()}
