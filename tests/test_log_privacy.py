"""NFR-09: no personal data in the logs of a full pipeline run (SRS TC-102).

The check is the one the SRS states. Every log line written during the run is
scanned, and the run fails on the first line that holds:

- an email address;
- a run of 7 to 10 digits (a student number, a phone number);
- a name from the check list below;
- five or more consecutive words of the transcript.

The lines are written through the production formatter (`JsonFormatter`, which
`setup_logging` installs when `settings.is_production`). The development
formatter is plain text and is not covered: it never runs on the server.
"""

from __future__ import annotations

import io
import json
import logging
import re

import numpy as np
import pytest

from aicefr.asr.base import AsrError
from aicefr.asr.fake import FakeAsrEngine
from aicefr.asr.vad import EnergyVad
from aicefr.contracts import ProcessingRequest
from aicefr.notify.email import Email, Outbox
from aicefr.observability import JsonFormatter
from aicefr.pipeline import ResponseProcessor

EMAIL = "nguyen.van.an@student.hcmute.edu.vn"
STUDENT_NUMBER = "23110999"
PHONE = "0912345678"
NAMES = ["Nguyễn Văn An", "Nguyen Van An", "Trần Thị Bình", "Tran Thi Binh"]

# What a student might really say: their name, number and address are in the
# transcript, so the transcript itself is personal data.
TRANSCRIPT = (
    f"hello my name is Nguyen Van An and my student number is {STUDENT_NUMBER} "
    f"you can write to me at {EMAIL} or call {PHONE} "
    "i think that learning a new language is very useful for my future career "
    "because it helps me communicate with people from other countries and my friend "
    "Tran Thi Binh agrees with me"
)
# A recogniser stuck in a loop: the repetition check fires and writes a warning.
LOOPING = TRANSCRIPT + " and then" * 40

_EMAIL_RE = re.compile(r"[\w.+-]+@[\w-]+\.[\w.]+")
_DIGITS_RE = re.compile(r"(?<!\d)\d{7,10}(?!\d)")


def _ngrams(text: str, n: int = 5) -> set[str]:
    words = re.findall(r"[\w@.]+", text.lower())
    return {" ".join(words[i : i + n]) for i in range(len(words) - n + 1)}


def violations(lines: list[str], transcript: str) -> list[str]:
    """Every rule a line breaks, as "rule: line"; empty when the log is clean."""
    grams = _ngrams(transcript)
    found = []
    for line in lines:
        low = line.lower()
        if _EMAIL_RE.search(line):
            found.append(f"email: {line}")
        if _DIGITS_RE.search(line):
            found.append(f"digits: {line}")
        found += [f"name {n}: {line}" for n in NAMES if n.lower() in low]
        hit = grams & _ngrams(line)
        if hit:
            found.append(f"transcript {sorted(hit)[0]!r}: {line}")
    return found


@pytest.fixture
def log_lines():
    """Every record from every logger, formatted as production formats it."""
    buf = io.StringIO()
    handler = logging.StreamHandler(buf)
    handler.setFormatter(JsonFormatter())
    handler.setLevel(logging.DEBUG)
    root = logging.getLogger()
    old_level = root.level
    root.addHandler(handler)
    root.setLevel(logging.DEBUG)
    try:
        yield lambda: [x for x in buf.getvalue().splitlines() if x.strip()]
    finally:
        root.removeHandler(handler)
        root.setLevel(old_level)


def _request(rid: str) -> ProcessingRequest:
    return ProcessingRequest(
        response_id=rid,
        task_id="P3",
        audio_path="khong-dung-den.wav",
        prompt_version="v1",
        config_version="v1",
    )


class _BrokenAsr:
    name = "broken"

    def transcribe(self, pcm, sr):
        raise AsrError("simulated engine failure")


@pytest.mark.unit
def test_the_check_catches_each_kind_of_leak():
    """The scanner itself: one planted line per rule, each one caught."""
    planted = [
        f"sent to {EMAIL}",
        f"student {STUDENT_NUMBER} signed in",
        "teacher Trần Thị Bình reviewed it",
        "text was: learning a new language is very useful",
    ]
    assert len(violations(planted, TRANSCRIPT)) == 4
    assert violations(["scored r1 in 1.2 s, band B1"], TRANSCRIPT) == []


@pytest.mark.unit
def test_production_formatter_masks_email_and_digits():
    record = logging.LogRecord(
        "aicefr.test", logging.INFO, __file__, 1,
        "account %s signs in as %s from now on", (STUDENT_NUMBER, EMAIL), None,
    )  # fmt: skip
    line = JsonFormatter().format(record)
    assert EMAIL not in line and STUDENT_NUMBER not in line
    assert json.loads(line)["message"] == "account [digits] signs in as [email] from now on"


@pytest.mark.integration
def test_log_privacy_scan(log_lines, tone, sr):
    """TC-102: a normal run, a looping recogniser and a broken one; every line is clean."""
    processor = ResponseProcessor(FakeAsrEngine(transcript=TRANSCRIPT), vad=EnergyVad())
    report = processor.process(_request("r-privacy-1"), tone, sr)
    # The run did see the personal data: it is in the report, just not in the log.
    assert STUDENT_NUMBER in report.speech_recognition.text

    ResponseProcessor(FakeAsrEngine(transcript=LOOPING), vad=EnergyVad()).process(
        _request("r-privacy-2"), tone, sr
    )
    ResponseProcessor(_BrokenAsr(), vad=EnergyVad()).process(_request("r-privacy-3"), tone, sr)
    # Teacher notice in the development outbox: the one call site that names a
    # recipient. The formatter must mask the address.
    Outbox().send(Email(to=EMAIL, subject="Bài nói đã có điểm", text="Mở SpeakUp để xem.", html=""))

    lines = log_lines()
    # Not a vacuous pass: the runs above do write lines (the looping and the
    # broken recogniser each warn, the outbox logs the send).
    assert len(lines) >= 3, lines
    assert violations(lines, TRANSCRIPT + " " + LOOPING) == []


@pytest.mark.integration
def test_silent_recording_writes_no_personal_data(log_lines, sr):
    """A rejected recording takes the early exit; that path must be clean too."""
    ResponseProcessor(FakeAsrEngine(transcript=TRANSCRIPT), vad=EnergyVad()).process(
        _request("r-privacy-4"), np.zeros(sr * 40, dtype=np.float32), sr
    )
    assert violations(log_lines(), TRANSCRIPT) == []
