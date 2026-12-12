"""The voice activity detector under concurrent jobs (SCRUM-189).

The speech service scores several responses at once and gives them all the
same `SileroVad`. Silero is a recurrent network: every call resets its state
and then feeds it chunk by chunk, so two threads inside one model overwrite
each other. Reproduced before the fix: a RuntimeError in one of the threads, or
the whole process gone.
"""

from __future__ import annotations

import sys
import threading
import time
import types

import numpy as np
import pytest

from aicefr.asr.vad import SileroVad

pytestmark = pytest.mark.unit

SR = 16_000


def _run_together(vad, recordings: list[np.ndarray], rounds: int = 1) -> tuple[list, list]:
    """Every recording through `vad` on its own thread, started at the same instant."""
    results: list = [None] * len(recordings)
    errors: list = []
    gate = threading.Barrier(len(recordings))

    def work(i: int) -> None:
        try:
            gate.wait(timeout=10)
            for _ in range(rounds):
                results[i] = vad.segments(recordings[i], SR)
        except Exception as e:  # noqa: BLE001 - the test reports whatever a thread met
            errors.append(e)

    threads = [threading.Thread(target=work, args=(i,)) for i in range(len(recordings))]
    for t in threads:
        t.start()
    for t in threads:
        t.join(timeout=120)
    return results, errors


def test_only_one_recording_is_inside_the_model_at_a_time(monkeypatch) -> None:
    """Stand-in model that notices a second caller: no torch, no weights needed."""
    state = {"inside": 0, "overlapped": False}
    guard = threading.Lock()

    def get_speech_timestamps(audio, model, **kwargs):
        with guard:
            state["inside"] += 1
            state["overlapped"] |= state["inside"] > 1
        time.sleep(0.05)
        with guard:
            state["inside"] -= 1
        return [{"start": 0.0, "end": 1.0}]

    fake = types.ModuleType("silero_vad")
    fake.load_silero_vad = lambda: object()
    fake.get_speech_timestamps = get_speech_timestamps
    torch = types.ModuleType("torch")
    torch.from_numpy = lambda array: array
    monkeypatch.setitem(sys.modules, "silero_vad", fake)
    monkeypatch.setitem(sys.modules, "torch", torch)

    results, errors = _run_together(SileroVad(), [np.zeros(SR, dtype=np.float32)] * 4)

    assert errors == []
    assert results == [[(0.0, 1.0)]] * 4
    assert not state["overlapped"], "hai luồng cùng ở trong một mô hình Silero"


def test_two_jobs_get_what_each_would_get_alone() -> None:
    """The real model: together must equal one after the other, and nobody crashes."""
    pytest.importorskip("silero_vad")
    pytest.importorskip("torch")
    rng = np.random.default_rng(189)

    def bursts(seconds: int) -> np.ndarray:
        # Noise in two-second bursts: enough for the model to keep changing state.
        pcm = (0.2 * rng.standard_normal(SR * seconds)).astype(np.float32)
        for start in range(2, seconds, 4):
            pcm[start * SR : (start + 2) * SR] = 0.0
        return pcm

    recordings = [bursts(20), bursts(24)]
    vad = SileroVad()
    alone = [vad.segments(pcm, SR) for pcm in recordings]

    together, errors = _run_together(vad, recordings, rounds=3)

    assert errors == []
    assert together == alone
