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

from dataclasses import replace

from aicefr.metering.pricing import (
    DEFAULT_PLANS,
    RUN_PRICES,
    UNITS_PER_RUN,
    PlanOffer,
    PriceList,
    RunPack,
    cheapest_first,
    is_whole,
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
        # The settings give each pack on sale as (runs, price in VND).
        self.defaults = (
            replace(defaults, packs=tuple(RunPack(int(r), int(v)) for r, v in packs))
            if packs
            else defaults
        )

    def current(self) -> PriceList:
        doc = self.store.price_list()
        free_runs = self.store.free_units / UNITS_PER_RUN
        if not doc:
            return replace(self.defaults, free_runs=free_runs)
        plans = doc.get("plans")
        # A version saved before a price existed (D090's passage, D094's lesson
        # recordings) keeps the default.
        return PriceList(
            **{f: float(doc.get(f, getattr(self.defaults, f))) for f in FIELDS},
            **{f: int(doc.get(f, getattr(self.defaults, f))) for f in COUNTS},
            idpoint_per_run=int(doc["idpoint_per_run"]),
            version=doc["version"],
            free_runs=free_runs,
            packs=tuple(RunPack.of(p) for p in doc.get("packs", [])),
            # D114: a version saved before the plans keeps the defaults.
            plans=cheapest_first(
                DEFAULT_PLANS if plans is None else (PlanOffer.of(p) for p in plans)
            ),
        )

    def plans(self) -> tuple[PlanOffer, ...]:
        """D114: the monthly plans on sale, cheapest first; the defaults until set."""
        return self.current().plans

    def packs(self) -> tuple[RunPack, ...]:
        """D078: the run packs on sale; the settings' until an administrator sets others."""
        return self.current().packs

    def view(self) -> dict:
        doc = self.store.price_list() or {}
        current = self.current()
        return {
            **current.as_dict(),
            "free_runs": current.free_runs,
            "packs": [p.as_dict() for p in current.packs],
            "plans": [p.as_dict() for p in current.plans],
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
        # One pack for each number of runs: the last one given stands.
        by_runs = {p.runs: p for p in map(RunPack.of, values["packs"])}
        packs = [by_runs[r] for r in sorted(by_runs)]
        if any(p.runs <= 0 or p.price_vnd <= 0 for p in packs):
            raise ValueError("gói lượt phải có số lượt và giá lớn hơn 0")
        if float(values["free_runs"]) < 0:
            raise ValueError("lượt miễn phí không được âm")
        # D114: a version saved without plans keeps the ones on sale.
        given = values.get("plans")
        plans = self._checked_plans(
            self.plans() if given is None else [PlanOffer.of(p) for p in given]
        )
        return self.store.set_price_list(
            {
                **{f: float(values[f]) for f in FIELDS},
                **{f: int(values[f]) for f in COUNTS},
                "idpoint_per_run": int(values["idpoint_per_run"]),
                "free_runs": float(values["free_runs"]),
                "packs": [p.as_dict() for p in packs],
                "plans": [p.as_dict() for p in plans],
            }
        )

    @staticmethod
    def _checked_plans(plans) -> tuple[PlanOffer, ...]:
        """D114: each plan a tier named once, recordings, a price and days above 0."""
        plans = cheapest_first(plans)
        tiers = [p.tier for p in plans]
        if len(set(tiers)) != len(tiers):
            raise ValueError("mỗi gói tháng một mã riêng")
        for p in plans:
            if not p.tier or not p.name.strip():
                raise ValueError("gói tháng phải có mã và tên")
            if p.runs <= 0 or p.price_vnd <= 0 or not 1 <= p.days <= 366:
                raise ValueError("gói tháng phải có số bài, giá lớn hơn 0 và 1–366 ngày")
        return plans
