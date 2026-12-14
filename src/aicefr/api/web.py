"""Presentation-layer setup: the static files and their versioned URLs.

The pages themselves are drawn by React (D136); api/page.py writes the one short
document each of them starts from. See decision QD-05 in docs/plan/QUYET_DINH.md
for why no HTML lives in Python strings beyond that document.
"""

from __future__ import annotations

from pathlib import Path

from fastapi.staticfiles import StaticFiles

PACKAGE_DIR = Path(__file__).parent
STATIC_DIR = PACKAGE_DIR / "static"


def asset(path: str) -> str:
    """A static URL carrying the file's own modification time as a version.

    Without this, a browser that has already seen `/static/shadow.js` keeps
    serving its cached copy after a deploy, and the student reads an old screen
    against a new API. It is not a theoretical risk: it cost a debugging session
    here, where a screen kept rendering without a block that was demonstrably in
    the file on disk and in the HTTP response.

    The version is the mtime rather than a content hash because the cost has to
    be paid on every page render: `stat` is one syscall, hashing the file is
    reading it. A missing file falls back to the bare path -- a 404 on a script
    is a problem to fix, not a reason for the page to fail to render.
    """
    try:
        stamp = int((STATIC_DIR / path).stat().st_mtime)
    except OSError:
        return f"/static/{path}"
    return f"/static/{path}?v={stamp}"


def mount_static(app) -> None:
    """Mount the static file directory onto the application."""
    app.mount("/static", StaticFiles(directory=str(STATIC_DIR)), name="static")
