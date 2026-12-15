"""Layer 2 -- INTEGRATION: payments through the real API and database (D035, D075).

One centre, no service plans (D075): what takes money is a pack of runs, bought
by the person who will use it through a payment gateway. The application is
reloaded per test with payOS as the gateway, its server replaced by the fake
of `test_d095_payos.py` (D135: payOS is the only gateway). Nothing leaves the
machine.

`boot` is shared by the other integration tests that need settings of their own.
"""

from __future__ import annotations

import importlib

import pytest
from test_lessons_integration import KEYWORD_TEXT, login_as

from aicefr import config
from aicefr.asr.vad import EnergyVad

pytestmark = pytest.mark.integration

PACKS = "10:49000,30:129000"


def boot(tmp_path, monkeypatch, **env):
    monkeypatch.chdir(tmp_path)
    monkeypatch.setenv("AICEFR_FAKE_TRANSCRIPT", KEYWORD_TEXT)
    monkeypatch.setattr("aicefr.pipeline.default_vad", EnergyVad)
    for name, value in env.items():
        monkeypatch.setenv(name, value)
    config.get_settings.cache_clear()
    from aicefr.api import main

    importlib.reload(main)
    return main


@pytest.fixture
def m(tmp_path, monkeypatch):
    """Payments and the metered channel on, payOS behind a fake server, two packs."""
    from test_d095_payos import PAYOS, FakePayos

    m = boot(tmp_path, monkeypatch, **PAYOS)
    m.billing.gateways["payos"]._send = FakePayos()
    return m


# ================================================================= one centre, no plans


def test_every_staff_tool_is_open_without_a_plan(m):
    """D075: writing paths, class statistics and blind rating are never locked."""
    teacher = login_as(m, "GV-01", "teacher")
    assert teacher.post("/api/v1/teach/paths", json={"title": "Lộ trình riêng"}).status_code == 200
    assert teacher.get("/api/v1/review/stats").status_code == 200


def test_accounts_are_not_limited_by_seats(m):
    admin = login_as(m, "QT-01", "admin")
    emails = [f"sv{i}@truong.edu.vn" for i in range(60)]
    made = admin.post("/api/v1/admin/accounts", json={"role": "student", "emails": emails})
    assert made.status_code == 200, made.text


def test_the_plan_routes_are_gone(m):
    admin = login_as(m, "QT-01", "admin")
    for method, path in (
        ("GET", "/api/v1/plan"),
        ("GET", "/api/v1/admin/billing"),
        ("POST", "/api/v1/admin/billing/orders"),
        ("POST", "/api/v1/admin/billing/license"),
    ):
        assert admin.request(method, path, json={}).status_code in (404, 405), path


# ================================================================= signed results


def test_only_payos_is_left(m):
    """D135: the in-app sandbox gateway, its page and its GET notification are gone."""
    student = login_as(m, "SV-001")
    assert list(m.billing.gateways) == ["payos"]
    assert student.get("/billing/sandbox/DL000000000000?t=x").status_code == 404
    assert student.get("/billing/return/sandbox?x=1").status_code == 404
    assert student.post("/api/v1/billing/notify/sandbox", json={}).status_code == 404
    assert student.get("/api/v1/billing/notify/payos?x=1").status_code == 405
    assert student.get("/api/v1/billing/notify/vnpay?x=1").status_code == 405  # D075: removed


def test_payments_are_audited(m):
    student = login_as(m, "SV-001")
    order_id = student.post(
        "/api/v1/me/credit-orders", json={"runs": 10, "gateway": "payos"}
    ).json()["order"]["order_id"]
    admin = login_as(m, "QT-01", "admin")
    actions = [(a["action"], a["target_id"]) for a in admin.get("/api/v1/audit").json()]
    assert ("billing.credit_order", order_id) in actions
