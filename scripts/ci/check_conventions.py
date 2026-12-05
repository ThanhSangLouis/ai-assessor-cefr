"""Check the rules of docs/CODING_CONVENTION.md that a machine can check.

Two modes:

    python scripts/ci/check_conventions.py            # code: the whole repository
    python scripts/ci/check_conventions.py pr         # one pull request (CI)

Code rules (CV-01..CV-07) read the tracked files only (`git ls-files`). Pull
request rules (CV-10..CV-12) read BASE, HEAD and TITLE from the environment and
the commits of `origin/BASE..HEAD`; they apply to pull requests into `dev`.

CV-07 is a ratchet. Comments written in Vietnamese without diacritics predate
the rule; `convention_baseline.json` records how many each file has. A file may
go down, never up, and a file not listed may have none.
`--write-baseline` rewrites that file after comments have been translated.

Standard library only, so it runs before any dependency is installed.
"""

from __future__ import annotations

import argparse
import ast
import io
import json
import os
import re
import subprocess
import sys
import tokenize
import unicodedata
from collections.abc import Iterable
from dataclasses import dataclass
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
BASELINE = Path(__file__).with_name("convention_baseline.json")

CODE_DIRS = ("src/", "tests/", "tools/", "scripts/")
TEMPLATES = "src/aicefr/api/templates/"
STATIC = "src/aicefr/api/static/"

# Pages only staff open. Everything else in templates/ and static/ is read by
# learners, who must not see model or library names (CODING_CONVENTION 1).
STAFF_PAGE = re.compile(
    r"/(admin|teach_\w+|queue|review_one|cohort_stats|classes)(_\w+)?\.(html|js)$"
)
MODEL_NAMES = re.compile(
    r"\b(Whisper|Ridge|DeBERTa|Deberta|Gemini|LoRA|Silero|CTranslate2|fusion_resp\w*|ridge_resp\w*)\b"
)

SAFE_PATH_PART = re.compile(r"[A-Za-z0-9_.@-]+")
TEST_NAME = re.compile(r"test_[a-z0-9_]+")
ROUTE = re.compile(r"@(?:router|app)\.(?:get|post|put|patch|delete)\(\s*\"([^\"]+)\"")
ROUTE_PATH = re.compile(r"/|(?:/(?:[a-z0-9._-]+|\{[a-z_]+(?::path)?\}))+/?")
HTML_NAME = re.compile(r"\b(?:id|class)=\"([^\"{}]*)\"")

# Common Vietnamese words, compared without diacritics, that rarely occur in
# English prose. Left out on purpose: words that are also English ("van",
# "den", "hoc", "hay", "it"). A comment line is Vietnamese when it has at least
# three of them and more of them than English function words; text inside
# quotes is ignored, because English comments quote the Vietnamese interface.
VIETNAMESE_WORDS = frozenset(
    "khong duoc cua cho nhung nay bai khi thi mot cac nhu tren duoi chua neu deu "
    "phai roi lai voi trong ngoai cung tu sau truoc dung nguoi giang vien diem cham "
    "la va co de da se bi nao nhieu hon moi ca".split()
)
ENGLISH_WORDS = frozenset(
    "the a an is are was of to and or that it in on for not this with as be by from".split()
)
MIN_VIETNAMESE_WORDS = 3
QUOTED = re.compile(r"\"[^\"]*\"|“[^”]*”|`[^`]*`")

BRANCH = re.compile(r"(feat|fix|docs|test|refactor|ci|ui|hotfix)/[a-z0-9]+/SCRUM-\d+-[a-z0-9-]+")
BRANCH_NO_JIRA = re.compile(r"(feat|fix|docs|test|refactor|ci|ui|hotfix)/[a-z0-9]+/[a-z0-9-]+")
TITLE = re.compile(r"\[SCRUM-\d+\] \S.*")
COMMIT = re.compile(r"(SCRUM-\d+|NO-JIRA): \S.*")
MERGE_COMMIT = re.compile(r"Merge (branch|remote-tracking branch|pull request|origin/)")


@dataclass(frozen=True)
class Finding:
    rule: str
    where: str
    what: str

    def __str__(self) -> str:
        return f"{self.rule} {self.where}: {self.what}"


# ------------------------------------------------------------------ code rules


def tracked(root: Path) -> list[str]:
    out = subprocess.run(
        ["git", "ls-files", "-z"], cwd=root, capture_output=True, check=True
    ).stdout.decode("utf-8")
    return [p for p in out.split("\0") if p]


def python_names(tree: ast.AST) -> Iterable[tuple[int, str]]:
    for node in ast.walk(tree):
        if isinstance(node, (ast.FunctionDef, ast.AsyncFunctionDef, ast.ClassDef)):
            yield node.lineno, node.name
        elif isinstance(node, ast.arg):
            yield node.lineno, node.arg
        elif isinstance(node, ast.Name) and isinstance(node.ctx, ast.Store):
            yield node.lineno, node.id


def check_python_names(path: str, tree: ast.AST) -> list[Finding]:
    """CV-01: identifiers are English, so at least ASCII."""
    return [
        Finding("CV-01", f"{path}:{line}", f"tên {name!r} có ký tự ngoài ASCII")
        for line, name in python_names(tree)
        if not name.isascii()
    ]


def check_test_names(path: str, tree: ast.AST) -> list[Finding]:
    """CV-03: a test is a lower-case English sentence after `test_`."""
    if not path.startswith("tests/"):
        return []
    return [
        Finding(
            "CV-03", f"{path}:{node.lineno}", f"tên test {node.name!r} không theo test_[a-z0-9_]+"
        )
        for node in ast.walk(tree)
        if isinstance(node, (ast.FunctionDef, ast.AsyncFunctionDef))
        and node.name.startswith("test")
        and not TEST_NAME.fullmatch(node.name)
    ]


def check_routes(path: str, text: str) -> list[Finding]:
    """CV-04: URL paths are lower-case English, words joined by hyphens."""
    found = []
    for m in ROUTE.finditer(text):
        if not ROUTE_PATH.fullmatch(m.group(1)):
            line = text.count("\n", 0, m.start()) + 1
            found.append(
                Finding("CV-04", f"{path}:{line}", f"đường dẫn {m.group(1)!r} không hợp lệ")
            )
    return found


def plain(text: str) -> str:
    """Lower case, Vietnamese marks removed: "Không được" -> "khong duoc"."""
    text = unicodedata.normalize("NFD", text.lower().replace("đ", "d"))
    return "".join(ch for ch in text if unicodedata.category(ch) != "Mn")


def is_vietnamese(comment: str) -> bool:
    words = re.findall(r"[a-z]+", plain(QUOTED.sub(" ", comment)))
    vietnamese = sum(w in VIETNAMESE_WORDS for w in words)
    english = sum(w in ENGLISH_WORDS for w in words)
    return vietnamese >= MIN_VIETNAMESE_WORDS and vietnamese > english


def python_comments(text: str) -> Iterable[tuple[int, str]]:
    try:
        for tok in tokenize.generate_tokens(io.StringIO(text).readline):
            if tok.type == tokenize.COMMENT:
                yield tok.start[0], tok.string
    except (tokenize.TokenError, IndentationError):
        return


JS_COMMENT = re.compile(r"//[^\n]*|/\*.*?\*/", re.S)


def js_comments(text: str) -> Iterable[tuple[int, str]]:
    for m in JS_COMMENT.finditer(text):
        first = text.count("\n", 0, m.start()) + 1
        for i, line in enumerate(m.group(0).splitlines()):
            yield first + i, line


def vietnamese_comment_lines(path: str, text: str) -> list[int]:
    """CV-07 input: the lines of `path` whose comment is Vietnamese.

    Judged per block of consecutive comment lines, not per line: an English
    comment that quotes the Vietnamese interface across a line break would
    otherwise count as Vietnamese on the line where the quote sits.
    """
    if path.endswith(".py"):
        comments = list(python_comments(text))
    elif path.endswith(".js"):
        comments = list(js_comments(text))
    else:
        return []
    blocks: list[list[tuple[int, str]]] = []
    for line, comment in comments:
        if blocks and blocks[-1][-1][0] == line - 1:
            blocks[-1].append((line, comment))
        else:
            blocks.append([(line, comment)])
    found = []
    for block in blocks:
        if is_vietnamese(" ".join(c for _, c in block)):
            found += [line for line, c in block if re.search(r"[A-Za-zÀ-ỹ]{2}", c)]
    return found


def check_file_name(path: str) -> list[Finding]:
    """CV-02: file and folder names are English, so plain ASCII without spaces."""
    bad = [part for part in path.split("/") if not SAFE_PATH_PART.fullmatch(part)]
    return [Finding("CV-02", path, f"tên {part!r} có dấu cách hoặc ký tự lạ") for part in bad]


def check_html_names(path: str, text: str) -> list[Finding]:
    """CV-05: element ids and CSS classes are English, so ASCII."""
    found = []
    for m in HTML_NAME.finditer(text):
        if not m.group(1).isascii():
            line = text.count("\n", 0, m.start()) + 1
            found.append(Finding("CV-05", f"{path}:{line}", f"id/class {m.group(1)!r} ngoài ASCII"))
    return found


HIDDEN = re.compile(r"\{#.*?#\}|<!--.*?-->|/\*.*?\*/|(?<![:\\])//[^\n]*", re.S)


def visible(text: str) -> str:
    """`text` with comments blanked out, line breaks kept so line numbers hold."""
    return HIDDEN.sub(lambda m: re.sub(r"[^\n]", " ", m.group(0)), text)


def check_learner_ui(path: str, text: str) -> list[Finding]:
    """CV-06: pages learners open name no model or library (comments are not shown)."""
    if STAFF_PAGE.search("/" + path):
        return []
    found = []
    for i, line in enumerate(visible(text).splitlines(), 1):
        m = MODEL_NAMES.search(line)
        if m:
            found.append(
                Finding("CV-06", f"{path}:{i}", f"giao diện người học nhắc {m.group(0)!r}")
            )
    return found


def check_code(root: Path, baseline: dict[str, int]) -> tuple[list[Finding], dict[str, int]]:
    """Every code rule over the tracked files; also returns CV-07 counts per file."""
    findings: list[Finding] = []
    counts: dict[str, int] = {}
    for path in tracked(root):
        if not path.startswith(CODE_DIRS):
            continue
        findings += check_file_name(path)
        if not path.endswith((".py", ".js", ".html")):
            continue
        text = (root / path).read_text(encoding="utf-8")
        if path.endswith(".py"):
            try:
                tree = ast.parse(text)
            except SyntaxError as e:
                findings.append(Finding("CV-01", path, f"không đọc được mã: {e}"))
                continue
            findings += check_python_names(path, tree)
            findings += check_test_names(path, tree)
            findings += check_routes(path, text)
        if path.startswith(TEMPLATES) and path.endswith(".html"):
            findings += check_html_names(path, text)
        if path.startswith((TEMPLATES, STATIC)) and path.endswith((".html", ".js")):
            findings += check_learner_ui(path, text)
        lines = vietnamese_comment_lines(path, text)
        if lines:
            counts[path] = len(lines)
            allowed = baseline.get(path, 0)
            if len(lines) > allowed:
                where = f"{path}:{lines[allowed] if allowed < len(lines) else lines[-1]}"
                findings.append(
                    Finding(
                        "CV-07",
                        where,
                        f"{len(lines)} dòng comment tiếng Việt, mức cho phép {allowed}: "
                        "viết comment mới bằng tiếng Anh",
                    )
                )
    return findings, counts


# ------------------------------------------------------------------ pull request rules


def check_pr(base: str, head: str, title: str, commits: list[str]) -> list[Finding]:
    """CV-10..CV-12 for one pull request into `dev`."""
    if base != "dev" or head.startswith("dependabot/"):
        return []
    findings = []
    no_jira = "[NO-JIRA]" in title
    branch_ok = BRANCH_NO_JIRA.fullmatch(head) if no_jira else BRANCH.fullmatch(head)
    if not branch_ok:
        findings.append(
            Finding(
                "CV-10",
                head,
                "tên nhánh phải là loai/nguoi/SCRUM-<số>-mo-ta, "
                "loai ∈ feat, fix, docs, test, refactor, ci, ui, hotfix",
            )
        )
    if not (no_jira or TITLE.fullmatch(title)):
        findings.append(Finding("CV-11", title, "tiêu đề PR phải là [SCRUM-<số>] <tóm tắt>"))
    for subject in commits:
        if MERGE_COMMIT.match(subject) or COMMIT.fullmatch(subject):
            continue
        findings.append(Finding("CV-12", subject, "commit phải là SCRUM-<số>: <việc đã làm>"))
    return findings


def commit_subjects(root: Path, base: str) -> list[str]:
    out = subprocess.run(
        ["git", "log", "--format=%s", f"origin/{base}..HEAD"],
        cwd=root,
        capture_output=True,
        check=True,
        text=True,
    ).stdout
    return [line for line in out.splitlines() if line.strip()]


# ------------------------------------------------------------------ entry point


def load_baseline() -> dict[str, int]:
    if not BASELINE.exists():
        return {}
    return json.loads(BASELINE.read_text(encoding="utf-8"))["vietnamese_comments"]


def write_baseline(counts: dict[str, int]) -> None:
    doc = {
        "about": "CV-07: số dòng comment tiếng Việt còn lại mỗi tệp; chỉ được giảm.",
        "vietnamese_comments": dict(sorted(counts.items())),
    }
    BASELINE.write_text(json.dumps(doc, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")


def report(findings: list[Finding], what: str) -> int:
    for f in findings:
        print(f"::error::{f}" if os.getenv("GITHUB_ACTIONS") else f)
    if findings:
        print(f"{len(findings)} vi phạm convention ({what}). Xem docs/CODING_CONVENTION.md.")
        return 1
    print(f"Convention ({what}): đạt.")
    return 0


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    parser.add_argument("mode", nargs="?", choices=("code", "pr"), default="code")
    parser.add_argument("--write-baseline", action="store_true")
    args = parser.parse_args(argv)

    if args.mode == "pr":
        base, head, title = (os.getenv(k, "") for k in ("BASE", "HEAD", "TITLE"))
        commits = commit_subjects(ROOT, base) if base == "dev" else []
        return report(check_pr(base, head, title, commits), "pull request")

    findings, counts = check_code(ROOT, load_baseline())
    if args.write_baseline:
        write_baseline(counts)
        findings = [f for f in findings if f.rule != "CV-07"]
        print(f"Đã ghi {BASELINE.name}: {sum(counts.values())} dòng trong {len(counts)} tệp.")
    return report(findings, "mã nguồn")


if __name__ == "__main__":
    sys.exit(main())
