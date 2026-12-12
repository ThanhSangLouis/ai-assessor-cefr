"""The built React bundle the student pages load, read as text for wording checks.

The server now sends the facts of a page (its state, its ids) and the React screens draw
the words, so a test that checks a sentence a learner reads looks in the bundle.
"""

from __future__ import annotations

from pathlib import Path

import aicefr


def bundle_text() -> str:
    folder = Path(aicefr.__file__).parent / "api" / "static" / "app"
    return "\n".join(p.read_text(encoding="utf-8") for p in sorted(folder.glob("*.js")))
