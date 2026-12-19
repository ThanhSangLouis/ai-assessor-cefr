"""The D028..D101 test plans and their test code must name the same test cases.

Same rule as for D023 and D025: each plan maps every case to an acceptance
criterion or a requirement, and this check keeps that map honest in both
directions. It also checks the other promise of the SRS: every acceptance
criterion of FR-51..FR-85 names a test, and that test exists.
"""

from __future__ import annotations

import pathlib
import re
from dataclasses import dataclass

import pytest

pytestmark = pytest.mark.unit

ROOT = pathlib.Path(__file__).resolve().parents[1]
SRS = ROOT / "docs" / "srs" / "SRS.md"


@dataclass(frozen=True)
class Plan:
    name: str
    path: pathlib.Path
    layers: dict[str, pathlib.Path]
    requirements: str  # regex alternation for the FR numbers, e.g. "5[1-5]"
    criteria: int

    @property
    def row(self) -> re.Pattern:
        prefixes = "|".join(re.escape(p) for p in self.layers)
        return re.compile(
            rf"^\| ({prefixes})\d{{2}} \| `(test_\w+)` \| "
            rf"(AC-(?:{self.requirements})\.\d+|FR-(?:{self.requirements})) \|",
            re.M,
        )

    @property
    def criterion(self) -> re.Pattern:
        # \d+, not \d: a requirement can have ten criteria or more (AC-62.10).
        return re.compile(rf"\*\*(AC-(?:{self.requirements})\.\d+)\*\* — .*?\(`(test_\w+)`\)")


PLANS = [
    Plan(
        "D028",
        ROOT / "docs" / "test" / "plans" / "TEST_PLAN_D028.md",
        {
            "TC-PC-I": ROOT / "tests" / "test_accounts.py",
            "TC-PC-E": ROOT / "tests" / "e2e" / "test_accounts_e2e.py",
            "TC-PC-A": ROOT / "tests" / "test_admin_access.py",
        },
        "5[1-5]",
        19,
    ),
    Plan(
        "D029",
        ROOT / "docs" / "test" / "plans" / "TEST_PLAN_D029.md",
        {
            "TC-PF-U": ROOT / "tests" / "test_google_unit.py",
            "TC-PF-I": ROOT / "tests" / "test_profile.py",
            "TC-PF-E": ROOT / "tests" / "e2e" / "test_profile_e2e.py",
        },
        "5[6-9]|60",
        21,
    ),
    Plan(
        "D032",
        ROOT / "docs" / "test" / "plans" / "TEST_PLAN_D032.md",
        {
            "TC-TT-U": ROOT / "tests" / "test_achievements_unit.py",
            "TC-TT-I": ROOT / "tests" / "test_achievements.py",
            "TC-TT-E": ROOT / "tests" / "e2e" / "test_achievements_e2e.py",
        },
        "6[5-6]",
        14,
    ),
    Plan(
        "D075",
        ROOT / "docs" / "test" / "plans" / "TEST_PLAN_D075.md",
        {
            "TC-TL-I": ROOT / "tests" / "test_billing.py",
            "TC-TL-A": ROOT / "tests" / "test_d075_lesson_draft.py",
            "TC-TL-E": ROOT / "tests" / "e2e" / "test_billing_e2e.py",
        },
        "91",
        6,  # D034's plans, licences and keys (FR-67..FR-70) were removed with D075
    ),
    Plan(
        "D035",
        ROOT / "docs" / "test" / "plans" / "TEST_PLAN_D035.md",
        {
            "TC-CT-U": ROOT / "tests" / "test_gateways_unit.py",
            "TC-CT-I": ROOT / "tests" / "test_gateways.py",
        },
        "7[1-3]",
        # MoMo's AC-73.x went with D075; Stripe's AC-72.x and the gateway
        # choice (AC-71.1, 71.3, 71.6, 71.7) with D097.
        3,
    ),
    Plan(
        # AC-74.7 (the Google card of the config area) went with SCRUM-172.
        "D036",
        ROOT / "docs" / "test" / "plans" / "TEST_PLAN_D036.md",
        {
            "TC-GG-U": ROOT / "tests" / "test_google_flow_unit.py",
            "TC-GG-I": ROOT / "tests" / "test_google_flow.py",
            "TC-GG-E": ROOT / "tests" / "e2e" / "test_google_setup_e2e.py",
        },
        "74",
        7,
    ),
    Plan(
        "D039-D042",
        ROOT / "docs" / "test" / "plans" / "TEST_PLAN_D039_D042.md",
        {
            "TC-LE-U": ROOT / "tests" / "test_learning_evidence_unit.py",
            "TC-LE-I": ROOT / "tests" / "test_learning_evidence.py",
            "TC-LE-E": ROOT / "tests" / "e2e" / "test_learning_evidence_e2e.py",
        },
        "7[569]",
        10,  # D078 removed the study (FR-77, FR-78), teacher time (AC-79.2..79.5), FR-80
    ),
    Plan(
        "D045-D047",
        ROOT / "docs" / "test" / "plans" / "TEST_PLAN_D045_D047.md",
        {
            "TC-LP-U": ROOT / "tests" / "test_path_composer_unit.py",
            "TC-LP-I": ROOT / "tests" / "test_learning_plans.py",
            "TC-LP-E": ROOT / "tests" / "e2e" / "test_learning_plans_e2e.py",
            "TC-DB-I": ROOT / "tests" / "test_schema.py",
            "TC-DP-U": ROOT / "tests" / "test_deploy_config.py",
        },
        "8[1-4]",
        26,
    ),
    Plan(
        "D049",
        ROOT / "docs" / "test" / "plans" / "TEST_PLAN_D049.md",
        {
            "TC-ME-U": ROOT / "tests" / "test_metering_unit.py",
            "TC-ME-I": ROOT / "tests" / "test_metering.py",
        },
        "85",
        10,
    ),
    Plan(
        "D086",
        ROOT / "docs" / "test" / "plans" / "TEST_PLAN_D086.md",
        {
            "TC-LV-U": ROOT / "tests" / "test_d086_live_unit.py",
            "TC-LV-I": ROOT / "tests" / "test_d086_live_events.py",
        },
        "95",
        5,
    ),
    Plan(
        "D088",
        ROOT / "docs" / "test" / "plans" / "TEST_PLAN_D088.md",
        {
            "TC-PW-U": ROOT / "tests" / "test_d088_push_unit.py",
            "TC-PW-I": ROOT / "tests" / "test_d088_push.py",
            "TC-PW-E": ROOT / "tests" / "e2e" / "test_pwa_e2e.py",
        },
        "96",
        7,
    ),
    Plan(
        "D089",
        ROOT / "docs" / "test" / "plans" / "TEST_PLAN_D089.md",
        {
            "TC-DR-U": ROOT / "tests" / "test_d089_drill_unit.py",
            "TC-DR-I": ROOT / "tests" / "test_d089_drill.py",
        },
        "97",
        6,
    ),
    Plan(
        "D090",
        ROOT / "docs" / "test" / "plans" / "TEST_PLAN_D090.md",
        {
            "TC-PS-U": ROOT / "tests" / "test_d090_passage_unit.py",
            "TC-PS-I": ROOT / "tests" / "test_d090_passage.py",
        },
        "98",
        7,
    ),
    Plan(
        "D094",
        ROOT / "docs" / "test" / "plans" / "TEST_PLAN_D094.md",
        {
            "TC-LM-U": ROOT / "tests" / "test_d094_lesson_metering_unit.py",
            "TC-LM-I": ROOT / "tests" / "test_d094_lesson_metering.py",
        },
        "99",
        8,
    ),
    Plan(
        "D095",
        ROOT / "docs" / "test" / "plans" / "TEST_PLAN_D095.md",
        {
            "TC-PO-U": ROOT / "tests" / "test_d095_payos_unit.py",
            "TC-PO-I": ROOT / "tests" / "test_d095_payos.py",
        },
        "100",
        6,
    ),
    Plan(
        "D096",
        ROOT / "docs" / "test" / "plans" / "TEST_PLAN_D096.md",
        {"TC-PE-I": ROOT / "tests" / "test_d096_payment_email.py"},
        "101",
        6,
    ),
    Plan(
        "D099",
        ROOT / "docs" / "test" / "plans" / "TEST_PLAN_D099.md",
        {
            "TC-PG-U": ROOT / "tests" / "test_d099_payment_safety_unit.py",
            "TC-PG-I": ROOT / "tests" / "test_d099_payment_safety.py",
            "TC-PG-E": ROOT / "tests" / "e2e" / "test_d099_payos_e2e.py",
        },
        "102",
        7,
    ),
    Plan(
        "D101",
        ROOT / "docs" / "test" / "plans" / "TEST_PLAN_D101.md",
        {"TC-FD-I": ROOT / "tests" / "test_d101_free_runs_and_delete.py"},
        "10[34]",
        15,
    ),
    Plan(
        "D113",
        ROOT / "docs" / "test" / "plans" / "TEST_PLAN_D113.md",
        {"TC-LD-U": ROOT / "tests" / "test_d113_lesson_ladder.py"},
        "105",
        8,
    ),
]
LAYERS = [(plan, prefix) for plan in PLANS for prefix in plan.layers]


def _planned(plan: Plan, prefix: str) -> set[str]:
    rows = plan.row.findall(plan.path.read_text(encoding="utf-8"))
    return {name for p, name, _trace in rows if p == prefix}


def _defined(path: pathlib.Path) -> set[str]:
    return set(re.findall(r"^def (test_\w+)\(", path.read_text(encoding="utf-8"), re.M))


@pytest.mark.parametrize("plan, prefix", LAYERS, ids=lambda x: getattr(x, "name", x))
def test_every_test_in_the_layer_is_in_the_plan_and_back(plan: Plan, prefix: str) -> None:
    code = _defined(plan.layers[prefix])
    planned = _planned(plan, prefix)
    assert code - planned == set(), f"{plan.name} {prefix}: test chưa có trong kế hoạch"
    assert planned - code == set(), f"{plan.name} {prefix}: kế hoạch nhắc test không còn trong mã"


@pytest.mark.parametrize("plan", PLANS, ids=lambda p: p.name)
def test_every_acceptance_criterion_is_covered(plan: Plan) -> None:
    criteria = {ac for ac, _name in plan.criterion.findall(SRS.read_text(encoding="utf-8"))}
    traced = {t for _p, _n, t in plan.row.findall(plan.path.read_text(encoding="utf-8"))}
    assert len(criteria) == plan.criteria, f"SRS phải có {plan.criteria} tiêu chí cho {plan.name}"
    assert criteria <= traced, sorted(criteria - traced)


@pytest.mark.parametrize("plan", PLANS, ids=lambda p: p.name)
def test_the_test_each_criterion_names_exists(plan: Plan) -> None:
    code = set().union(*(_defined(path) for path in plan.layers.values()))
    srs = SRS.read_text(encoding="utf-8")
    named = {name: ac for ac, name in plan.criterion.findall(srs)}
    missing = sorted(f"{ac}: {name}" for name, ac in named.items() if name not in code)
    assert not missing, missing


def test_the_traceability_matrix_names_only_real_files_and_tests() -> None:
    """Section 10 promises real paths; a file moved or a test renamed must show here."""
    text = SRS.read_text(encoding="utf-8")
    matrix = text[text.index("# 10. MA TRẬN TRUY VẾT YÊU CẦU") : text.index("# 11.")]
    test_def = re.compile(r"^\s*(?:async )?def (test_\w+)", re.M)
    defined = {
        m.group(1)
        for path in (ROOT / "tests").rglob("test_*.py")
        for m in test_def.finditer(path.read_text(encoding="utf-8"))
    }
    missing_tests = sorted(set(re.findall(r"`(test_\w+)`", matrix)) - defined)
    missing_files = sorted(
        p
        for p in set(re.findall(r"`((?:src|tests|frontend|tools)/[\w./-]+)`", matrix))
        if not (ROOT / p.rstrip("/.")).exists()
    )
    assert not missing_tests, missing_tests
    assert not missing_files, missing_files
