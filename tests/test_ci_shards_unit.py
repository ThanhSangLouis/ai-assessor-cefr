"""Layer 1 -- UNIT: CI's test shards cover every test exactly once (tests/conftest.py).

CI runs the slow layers on several runners at once, each keeping the tests whose
hashed id falls in its shard (AICEFR_TEST_SHARD="k/n"). If a test fell in no shard
it would never run; if it fell in two, the coverage would be counted twice.
"""

from __future__ import annotations

import pytest
from conftest import parse_shard, shard_of

pytestmark = pytest.mark.unit

IDS = [f"tests/test_{m}.py::test_{t}" for m in range(40) for t in range(25)]


@pytest.mark.parametrize("total", [1, 2, 4, 7])
def test_every_test_lands_in_exactly_one_shard(total):
    shards = [shard_of(nodeid, total) for nodeid in IDS]
    assert all(1 <= s <= total for s in shards)
    assert sum(shards.count(s) for s in range(1, total + 1)) == len(IDS)


def test_a_test_always_lands_in_the_same_shard():
    assert [shard_of(n, 4) for n in IDS] == [shard_of(n, 4) for n in IDS]


def test_shards_are_roughly_even():
    counts = [sum(shard_of(n, 4) == s for n in IDS) for s in range(1, 5)]
    assert max(counts) - min(counts) < len(IDS) * 0.1


@pytest.mark.parametrize("value, parsed", [("1/1", (1, 1)), ("2/4", (2, 4)), ("4/4", (4, 4))])
def test_a_shard_reads_as_k_of_n(value, parsed):
    assert parse_shard(value) == parsed


@pytest.mark.parametrize("value", ["0/4", "5/4", "2", "a/b", "1/2/3", ""])
def test_a_wrong_shard_stops_the_run(value):
    with pytest.raises(pytest.UsageError):
        parse_shard(value)
