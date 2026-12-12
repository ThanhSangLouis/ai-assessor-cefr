"""Layer 1 -- UNIT: the uptime alert opens one issue per outage and closes it on recovery.

The GitHub CLI is replaced by a recorder that answers `issue list` from a list of open
issues, so no network is used.
"""

from __future__ import annotations

import importlib.util
import json
from datetime import UTC, datetime
from pathlib import Path

import pytest

pytestmark = pytest.mark.unit


def _load_tool(name: str):
    """Load tools/<name>.py by path, as tests/test_uptime_report.py does."""
    path = Path(__file__).resolve().parent.parent / "tools" / f"{name}.py"
    spec = importlib.util.spec_from_file_location(f"tools_{name}", path)
    module = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(module)
    return module


alert = _load_tool("uptime_alert")
NOW = datetime(2026, 12, 12, 9, 0, tzinfo=UTC)
RUN = "https://github.com/o/r/actions/runs/7"


class FakeGh:
    def __init__(self, open_issues: list[dict]):
        self.open_issues = open_issues
        self.calls: list[list[str]] = []

    def __call__(self, args: list[str]) -> str:
        self.calls.append(args)
        if args[:2] == ["issue", "list"]:
            return json.dumps(self.open_issues)
        return ""

    def verbs(self) -> list[str]:
        return [" ".join(c[:2]) for c in self.calls]


@pytest.mark.parametrize(
    "status, open_issue, action",
    [("down", None, "open"), ("down", 3, "none"), ("up", 3, "close"), ("up", None, "none")],
)
def test_one_issue_per_outage(status, open_issue, action):
    assert alert.decide(status, open_issue) == action


def test_an_unknown_status_is_refused():
    with pytest.raises(ValueError):
        alert.decide("maybe", None)


def test_a_first_failure_opens_a_labelled_issue_linking_the_run():
    gh = FakeGh([])
    assert alert.run("down", RUN, gh, NOW) == "open"
    assert gh.verbs() == ["issue list", "label create", "issue create"]
    create = gh.calls[-1]
    assert create[create.index("--label") + 1] == alert.LABEL
    assert RUN in create[create.index("--body") + 1]


def test_a_second_failure_does_not_open_another_issue():
    gh = FakeGh([{"number": 5, "createdAt": "2026-12-12T08:30:00Z"}])
    assert alert.run("down", RUN, gh, NOW) == "none"
    assert gh.verbs() == ["issue list"]


def test_recovery_closes_the_oldest_open_alert_with_the_downtime():
    gh = FakeGh(
        [
            {"number": 9, "createdAt": "2026-12-12T08:00:00Z"},
            {"number": 5, "createdAt": "2026-12-12T07:00:00Z"},
        ]
    )
    assert alert.run("up", RUN, gh, NOW) == "close"
    close = gh.calls[-1]
    assert close[:3] == ["issue", "close", "5"]
    assert "2 giờ 0 phút" in close[close.index("--comment") + 1]


def test_downtime_reads_in_minutes_under_an_hour():
    assert alert.downtime("2026-12-12T08:35:00Z", NOW) == "25 phút"
