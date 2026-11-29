"""The prices in force (D078): the administrator's latest version, else the settings'.

An administrator sets them on the dashboard -- what a recording and an
upgraded answer and (D090) a reading passage cost, (D094) what a recording on
the lesson path costs and how many of them a day are free or allowed, what a
run is in IDPoint, the free runs each month and the run packs on sale -- and
every change is a new version
(`price-admin-N`). A charge keeps the version it was held under, so changing
the prices never rewrites what was already paid. Until the first change the
settings (`AICEFR_PRICE_*`, `AICEFR_CREDIT_PACKS`) stand.

D106: every price and the free runs of the month are whole runs. A new version
with a fraction is refused; one saved before D106 is read as its whole part.
"""

from __future__ import annotations

from aicefr.metering.pricing import (
    DEFAULT_PLANS,
    RUN_PRICES,
    UNITS_PER_RUN,
    PriceList,
    is_whole,
    plan_dicts,
)
from aicefr.storage.metering_repository import MeteringRepository

FIELDS = RUN_PRICES
# D094: counts, not prices.
COUNTS = ("lesson_free_per_day", "lesson_daily_cap")


class PriceBook:
    def __init__(
        self,
        store: MeteringRepository,
        defaults: PriceList,
        packs: tuple[tuple[int, int], ...] = (),
    ) -> None:
        self.store = store
        self.defaults = defaults
        self.default_packs = tuple(packs)

    def current(self) -> PriceList:
        doc = self.store.price_list()
        if not doc:
            return self.defaults
        # A version saved before a price existed (D090's passage, D094's lesson
        # recordings) keeps the default.
        return PriceList(
            **{f: float(doc.get(f, getattr(self.defaults, f))) for f in FIELDS},
            **{f: int(doc.get(f, getattr(self.defaults, f))) for f in COUNTS},
            idpoint_per_run=int(doc["idpoint_per_run"]),
            version=doc["version"],
        )

    def plans(self) -> list[dict]:
        """D114: the monthly plans on sale, cheapest first; the defaults until set."""
        doc = self.store.price_list()
        rows = (doc or {}).get("plans")
        if rows is None:
            return plan_dicts(DEFAULT_PLANS)
        return plan_dicts(
            (p["tier"], p["name"], p["runs"], p["price_vnd"], p["days"]) for p in rows
        )

    def packs(self) -> tuple[tuple[int, int], ...]:
        doc = self.store.price_list()
        if not doc:
            return self.default_packs
        return tuple((int(p["runs"]), int(p["price_vnd"])) for p in doc.get("packs", []))

    def view(self) -> dict:
        doc = self.store.price_list() or {}
        return {
            **self.current().as_dict(),
            "free_runs": self.store.free_units / UNITS_PER_RUN,
            "packs": [{"runs": r, "price_vnd": p} for r, p in self.packs()],
            "plans": self.plans(),
            "from_settings": not doc,
            "changed_at": doc.get("changed_at"),
            "history": [
                {k: h.get(k) for k in ("version", "changed_at")} for h in self.store.price_history()
            ],
        }

    def set(self, values: dict) -> dict:
        """Save a new version; ValueError when a price is impossible."""
        # D106: a learner buys whole runs, so every price is a whole run too.
        if not all(is_whole(float(values[f])) for f in (*FIELDS, "free_runs")):
            raise ValueError("giá và lượt miễn phí phải là số lượt nguyên: 0, 1, 2…")
        PriceList(
            **{f: float(values[f]) for f in FIELDS},
            **{f: int(values[f]) for f in COUNTS},
            idpoint_per_run=int(values["idpoint_per_run"]),
        )
        packs = sorted({int(p["runs"]): int(p["price_vnd"]) for p in values["packs"]}.items())
        if any(r <= 0 or v <= 0 for r, v in packs):
            raise ValueError("gói lượt phải có số lượt và giá lớn hơn 0")
        if float(values["free_runs"]) < 0:
            raise ValueError("lượt miễn phí không được âm")
        # D114: a version saved without plans keeps the ones on sale.
        plans = self._checked_plans(values.get("plans", self.plans()))
        return self.store.set_price_list(
            {
                **{f: float(values[f]) for f in FIELDS},
                **{f: int(values[f]) for f in COUNTS},
                "idpoint_per_run": int(values["idpoint_per_run"]),
                "free_runs": float(values["free_runs"]),
                "packs": [{"runs": r, "price_vnd": v} for r, v in packs],
                "plans": plans,
            }
        )

    @staticmethod
    def _checked_plans(rows) -> list[dict]:
        """D114: each plan a tier named once, recordings, a price and days above 0."""
        plans = plan_dicts(
            (p["tier"], p["name"], p["runs"], p["price_vnd"], p["days"]) for p in rows
        )
        tiers = [p["tier"] for p in plans]
        if len(set(tiers)) != len(tiers):
            raise ValueError("mỗi gói tháng một mã riêng")
        for p in plans:
            if not p["tier"] or not p["name"].strip():
                raise ValueError("gói tháng phải có mã và tên")
            if p["runs"] <= 0 or p["price_vnd"] <= 0 or not 1 <= p["days"] <= 366:
                raise ValueError("gói tháng phải có số bài, giá lớn hơn 0 và 1–366 ngày")
        return plans
