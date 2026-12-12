"""SCRUM-165: pages named by what they are about, the old addresses kept as 301s.

A response's pages live under /responses/{id}, the teaching area under /teach, the
learner's extra practice under /practice. Every address used before the change
answers 301 to its new place, with the query string, so links already sent in
emails and push notifications, and bookmarks, still open the right page.
"""

from __future__ import annotations

import importlib

import pytest
from fastapi.testclient import TestClient

pytestmark = pytest.mark.integration

MOVED = [
    ("/report/r1", "/responses/r1"),
    ("/progress/r1", "/responses/r1/progress"),
    ("/drill/r1", "/responses/r1/drill"),
    ("/retell/r1", "/responses/r1/retell"),
    ("/review", "/teach/review"),
    ("/review/stats", "/teach/stats"),
    ("/review/r1", "/teach/review/r1"),
    ("/passage", "/practice/passage"),
    ("/phrases", "/practice/phrases"),
    ("/forgot", "/forgot-password"),
]


@pytest.fixture
def client(tmp_path, monkeypatch) -> TestClient:
    monkeypatch.chdir(tmp_path)
    from aicefr.api import main

    importlib.reload(main)
    return TestClient(main.app, follow_redirects=False)


@pytest.mark.parametrize(("old", "new"), MOVED)
def test_an_old_address_moves_for_good_to_its_new_place(client, old, new) -> None:
    r = client.get(old)
    assert r.status_code == 301, old
    assert r.headers["location"] == new


def test_the_path_insights_screen_is_gone_and_lands_on_class_statistics(client) -> None:
    """SCRUM-182: the screen was removed; its address opens what shares its sidebar entry."""
    r = client.get("/teach/insights?path=path-sample")
    assert r.status_code == 301
    assert r.headers["location"] == "/teach/stats"


def test_the_query_string_comes_along(client) -> None:
    r = client.get("/report/r1?from=email&utm=x")
    assert r.headers["location"] == "/responses/r1?from=email&utm=x"


def test_an_id_cannot_smuggle_a_path_into_the_new_address(client) -> None:
    """The id is encoded again: a "?" or "&" in it stays inside the id."""
    r = client.get("/report/a%3Fnext%3Devil%26x")
    assert r.headers["location"] == "/responses/a%3Fnext%3Devil%26x"


@pytest.mark.parametrize(
    "path",
    [
        "/responses/r1",
        "/responses/r1/progress",
        "/responses/r1/drill",
        "/responses/r1/retell",
        "/teach/review",
        "/teach/review/r1",
        "/teach/stats",
        "/practice/passage",
        "/practice/phrases",
    ],
)
def test_the_new_addresses_are_pages_behind_the_sign_in(client, path) -> None:
    """A visitor is asked to sign in and comes back to the same new address."""
    r = client.get(path)
    assert r.status_code == 303
    assert r.headers["location"].startswith("/login?next=")
    assert r.headers["location"].endswith(path.replace("/", "%2F")) or path in r.headers["location"]


def test_the_forgotten_password_page_is_public(client) -> None:
    assert client.get("/forgot-password").status_code == 200
