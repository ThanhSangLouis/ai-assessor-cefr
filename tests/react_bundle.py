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


def page_json(html: str, block: str) -> dict:
    """A JSON block the server wrote into a page for its screen (api/page.py, D136)."""
    import json
    import re

    found = re.search(
        rf'<script type="application/json" id="{re.escape(block)}">(.*?)</script>', html, re.S
    )
    assert found, f"no {block} block in the page"
    return json.loads(found.group(1))


def boot(html: str) -> dict:
    """What the page tells the shell: role, nav item, metering, tour, account."""
    return page_json(html, "shell-boot")
