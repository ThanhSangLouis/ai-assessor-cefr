"""The NFR-01 benchmark reads percentiles the way the SRS states them (nearest rank)."""

import importlib.util
from pathlib import Path

import pytest

pytestmark = pytest.mark.unit

_spec = importlib.util.spec_from_file_location(
    "bench_pipeline", Path(__file__).parents[1] / "benchmarks" / "bench_pipeline.py"
)
bench = importlib.util.module_from_spec(_spec)
_spec.loader.exec_module(bench)


def test_nearest_rank_percentiles():
    times = [float(i) for i in range(1, 31)]  # 30 runs, as NFR-01 asks
    assert bench.percentile(times, 50) == 15.0
    assert bench.percentile(times, 90) == 27.0
    assert bench.percentile(times, 99) == 30.0


def test_single_run_is_every_percentile():
    assert bench.percentile([4.2], 90) == 4.2


def test_refuses_the_fake_recogniser(monkeypatch, tmp_path):
    monkeypatch.setenv("AICEFR_ASR", "fake")
    (tmp_path / "a.wav").write_bytes(b"")
    with pytest.raises(SystemExit, match="AICEFR_ASR=whisper"):
        bench.main(["--audio-dir", str(tmp_path), "--out", str(tmp_path / "r.json")])
