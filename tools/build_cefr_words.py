#!/usr/bin/env python3
"""Builds the word list the vocabulary ceiling reads (D127).

    .venv/bin/python tools/build_cefr_words.py <cefrj-vocabulary-profile-1.5.csv> \
        <octanove-vocabulary-profile-c1c2-1.0.csv>

Writes `src/aicefr/scoring/data/cefr_words.csv`: one line per word, `word,band`.

Sources (https://github.com/openlanguageprofiles/olp-en-cefrj, commit d4e45b7):

* CEFR-J Vocabulary Profile 1.5, A1-B2. Compiled by Yukio Tono, Tokyo University
  of Foreign Studies. Free for research and commercial use when cited.
* Octanove Vocabulary Profile C1/C2 1.0, Octanove Labs. CC BY-SA 4.0.

The output is derived from both, so it carries the Octanove licence as well:
see docs/license_inventory.md.

What the build does to the sources:

* a headword listed once per part of speech keeps its LOWEST band. The
  transcript has no part of speech, and the lower band is the one that cannot
  credit a learner with a harder word than they used;
* `colour/color` becomes two words of the same band;
* multi-word entries (`according to`, `alarm clock`) are left out: the ceiling
  looks up single words;
* everything is lower-cased, and entries that are not plain letters (with an
  optional hyphen or apostrophe inside) are left out.
"""

from __future__ import annotations

import csv
import re
import sys
from pathlib import Path

BANDS = ("A1", "A2", "B1", "B2", "C1", "C2")
RANK = {band: i for i, band in enumerate(BANDS)}
OUT = Path(__file__).resolve().parents[1] / "src/aicefr/scoring/data/cefr_words.csv"
_PLAIN = re.compile(r"[a-z]+(?:['-][a-z]+)*")


def variants(headword: str) -> list[str]:
    """The single words one headword stands for: none for a phrase."""
    found = []
    for part in headword.split("/"):
        word = part.strip().lower()
        if " " in word or not _PLAIN.fullmatch(word):
            continue
        found.append(word)
    return found


def read(path: Path, into: dict[str, str]) -> None:
    with path.open(encoding="utf-8-sig", newline="") as f:
        for row in csv.DictReader(f):
            band = (row.get("CEFR") or "").strip().upper()
            if band not in RANK:
                continue
            for word in variants(row["headword"]):
                if word not in into or RANK[band] < RANK[into[word]]:
                    into[word] = band


def main(argv: list[str]) -> int:
    if len(argv) != 3:
        print(__doc__, file=sys.stderr)
        return 2
    words: dict[str, str] = {}
    for source in argv[1:]:
        read(Path(source), words)
    OUT.parent.mkdir(parents=True, exist_ok=True)
    with OUT.open("w", encoding="utf-8", newline="") as f:
        out = csv.writer(f, lineterminator="\n")
        out.writerow(("word", "band"))
        for word in sorted(words):
            out.writerow((word, words[word]))
    counts = {band: sum(1 for b in words.values() if b == band) for band in BANDS}
    print(f"{OUT}: {len(words)} words {counts}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main(sys.argv))
