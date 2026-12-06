"""SCRUM-172: no cap per learner, overflow to the paid key, email to the administrators.

* a learner who paid for a run is not stopped by a daily count of their own;
* on the free tier, once the free quota is used up, the next requests go on the
  paid key up to the overflow budget the administrator set (0 = off), and the
  tier itself stays free: the next provider day starts free again;
* without the paid key there is no overflow, and a budget cannot be set;
* each administrator whose account is on and has a mailbox is emailed once per
  level and day: 80% and 100% of the free quota, and of the paid budget.

Real Mongo (`AICEFR_TEST_MONGO`), emails in the in-memory outbox.
"""

from __future__ import annotations

from dataclasses import replace

import pytest
from dbutil import email_of
from test_billing import boot
from test_d069_coach import scored
from test_d073_coach_tier import COST, models, switch  # noqa: F401 - fixture
from test_lessons_integration import login_as, submit_assessment

from aicefr.coach import usage
from aicefr.config import Settings
from aicefr.notify import coach
from aicefr.notify.email import outbox
from aicefr.storage.auth_repository import Role

pytestmark = pytest.mark.integration

SITE = "https://speakup.example.vn"


def recordings(m, student, n: int) -> list[str]:
    out = []
    for _ in range(n):
        rid = submit_assessment(student)
        scored(m, rid)
        out.append(rid)
    return out


def upgrade(student, rid: str):
    return student.post(f"/api/v1/responses/{rid}/upgrade")


def test_the_free_tier_overflows_to_the_paid_key_up_to_its_budget(tmp_path, monkeypatch, models):  # noqa: F811
    m = boot(tmp_path, monkeypatch, AICEFR_COACH_GLOBAL_DAILY="1")
    admin = login_as(m, "QT-O1", "admin")
    # A request goes out while the day's spend is under the budget: one paid answer.
    d = switch(admin, tier="free", budget_usd=round(COST / 2, 6)).json()
    assert (d["tier"], d["overflow_on"]) == ("free", True)
    student = login_as(m, "SV-O01")
    a, b, c = recordings(m, student, 3)

    assert upgrade(student, a).status_code == 200
    assert upgrade(student, b).status_code == 200  # free quota spent: the paid key answers
    r = upgrade(student, c)  # the learner hears "try tomorrow", not about budgets
    assert r.status_code == 429 and "ngày mai" in r.json()["detail"]
    assert models["log"] == ["free", "paid"]

    d = admin.get("/api/v1/admin/coach").json()
    assert d["tier"] == "free"  # the tier did not switch
    assert d["overflow_used_usd"] == pytest.approx(COST, abs=1e-6)
    t = d["today"]
    assert (t["free_requests"], t["paid_requests"], t["refused_global"]) == (1, 1, 1)


def test_no_overflow_without_a_budget_or_without_the_paid_key(tmp_path, monkeypatch, models):  # noqa: F811
    m = boot(tmp_path, monkeypatch, AICEFR_COACH_GLOBAL_DAILY="1")
    admin = login_as(m, "QT-O2", "admin")
    student = login_as(m, "SV-O02")
    a, b, c = recordings(m, student, 3)
    assert admin.get("/api/v1/admin/coach").json()["overflow_on"] is False  # budget 0 = off
    assert upgrade(student, a).status_code == 200
    assert upgrade(student, b).status_code == 429

    switch(admin, tier="free", budget_usd=1)
    models["paid"] = False  # the key was removed after the budget was set
    assert upgrade(student, c).status_code == 429
    assert models["log"] == ["free"]
    assert admin.get("/api/v1/admin/coach").json()["overflow_on"] is False
    r = switch(admin, tier="free", budget_usd=2)
    assert r.status_code == 409 and "AICEFR_COACH_PAID_API_KEY" in r.json()["detail"]


def test_a_free_tier_budget_is_kept_when_only_the_tier_changes(tmp_path, monkeypatch, models):  # noqa: F811
    m = boot(tmp_path, monkeypatch)
    admin = login_as(m, "QT-O3", "admin")
    assert switch(admin, tier="free", budget_usd=3).json()["overflow_budget_usd"] == 3.0
    assert switch(admin, tier="paid", budget_usd=3).json()["tier"] == "paid"
    d = switch(admin, tier="free").json()
    assert (d["tier"], d["overflow_budget_usd"], d["overflow_on"]) == ("free", 3.0, True)
    assert switch(admin, tier="free", budget_usd=0).json()["overflow_on"] is False
    assert switch(admin, tier="free", budget_usd=-1).status_code == 422


def test_administrators_are_emailed_once_per_level_and_day(tmp_path, monkeypatch, models):  # noqa: F811
    m = boot(
        tmp_path,
        monkeypatch,
        AICEFR_COACH_GLOBAL_DAILY="5",
        AICEFR_EMAIL_PROVIDER="outbox",
        AICEFR_PUBLIC_URL=SITE,
    )
    admin = login_as(m, "QT-O4", "admin")
    auth = m.app.state.auth_repo
    auth.create_account(email_of("QT-O5"), "x" * 12, Role.ADMIN)
    off_id = auth.create_account(email_of("QT-O6"), "x" * 12, Role.ADMIN)
    auth.set_disabled(off_id, True)
    auth.create_account("qt-demo@demo.speakup.fit", "x" * 12, Role.ADMIN)  # no mailbox
    auth.create_account(email_of("GV-O1"), "x" * 12, Role.TEACHER)
    switch(admin, tier="free", budget_usd=round(COST * 1.2, 6))
    student = login_as(m, "SV-O03")
    rids = recordings(m, student, 8)
    outbox().sent.clear()

    def mail() -> list[tuple[str, str]]:
        # The subject ends with the count, "(4 / 5)": compare what comes before.
        return sorted((e.to, e.subject.split(" (")[0]) for e in outbox().sent)

    for rid in rids[:4]:
        assert upgrade(student, rid).status_code == 200
    assert mail() == []  # 3 of 5 seen before the fourth: under 80%

    assert upgrade(student, rids[4]).status_code == 200  # reads 4 of 5
    soon = "Sắp hết lượt AI miễn phí hôm nay"
    assert mail() == sorted([(email_of("QT-O4"), soon), (email_of("QT-O5"), soon)])
    [first] = [e for e in outbox().sent if e.to == email_of("QT-O4")]
    assert "4 / 5" in first.text and "khoá trả phí" in first.text
    assert f"{SITE}/admin/ai" in first.text and f"{SITE}/admin/ai" in first.html

    outbox().sent.clear()
    assert upgrade(student, rids[5]).status_code == 200  # reads 5 of 5: the paid key answers
    out = "Đã hết lượt AI miễn phí hôm nay"
    assert mail() == sorted([(email_of("QT-O4"), out), (email_of("QT-O5"), out)])

    outbox().sent.clear()
    assert upgrade(student, rids[6]).status_code == 200  # paid spent COST of 1.2 COST: 83%
    soon_paid = "Sắp hết ngân sách AI trả phí hôm nay"
    assert {s for _, s in mail()} == {soon_paid}

    outbox().sent.clear()
    assert upgrade(student, rids[7]).status_code == 429  # 2 COST > budget
    assert {s for _, s in mail()} == {"Đã hết ngân sách AI trả phí hôm nay"}
    assert models["log"] == ["free"] * 5 + ["paid"] * 2

    # A second delivery of an event already handled sends nothing.
    outbox().sent.clear()
    day = usage.provider_day()
    again = {"level": "free-80", "day": day, "used": 4, "cap": 5, "unit": "requests"}
    assert coach.on_quota(again, auth, outbox(), SITE) == 0
    assert outbox().sent == []


def test_a_small_cap_passed_at_once_reaches_both_levels():
    s = replace(Settings(), coach_global_daily=2)
    free = usage.Tier(paid=False, budget_usd=0)
    levels = [n["level"] for n in usage.alerts_due(s, free, {"free_requests": 2}, False)]
    assert levels == ["free-80", "free-100"]  # `_warn_admins` claims both, sends the last
    assert usage.alerts_due(s, free, {"free_requests": 1}, False) == []
    # The overflow budget is watched only when the paid key can spend it.
    s = replace(s, coach_budget_usd=1.0)
    spent = {"free_requests": 2, "paid_cost_usd": 0.9}
    assert [n["level"] for n in usage.alerts_due(s, free, spent, True)][-1] == "paid-80"
    assert all(n["level"].startswith("free") for n in usage.alerts_due(s, free, spent, False))
