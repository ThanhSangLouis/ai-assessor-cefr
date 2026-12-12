"""SCRUM-191, unit layer: every test states the one layer it belongs to.

`tests/conftest.py` stops the run when a collected test carries no layer marker
or more than one; these tests hold that rule and the three layers' own files.
"""

from __future__ import annotations

from pathlib import Path

import pytest
from conftest import LAYERS, layers_of, pytest_collection_modifyitems

pytestmark = pytest.mark.unit

TESTS = Path(__file__).parent


class Item:
    def __init__(self, nodeid: str, *marks: str) -> None:
        self.nodeid, self.marks = nodeid, marks

    def get_closest_marker(self, name: str):
        return name if name in self.marks else None


def test_a_test_with_one_layer_is_collected() -> None:
    items = [Item("a::t", "unit"), Item("b::t", "integration"), Item("c::t", "e2e", "slow")]
    pytest_collection_modifyitems(items)
    assert [layers_of(i) for i in items] == [["unit"], ["integration"], ["e2e"]]


@pytest.mark.parametrize("marks", [(), ("slow",), ("unit", "integration")])
def test_a_test_with_no_layer_or_two_stops_the_run(marks) -> None:
    with pytest.raises(pytest.UsageError) as e:
        pytest_collection_modifyitems([Item("tests/test_x.py::test_y", *marks)])
    assert "tests/test_x.py::test_y" in str(e.value)


def test_the_three_layers_are_declared_as_markers() -> None:
    import tomllib

    project = tomllib.loads((TESTS.parent / "pyproject.toml").read_text(encoding="utf-8"))
    declared = {m.split(":")[0] for m in project["tool"]["pytest"]["ini_options"]["markers"]}
    assert set(LAYERS) <= declared


def test_each_layer_has_test_files_of_its_own() -> None:
    """Three layers, each with files: unit and integration here, the browser layer in e2e/."""
    sources = {p: p.read_text(encoding="utf-8") for p in TESTS.glob("test_*.py")}
    assert any("pytest.mark.unit" in s for s in sources.values())
    assert any("pytest.mark.integration" in s for s in sources.values())
    browser = list((TESTS / "e2e").glob("test_*_e2e.py"))
    assert browser and all("pytest.mark.e2e" in p.read_text(encoding="utf-8") for p in browser)
