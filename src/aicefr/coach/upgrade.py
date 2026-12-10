"""The learner's own answer, rewritten one band higher (D069).

The learner reads what the machine heard next to the same ideas said one band
higher, change by change, then says it again. Comparing one's own output with a
better version of it is what makes the gap noticeable; a model answer written
from scratch shows a level, not the way from here to there.

What leaves the system is the transcript and the task prompt, nothing else: no
name, no email, no recording, no score history. The language model is a third
party (`providers.py`); a wrong rewrite is possible, so the page says it is a
suggestion, and every change the model claims must point at words the learner
actually said, or it is dropped.
"""

from __future__ import annotations

import json
import re
from dataclasses import dataclass, field

from aicefr.coach import prompt_files
from aicefr.contracts import UpgradeChange, UpgradePhrase

# The wording, its version, the answer's shape and the numbers the two share
# are read from `prompts/upgrade.prompt.md`: none of it is written here (SCRUM-190).
PROMPT = prompt_files.load("upgrade")
PROMPT_VERSION = PROMPT.version
MAX_CHANGES = PROMPT.limit("max_changes")
MAX_PHRASES = PROMPT.limit("max_phrases")
MAX_INPUT_WORDS = PROMPT.limit("max_input_words")
SYSTEM = PROMPT.system
# The answer's shape, for providers that enforce it (Claude's structured
# outputs) and as a description for the others.
SCHEMA = PROMPT.schema


class UpgradeError(RuntimeError):
    """The provider failed or answered something unusable; nothing is stored."""


@dataclass
class Upgrade:
    upgraded: str
    changes: list[UpgradeChange] = field(default_factory=list)
    phrases: list[UpgradePhrase] = field(default_factory=list)


def user_message(task_prompt: str, transcript: str, band: str, target: str) -> str:
    words = transcript.split()
    if len(words) > MAX_INPUT_WORDS:
        transcript = " ".join(words[:MAX_INPUT_WORDS])
    return json.dumps(
        {
            "task": task_prompt,
            "student_band": band,
            "target_band": target,
            "student_transcript": transcript,
            "answer_format": SCHEMA,
        },
        ensure_ascii=False,
    )


def _norm(text: str) -> str:
    return re.sub(r"[^\w']+", " ", text.lower()).strip()


def parse(raw: str, transcript: str) -> Upgrade:
    """Read the provider's JSON, keep what is grounded in the transcript, or raise."""
    text = raw.strip()
    # Some providers wrap JSON in a code fence despite being asked not to.
    fenced = re.search(r"\{.*\}", text, re.S)
    if fenced:
        text = fenced.group(0)
    try:
        data = json.loads(text)
    except json.JSONDecodeError as e:
        raise UpgradeError("câu trả lời của mô hình không phải JSON") from e
    upgraded = str(data.get("upgraded") or "").strip()
    if not upgraded:
        raise UpgradeError("mô hình không trả về bản nâng cấp")
    n_in, n_out = len(transcript.split()), len(upgraded.split())
    if n_in and not (0.4 * n_in <= n_out <= 2.5 * n_in + 20):
        raise UpgradeError("bản nâng cấp dài hoặc ngắn bất thường so với bài nói")

    said = f" {_norm(transcript)} "
    changes = []
    for c in data.get("changes") or []:
        if not isinstance(c, dict):
            continue
        before, after = str(c.get("from", "")).strip(), str(c.get("to", "")).strip()
        why = str(c.get("why_vi", "")).strip()
        # A change must point at words the learner said; anything else is the
        # model talking about a speech that did not happen.
        if before and after and _norm(before) != _norm(after) and f" {_norm(before)} " in said:
            changes.append(UpgradeChange(before=before, after=after, why_vi=why[:200]))
        if len(changes) == MAX_CHANGES:
            break
    phrases = []
    for p in data.get("phrases") or []:
        if isinstance(p, dict) and str(p.get("phrase", "")).strip():
            phrases.append(
                UpgradePhrase(
                    phrase=str(p["phrase"]).strip()[:80],
                    meaning_vi=str(p.get("meaning_vi", "")).strip()[:120],
                )
            )
        if len(phrases) == MAX_PHRASES:
            break
    return Upgrade(upgraded=upgraded[:4000], changes=changes, phrases=phrases)
