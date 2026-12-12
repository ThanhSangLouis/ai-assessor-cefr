"""Layer 4, non-functional (SCRUM-210): response time under concurrent load, NFR-02.

NFR-02 (docs/srs/SRS.md): the synchronous endpoints answer within 300 ms at the 95th
percentile with 20 users at once. These tests start the real server (uvicorn, MongoDB),
send 20 users' requests in parallel and read the 95th percentile of the measured times.
Every request must also succeed: a fast error is not a pass.

The CI runner is a shared 2-4 core machine running server, database and the 20 clients
together, so a pass here is a floor, not the figure for production.
"""

from __future__ import annotations

import json
import statistics
import time
import urllib.request
from concurrent.futures import ThreadPoolExecutor

import pytest
from test_practice_e2e import live_server  # noqa: F401  (fixture used by name)

pytestmark = pytest.mark.nonfunctional

USERS = 20
REQUESTS_PER_USER = 10
P95_LIMIT_MS = 300  # NFR-02


def p95(samples: list[float]) -> float:
    return statistics.quantiles(samples, n=20, method="inclusive")[18]


def _get(base_url: str, path: str, cookie: str | None) -> int:
    req = urllib.request.Request(base_url + path, headers={"Cookie": cookie} if cookie else {})
    with urllib.request.urlopen(req, timeout=10) as r:
        r.read()
        return r.status


def _load(base_url: str, paths: list[str], cookie: str | None = None) -> list[float]:
    """Each of USERS clients asks every path REQUESTS_PER_USER times; returns times in ms."""

    def one_user(_: int) -> list[float]:
        times = []
        for _ in range(REQUESTS_PER_USER):
            for path in paths:
                start = time.perf_counter()
                status = _get(base_url, path, cookie)
                times.append((time.perf_counter() - start) * 1000)
                assert status == 200, f"{path}: {status}"
        return times

    for path in paths:  # first hits fill caches and templates; not counted
        _get(base_url, path, cookie)
    with ThreadPoolExecutor(max_workers=USERS) as pool:
        return [t for user in pool.map(one_user, range(USERS)) for t in user]


def _report(name: str, samples: list[float]) -> float:
    q = p95(samples)
    print(
        f"\n{name}: {len(samples)} requests, {USERS} users, "
        f"median {statistics.median(samples):.0f} ms, p95 {q:.0f} ms, max {max(samples):.0f} ms"
    )
    return q


def test_the_p95_of_public_pages_stays_under_300_ms_with_20_users(live_server):  # noqa: F811
    samples = _load(live_server.base_url, ["/healthz", "/login"])
    assert _report("public", samples) <= P95_LIMIT_MS


def test_the_p95_of_a_signed_in_student_api_stays_under_300_ms_with_20_users(live_server):  # noqa: F811
    email = live_server.account("student")
    body = json.dumps({"identifier": email, "password": live_server.password}).encode()
    headers = {"Content-Type": "application/json"}
    req = urllib.request.Request(live_server.url("/api/v1/auth/login"), data=body, headers=headers)
    with urllib.request.urlopen(req, timeout=10) as r:
        assert r.status == 200
        cookie = "; ".join(c.split(";", 1)[0] for c in r.headers.get_all("Set-Cookie"))
    samples = _load(live_server.base_url, ["/api/v1/me", "/api/v1/me/classes"], cookie)
    assert _report("student api", samples) <= P95_LIMIT_MS


def test_p95_reads_the_95th_percentile():
    assert p95([float(i) for i in range(1, 101)]) == pytest.approx(95.05)
