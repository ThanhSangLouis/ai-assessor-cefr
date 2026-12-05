"""The convention checker (scripts/ci/check_conventions.py) catches what it claims to.

Each rule gets one case it must flag and one it must let through, then the
whole repository has to pass, since CI runs the checker on every push.
"""

from __future__ import annotations

import ast
import importlib.util
import subprocess
import sys
from pathlib import Path

import pytest

ROOT = Path(__file__).resolve().parents[1]
_spec = importlib.util.spec_from_file_location(
    "check_conventions", ROOT / "scripts" / "ci" / "check_conventions.py"
)
cv = importlib.util.module_from_spec(_spec)
# Registered before running it: its dataclass looks its own module up by name.
sys.modules["check_conventions"] = cv
_spec.loader.exec_module(cv)


def rules(findings) -> list[str]:
    return [f.rule for f in findings]


def test_a_python_name_outside_ascii_is_flagged() -> None:
    tree = ast.parse("def tính_điểm(bài):\n    điểm = 1\n    return điểm\n")
    assert rules(cv.check_python_names("src/x.py", tree)) == ["CV-01"] * 3
    assert cv.check_python_names("src/x.py", ast.parse("def score(response):\n    pass\n")) == []


def test_a_file_name_with_a_space_or_mark_is_flagged() -> None:
    assert rules(cv.check_file_name("src/aicefr/bài nói.py")) == ["CV-02"]
    assert cv.check_file_name("src/aicefr/api/static/art/forest-day-a-v3-1280.webp") == []


def test_a_test_name_must_be_a_lower_case_sentence() -> None:
    tree = ast.parse(
        "def testScore():\n    pass\n\ndef test_a_short_file_is_refused():\n    pass\n"
    )
    assert rules(cv.check_test_names("tests/test_x.py", tree)) == ["CV-03"]
    assert cv.check_test_names("src/x.py", tree) == []


def test_a_route_path_must_be_lower_case_english() -> None:
    bad = '@router.get("/api/v1/Bai-Noi/{responseId}")\ndef f(): ...\n'
    good = '@router.get("/api/v1/teach/lessons/{lesson_id}/steps/{step_id}/image")\ndef f(): ...\n'
    assert rules(cv.check_routes("src/x.py", bad)) == ["CV-04"]
    assert cv.check_routes("src/x.py", good) == []
    assert cv.check_routes("src/x.py", '@router.get("/")\ndef f(): ...\n') == []


def test_an_html_id_or_class_outside_ascii_is_flagged() -> None:
    html = '<div id="bảng-điểm" class="card wide"></div>'
    assert rules(cv.check_html_names("src/aicefr/api/templates/x.html", html)) == ["CV-05"]
    assert cv.check_html_names("x.html", '<div id="score" class="{{ cls }}"></div>') == []


@pytest.mark.parametrize(
    "path",
    ["src/aicefr/api/templates/report.html", "src/aicefr/api/static/report.js"],
)
def test_a_learner_page_naming_a_model_is_flagged(path: str) -> None:
    text = "<p>Chấm bằng Whisper và DeBERTa</p>"
    assert rules(cv.check_learner_ui(path, text)) == ["CV-06"]


def test_staff_pages_and_comments_may_name_a_model() -> None:
    assert cv.check_learner_ui("src/aicefr/api/static/admin.js", "const m = 'Whisper';") == []
    js = "// `ridge_resp_v2` has an error of half a point\nconst x = 1;\n"
    assert cv.check_learner_ui("src/aicefr/api/static/my_progress.js", js) == []
    html = "{# fusion_resp_v4 is the active model #}<p>Điểm</p>"
    assert cv.check_learner_ui("src/aicefr/api/templates/report.html", html) == []


def test_a_vietnamese_comment_is_recognised_with_or_without_marks() -> None:
    assert cv.is_vietnamese("# Khong cham, khong tu choi: chuyen giang vien nghe lai.")
    assert cv.is_vietnamese("// Điểm đã được giảng viên xác nhận và điểm máy ước lượng")
    assert not cv.is_vietnamese("# The model was fitted on features from one recogniser.")


def test_an_english_comment_quoting_the_interface_is_not_vietnamese() -> None:
    text = (
        "x = 1\n"
        '# Carrying that reason forward would put "bài dài quá nên không chấm\n'
        '# được" next to a score, which is the report contradicting itself.\n'
    )
    assert cv.vietnamese_comment_lines("src/x.py", text) == []


def test_vietnamese_comments_may_go_down_but_never_up(tmp_path: Path) -> None:
    (tmp_path / "src").mkdir()
    (tmp_path / "src" / "x.py").write_text(
        "x = 1\n# khong cham duoc cho bai nay\n# va khong tu choi cua nguoi hoc\n",
        encoding="utf-8",
    )
    subprocess.run(["git", "init", "-q"], cwd=tmp_path, check=True)
    subprocess.run(["git", "add", "."], cwd=tmp_path, check=True)

    def cv07(baseline: dict[str, int]) -> list[str]:
        findings, _ = cv.check_code(tmp_path, baseline)
        return [f.rule for f in findings if f.rule == "CV-07"]

    assert cv07({"src/x.py": 3}) == []
    assert cv07({"src/x.py": 2}) == []
    assert cv07({"src/x.py": 1}) == ["CV-07"]
    assert cv07({}) == ["CV-07"]


@pytest.mark.parametrize(
    ("head", "title", "commits", "expected"),
    [
        (
            "feat/sang/SCRUM-160-convention-checks",
            "[SCRUM-160] Kiểm convention",
            ["SCRUM-160: add checker"],
            [],
        ),
        ("feat/sang/convention", "[SCRUM-160] Kiểm convention", [], ["CV-10"]),
        ("feat/sang/SCRUM-160-x", "Kiểm convention (SCRUM-160)", [], ["CV-11"]),
        ("feat/sang/SCRUM-160-x", "[SCRUM-160] x", ["wip"], ["CV-12"]),
        (
            "feat/sang/SCRUM-160-x",
            "[SCRUM-160] x",
            ["Merge remote-tracking branch 'origin/dev' into x"],
            [],
        ),
        ("ci/sang/git-rules", "[NO-JIRA] ci: quy tắc git", ["NO-JIRA: rules"], []),
        ("dependabot/npm/eslint-9.40", "Bump eslint", ["Bump eslint"], []),
    ],
)
def test_a_pull_request_into_dev_follows_the_naming_rules(
    head: str, title: str, commits: list[str], expected: list[str]
) -> None:
    assert rules(cv.check_pr("dev", head, title, commits)) == expected


def test_a_release_into_production_is_not_checked_for_task_names() -> None:
    assert (
        cv.check_pr("production", "dev", "release: 30/11/2026", ["Merge pull request #170"]) == []
    )


def test_the_repository_follows_its_own_conventions() -> None:
    findings, _ = cv.check_code(ROOT, cv.load_baseline())
    assert findings == [], "\n".join(map(str, findings))
