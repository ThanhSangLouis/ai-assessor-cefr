"""NFR-01: time the whole pipeline on 120-second recordings and report P50/P90/P99.

SRS NFR-01: decoding, QC, ASR, features, scoring and the report for one 120-second
response must take at most 60 seconds at P90 on the reference machine.

This runs the same objects the speech worker builds for a job (`SpeechWorker.processor`):
the real recogniser (`AICEFR_ASR=whisper`), the default voice activity detector and the
scorer named by `--model`. Recordings are scored one after another, as the worker does
with one slot, after one untimed warm-up run that loads the models.

It needs the model files, so it does not run in CI:

    AICEFR_MODEL_DIR=/path/to/aicefr-models AICEFR_ASR=whisper \\
        python benchmarks/bench_pipeline.py --audio-dir <folder of .wav/.webm> \\
        --model fusion_resp_v4 --out benchmarks/results.json

The recordings used on 13/12/2026 were 30 English monologues made with macOS `say -v Samantha
-r 150`, cut to 120.0 s (16 kHz WAV); any 30 recordings of 120 s will do. The exit code is 1
when P90 is above the limit, so a scheduled job can fail on it.
"""

from __future__ import annotations

import argparse
import json
import platform
import statistics
import sys
import time
from pathlib import Path

LIMIT_P90_SECONDS = 60.0
AUDIO_SUFFIXES = {".wav", ".webm", ".mp3", ".m4a", ".ogg", ".flac"}


def percentile(values: list[float], q: float) -> float:
    """Nearest-rank percentile: the value at rank ceil(q/100 * n), as the SRS reads it."""
    ordered = sorted(values)
    rank = max(1, -(-len(ordered) * q // 100))
    return ordered[int(rank) - 1]


def build(model: str):
    """The decoder and processor the speech worker would build for this model."""
    from aicefr.asr.whisper_adapter import WhisperEngine
    from aicefr.audio.decoder import FirstMatchDecoder
    from aicefr.config import get_settings
    from aicefr.pipeline import ResponseProcessor
    from aicefr.scoring.factory import build_scorer

    settings = get_settings()
    if settings.asr_engine != "whisper":
        sys.exit("AICEFR_ASR=whisper is required: the fake recogniser would time nothing real")
    engine = WhisperEngine(
        model=settings.whisper_model or None, temperature=settings.asr_temperature
    )
    decoder = FirstMatchDecoder(max_pcm_bytes=settings.max_decoded_pcm_bytes)
    return decoder, ResponseProcessor(engine, scorer=build_scorer(model))


def run_one(decoder, processor, path: Path, index: int) -> dict:
    from aicefr.contracts import ProcessingRequest

    request = ProcessingRequest(
        response_id=f"bench-{index:03d}",
        task_id="P3",
        audio_path=path.name,
        prompt_version="v1",
        config_version="v1",
    )
    start = time.perf_counter()
    pcm, sr = decoder.decode(path.read_bytes(), path.name)
    report = processor.process(request, pcm, sr)
    seconds = time.perf_counter() - start
    return {
        "file": path.name,
        "audio_seconds": round(pcm.size / sr, 1),
        "seconds": round(seconds, 3),
        "status": report.status.value,
    }


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    parser.add_argument("--audio-dir", type=Path, required=True)
    parser.add_argument("--model", default="fusion_resp_v4")
    parser.add_argument("--out", type=Path, default=Path("benchmarks/results.json"))
    parser.add_argument("--machine", default="", help="free text: what the reference machine is")
    args = parser.parse_args(argv)

    files = sorted(p for p in args.audio_dir.iterdir() if p.suffix.lower() in AUDIO_SUFFIXES)
    if not files:
        sys.exit(f"no recordings in {args.audio_dir}")
    decoder, processor = build(args.model)
    run_one(decoder, processor, files[0], 0)  # warm-up: loads Whisper, VAD and the text model

    runs = [run_one(decoder, processor, p, i) for i, p in enumerate(files, start=1)]
    times = [r["seconds"] for r in runs]
    result = {
        "nfr": "NFR-01",
        "limit_p90_seconds": LIMIT_P90_SECONDS,
        "model": args.model,
        "n": len(runs),
        "audio_seconds_median": statistics.median(r["audio_seconds"] for r in runs),
        "p50": percentile(times, 50),
        "p90": percentile(times, 90),
        "p99": percentile(times, 99),
        "max": max(times),
        "machine": args.machine or f"{platform.machine()} {platform.system()} {platform.release()}",
        "python": platform.python_version(),
        "measured_at": time.strftime("%Y-%m-%dT%H:%M:%SZ", time.gmtime()),
        "runs": runs,
    }
    result["passed"] = result["p90"] <= LIMIT_P90_SECONDS
    args.out.parent.mkdir(parents=True, exist_ok=True)
    args.out.write_text(json.dumps(result, ensure_ascii=False, indent=1) + "\n", encoding="utf-8")
    print(
        f"NFR-01 n={result['n']} P50={result['p50']:.2f}s P90={result['p90']:.2f}s "
        f"P99={result['p99']:.2f}s limit {LIMIT_P90_SECONDS:.0f}s -> "
        f"{'PASS' if result['passed'] else 'FAIL'}"
    )
    return 0 if result["passed"] else 1


if __name__ == "__main__":
    raise SystemExit(main())
