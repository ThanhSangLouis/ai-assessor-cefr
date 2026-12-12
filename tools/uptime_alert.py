"""Raise and clear the alert for the public demo, after each check of .github/workflows/uptime.yml.

The uptime workflow measures; this script is the alert. The alert is a GitHub issue labelled
`uptime`: opening it emails everyone watching the repository and shows on its Issues tab,
with no secret and no paid service. One issue per outage:

- the demo is down and no alert is open  -> open one, linking the failed run;
- the demo is down and an alert is open  -> nothing, the people watching already know;
- the demo is up and an alert is open    -> comment how long it was down, close it;
- the demo is up and no alert is open    -> nothing.

Usage (in the workflow, with GH_TOKEN allowed to write issues):
    python tools/uptime_alert.py --status down --run-url https://github.com/.../runs/1
    python tools/uptime_alert.py --status up --run-url https://github.com/.../runs/2
"""

from __future__ import annotations

import argparse
import json
import subprocess
from collections.abc import Callable
from datetime import UTC, datetime

LABEL = "uptime"
TITLE = "speakup.fit không phản hồi"

Gh = Callable[[list[str]], str]


def decide(status: str, open_issue: int | None) -> str:
    """What to do with the alert: "open", "close" or "none"."""
    if status not in ("up", "down"):
        raise ValueError(f"status must be up or down, not {status!r}")
    if status == "down":
        return "none" if open_issue is not None else "open"
    return "close" if open_issue is not None else "none"


def downtime(opened_at: str, now: datetime) -> str:
    """How long the alert stayed open, in words for the closing comment."""
    start = datetime.fromisoformat(opened_at.replace("Z", "+00:00"))
    minutes = max(0, round((now - start).total_seconds() / 60))
    hours, minutes = divmod(minutes, 60)
    return f"{hours} giờ {minutes} phút" if hours else f"{minutes} phút"


def gh_cli(args: list[str]) -> str:
    return subprocess.run(["gh", *args], check=True, capture_output=True, text=True).stdout


def open_alert(gh: Gh) -> dict | None:
    """The alert issue that is still open, if any (the oldest, should there be two)."""
    out = gh(["issue", "list", "--label", LABEL, "--state", "open", "--json", "number,createdAt"])
    issues = sorted(json.loads(out or "[]"), key=lambda i: i["number"])
    return issues[0] if issues else None


def run(status: str, run_url: str, gh: Gh = gh_cli, now: datetime | None = None) -> str:
    """Bring the alert in line with this check; returns the action taken."""
    issue = open_alert(gh)
    action = decide(status, issue["number"] if issue else None)
    if action == "open":
        gh(["label", "create", LABEL, "--color", "D93F0B", "--force",
            "--description", "Cảnh báo tự động: speakup.fit không phản hồi"])  # fmt: skip
        gh(["issue", "create", "--label", LABEL, "--title", TITLE, "--body",
            f"Lần kiểm tra lúc {(now or datetime.now(UTC)):%Y-%m-%d %H:%M} UTC thấy "
            f"/healthz hoặc trang chủ không trả 200 trong 20 giây.\n\nLần chạy: {run_url}\n\n"
            "Issue này tự đóng khi lần kiểm tra sau thấy trang chạy lại."])  # fmt: skip
    elif action == "close":
        took = downtime(issue["createdAt"], now or datetime.now(UTC))
        gh(["issue", "close", str(issue["number"]), "--comment",
            f"Trang chạy lại, kiểm tra tại {run_url}. Thời gian gián đoạn: {took}."])  # fmt: skip
    return action


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    parser.add_argument("--status", required=True, choices=("up", "down"))
    parser.add_argument("--run-url", required=True)
    args = parser.parse_args()
    print(f"uptime alert: {run(args.status, args.run_url)}")


if __name__ == "__main__":
    main()
