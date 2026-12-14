"""SCRUM-212: the student's lists, a page at a time, over a range of Vietnamese days.

Runs spent (/api/v1/me/credits/history), run orders (/api/v1/me/credit-orders) and
responses (/api/v1/me/responses/page) take `from`, `to`, `offset`, `limit` and answer
with `items` and `total`. Days are counted from 00:00 +07, stored stamps are UTC.
"""

from __future__ import annotations

from datetime import date

import pytest
from test_billing import boot
from test_credit_packs import pay
from test_d095_payos import PAYOS, FakePayos
from test_lessons_integration import account_id, login_as, submit_assessment

from aicefr.storage.activity import day_window
from aicefr.storage.metering_repository import MeteredAction

pytestmark = pytest.mark.integration


# ================================================================= day boundaries


def test_a_vietnamese_day_starts_at_five_in_the_afternoon_utc_the_day_before():
    window = day_window(date(2026, 12, 12), date(2026, 12, 12))
    assert window == {"$gte": "2026-12-11T17:00:00+00:00", "$lt": "2026-12-12T17:00:00+00:00"}


def test_an_open_end_leaves_that_side_out():
    assert day_window(None, None) == {}
    assert day_window(date(2026, 12, 1), None) == {"$gte": "2026-11-30T17:00:00+00:00"}
    assert day_window(None, date(2026, 12, 1)) == {"$lt": "2026-12-01T17:00:00+00:00"}


DAY = {"from": "2026-12-12", "to": "2026-12-12"}
LISTS = ("/api/v1/me/credits/history", "/api/v1/me/credit-orders", "/api/v1/me/responses/page")
NOTHING = {"items": [], "total": 0}

# ================================================================= the application


@pytest.fixture
def m(tmp_path, monkeypatch):
    m = boot(tmp_path, monkeypatch, **(PAYOS | {"AICEFR_CREDIT_PACKS": "10:49000,30:129000"}))
    m.fake = m.billing.gateways["payos"]._send = FakePayos()
    return m


# Stamps around the day 2026-12-12 in Vietnam: 16:59:59Z is still the 11th there,
# 17:00:00Z is already the 12th, 16:59:59Z next day is the last second of the 12th.
STAMPS = [
    "2026-12-11T16:59:59+00:00",  # 11/12 VN
    "2026-12-11T17:00:00+00:00",  # 12/12 VN, first second
    "2026-12-12T09:00:00+00:00",  # 12/12 VN
    "2026-12-12T16:59:59+00:00",  # 12/12 VN, last second
    "2026-12-12T17:00:00+00:00",  # 13/12 VN
]


def _ledger(m):
    from aicefr.services.core.metering import metering_api

    return metering_api.svc().store


def _spend(m, owner: str) -> None:
    store = _ledger(m)
    store.grant(owner, 100_000, "admin", "seed", None)
    for i, stamp in enumerate(STAMPS):
        key = f"resp-{owner}-{i}"
        store.hold(owner, MeteredAction.ASSESSMENT, key, 1000)
        store.col("run_ledger").update_one({"charge_key": key}, {"$set": {"created_at": stamp}})


def test_runs_spent_are_filtered_by_vietnamese_day_both_ends_counted(m):
    student = login_as(m, "SV-001")
    _spend(m, account_id(m, "SV-001"))
    day = student.get("/api/v1/me/credits/history", params=DAY)
    assert day.status_code == 200, day.text
    body = day.json()
    assert body["total"] == 3
    assert [e["created_at"] for e in body["items"]] == [STAMPS[3], STAMPS[2], STAMPS[1]]
    everything = student.get("/api/v1/me/credits/history").json()
    assert everything["total"] == 5


def test_runs_spent_come_a_page_at_a_time_newest_first(m):
    student = login_as(m, "SV-001")
    _spend(m, account_id(m, "SV-001"))
    first = student.get("/api/v1/me/credits/history", params={"limit": 2}).json()
    second = student.get("/api/v1/me/credits/history", params={"limit": 2, "offset": 2}).json()
    last = student.get("/api/v1/me/credits/history", params={"limit": 2, "offset": 4}).json()
    assert first["total"] == second["total"] == last["total"] == 5
    seen = [e["created_at"] for e in first["items"] + second["items"] + last["items"]]
    assert seen == list(reversed(STAMPS))


def test_another_learners_runs_are_never_listed(m):
    login_as(m, "SV-001")
    other = login_as(m, "SV-002")
    _spend(m, account_id(m, "SV-001"))
    assert other.get("/api/v1/me/credits/history").json() == NOTHING


@pytest.mark.parametrize(
    ("params", "said"),
    [
        ({"from": "2026-12-13", "to": "2026-12-12"}, "Ngày bắt đầu phải trước"),
        ({"from": "2025-01-01", "to": "2026-12-12"}, "tối đa 366 ngày"),
    ],
)
def test_a_range_that_cannot_be_read_is_refused_in_words(m, params, said):
    student = login_as(m, "SV-001")
    for path in (
        "/api/v1/me/credits/history",
        "/api/v1/me/credit-orders",
        "/api/v1/me/responses/page",
    ):
        r = student.get(path, params=params)
        assert r.status_code == 422, (path, r.text)
        assert said in r.json()["detail"]


@pytest.mark.parametrize(
    "params", [{"limit": 0}, {"limit": 51}, {"offset": -1}, {"from": "12/12/2026"}]
)
def test_paging_out_of_bounds_is_refused(m, params):
    student = login_as(m, "SV-001")
    assert student.get("/api/v1/me/credits/history", params=params).status_code == 422


def test_lists_need_a_login(m):
    from fastapi.testclient import TestClient

    anonymous = TestClient(m.app)
    for path in (
        "/api/v1/me/credits/history",
        "/api/v1/me/credit-orders",
        "/api/v1/me/responses/page",
    ):
        assert anonymous.get(path).status_code == 401, path


def test_paid_orders_are_filtered_by_day_and_paged(m):
    buyer = login_as(m, "SV-001")
    ids = [pay(m, buyer, 10)["order_id"] for _ in range(3)]
    orders = m.billing_store.col("order")
    for order_id, stamp in zip(ids, (STAMPS[0], STAMPS[2], STAMPS[4]), strict=True):
        orders.update_one({"order_id": order_id}, {"$set": {"created_at": stamp}})
    day = buyer.get("/api/v1/me/credit-orders", params=DAY).json()
    assert day["total"] == 1 and day["items"][0]["order_id"] == ids[1]
    page = buyer.get("/api/v1/me/credit-orders", params={"limit": 2}).json()
    assert page["total"] == 3
    assert [o["order_id"] for o in page["items"]] == [ids[2], ids[1]]
    assert login_as(m, "SV-002").get("/api/v1/me/credit-orders").json() == NOTHING


def test_responses_are_filtered_by_day_and_paged(m):
    student = login_as(m, "SV-001")
    _ledger(m).grant(account_id(m, "SV-001"), 100_000, "admin", "seed", None)
    ids = [submit_assessment(student) for _ in range(3)]
    responses = m.repo.col("response")
    for response_id, stamp in zip(ids, (STAMPS[0], STAMPS[1], STAMPS[4]), strict=True):
        responses.update_one({"response_id": response_id}, {"$set": {"created_at": stamp}})
    day = student.get("/api/v1/me/responses/page", params=DAY).json()
    assert day["total"] == 1 and day["items"][0]["response_id"] == ids[1]
    since = student.get("/api/v1/me/responses/page", params={"from": "2026-12-12"}).json()
    assert [r["response_id"] for r in since["items"]] == [ids[2], ids[1]]
    page = student.get("/api/v1/me/responses/page", params={"limit": 1, "offset": 2}).json()
    assert page["total"] == 3 and page["items"][0]["response_id"] == ids[0]
    assert login_as(m, "SV-002").get("/api/v1/me/responses/page").json() == {
        "items": [],
        "total": 0,
    }
