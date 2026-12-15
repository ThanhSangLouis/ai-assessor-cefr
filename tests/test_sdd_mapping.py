"""SDD section 7 maps each design element to the file that holds it (TC2.1).

Every path in the table must exist, and every class or function it names must still
be defined somewhere in the code, so the table cannot drift from the code unseen.
"""

import re
import subprocess
from pathlib import Path

import pytest

pytestmark = pytest.mark.unit

ROOT = Path(__file__).resolve().parents[1]
SDD = ROOT / "docs" / "sdd" / "SDD.md"
PATH_START = ("src/", "tests/", "frontend/", ".github/", "docs/", "Dockerfile", "docker-compose")


def _table() -> list[str]:
    text = SDD.read_text(encoding="utf-8")
    section = text.split("## 7. Ánh xạ thiết kế ↔ mã nguồn", 1)[1].split("\n## 8.", 1)[0]
    return [line for line in section.splitlines() if re.match(r"^\| \d+ \|", line)]


def _grep(pattern: str) -> set[str]:
    out = subprocess.run(
        ["git", "grep", "-h", "-o", "-E", pattern, "--", "src", "frontend/src", "tests"],
        cwd=ROOT,
        capture_output=True,
        text=True,
        check=True,
    ).stdout
    return set(out.split())


def test_the_mapping_table_is_there():
    assert len(_table()) >= 50


def test_every_path_in_the_mapping_exists():
    missing = []
    for row in _table():
        for code in re.findall(r"`([^`]+)`", row):
            if code.startswith(PATH_START) or code == ".env.example":
                if not (ROOT / code).exists():
                    missing.append(code)
    assert not missing, f"SDD section 7 names files that are gone: {missing}"


def test_every_class_and_function_in_the_mapping_still_exists():
    """A CamelCase name must still be a class; any other name must still be in the code."""
    # Split on spaces, so the set holds the word "class" too; harmless.
    classes = _grep(r"class [A-Za-z_][A-Za-z0-9_]*") | {"Protocol"}
    words = _grep(r"[A-Za-z_][A-Za-z0-9_]*")
    missing = []
    for row in _table():
        for code in re.findall(r"`([^`]+)`", row):
            if not re.fullmatch(r"_?[A-Za-z][A-Za-z0-9_]*", code) or code in ("GET", "POST"):
                continue
            if code == "Dockerfile":
                continue
            known = classes if code[0].isupper() and not code.isupper() else words
            if code not in known:
                missing.append(code)
    assert not missing, f"SDD section 7 names code that is gone: {missing}"


def test_every_tool_the_srs_names_for_an_nfr_exists():
    """SRS section 3 and its NFR traceability table name the check behind each NFR."""
    text = (ROOT / "docs" / "srs" / "SRS.md").read_text(encoding="utf-8")
    rows = [line for line in text.splitlines() if re.match(r"^\| (\*\*)?NFR-\d", line)]
    assert len(rows) >= 18
    missing = []
    for row in rows:
        for code in re.findall(r"`([^`]+)`", row):
            path = code.split("::")[0]
            if path.startswith(PATH_START + ("benchmarks/", "pyproject.toml")):
                if not (ROOT / path).exists():
                    missing.append(path)
    assert not missing, f"the SRS names checks that are not in the repo: {missing}"
