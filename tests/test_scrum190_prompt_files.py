"""SCRUM-190, unit layer: the prompts sent to a language model are files, not code.

* every prompt is one `<id>.prompt.md` file: a YAML header, then the wording;
* a number shared by the wording and the program is written once, in the header;
* a file that is missing or malformed stops the load with its name in the message;
* no module of `aicefr.coach` holds an instruction to a model as a string;
* the files travel with the installed package.
"""

from __future__ import annotations

import ast
from pathlib import Path

import pytest
import tomllib

from aicefr.coach import lesson_draft, passage, prompt_files, upgrade
from aicefr.coach.prompt_files import PromptFileError

pytestmark = pytest.mark.unit

ROOT = Path(__file__).resolve().parents[1]
COACH = ROOT / "src" / "aicefr" / "coach"
GOOD = """---
id: sample
version: sample-v1
limits:
  max_items: 3
  spans:
    A1: [1, 2]
output_schema:
  type: object
  properties:
    text: {type: string}
  required: [text]
---
Write up to {{max_items}} items.

Answer with JSON only: {"text": "<the answer>"}.
"""


def _write(tmp_path: Path, text: str, name: str = "sample") -> Path:
    (tmp_path / f"{name}.prompt.md").write_text(text, encoding="utf-8")
    return tmp_path


def test_a_prompt_file_gives_the_wording_the_version_the_schema_and_the_limits(tmp_path) -> None:
    prompt = prompt_files.load("sample", _write(tmp_path, GOOD))
    assert prompt.id == "sample" and prompt.version == "sample-v1"
    assert prompt.system.startswith("Write up to 3 items.")
    assert prompt.system.endswith('{"text": "<the answer>"}.')
    assert prompt.schema["required"] == ["text"]
    assert prompt.limit("max_items") == 3 and prompt.limit("spans") == {"A1": [1, 2]}


def test_a_number_in_the_wording_comes_from_the_header(tmp_path) -> None:
    """One place to change it: the text and the parser cannot drift apart."""
    prompt = prompt_files.load(
        "sample", _write(tmp_path, GOOD.replace("max_items: 3", "max_items: 5"))
    )
    assert "up to 5 items" in prompt.system and prompt.limit("max_items") == 5


def test_json_braces_in_the_wording_are_left_alone(tmp_path) -> None:
    prompt = prompt_files.load("sample", _write(tmp_path, GOOD))
    assert '{"text": "<the answer>"}' in prompt.system


@pytest.mark.parametrize(
    ("broken", "says"),
    [
        (GOOD.replace("---\nid: sample", "id: sample", 1), "phần đầu YAML"),
        (GOOD.replace("id: sample", "id: other"), "`id` trong tệp"),
        (GOOD.replace("version: sample-v1\n", ""), "thiếu `version`"),
        (GOOD.replace("  type: object\n", "  type: array\n", 1), "output_schema"),
        (GOOD.replace("{{max_items}}", "{{max_things}}"), "max_things"),
        (GOOD.replace("{{max_items}}", "{{spans}}"), "spans"),
        (GOOD.replace("limits:\n", "limits: [\n"), "YAML hợp lệ"),
        (GOOD[: GOOD.index("Write up to")], "không có lời hướng dẫn"),
    ],
)
def test_a_malformed_file_is_refused_with_its_name(tmp_path, broken, says) -> None:
    with pytest.raises(PromptFileError) as e:
        prompt_files.load("sample", _write(tmp_path, broken))
    assert "sample" in str(e.value) and says in str(e.value)


def test_a_missing_file_is_refused_with_its_path(tmp_path) -> None:
    with pytest.raises(PromptFileError) as e:
        prompt_files.load("absent", tmp_path)
    assert "absent.prompt.md" in str(e.value)


@pytest.mark.parametrize("name", ["../secret", "Upgrade", "a b", ""])
def test_a_name_cannot_leave_the_prompt_directory(tmp_path, name) -> None:
    with pytest.raises(PromptFileError):
        prompt_files.load(name, tmp_path)


def test_a_missing_limit_names_the_prompt(tmp_path) -> None:
    prompt = prompt_files.load("sample", _write(tmp_path, GOOD))
    with pytest.raises(PromptFileError) as e:
        prompt.limit("max_words")
    assert "sample" in str(e.value) and "max_words" in str(e.value)


def test_every_shipped_prompt_loads_and_is_used_by_its_feature() -> None:
    assert prompt_files.available() == ["lesson_draft", "passage", "upgrade"]
    for module, name in (
        (upgrade, "upgrade"),
        (lesson_draft, "lesson_draft"),
        (passage, "passage"),
    ):
        prompt = prompt_files.load(name)
        assert module.SYSTEM == prompt.system and module.SCHEMA == prompt.schema
        assert module.PROMPT_VERSION == prompt.version
        assert "{{" not in prompt.system


def test_the_shipped_limits_reach_the_wording_and_the_program() -> None:
    assert f"up to {upgrade.MAX_CHANGES} of the most useful edits" in upgrade.SYSTEM
    assert f"up to {upgrade.MAX_PHRASES} useful words or phrases" in upgrade.SYSTEM
    assert f"to {lesson_draft.MAX_KEYWORDS} useful English words" in lesson_draft.SYSTEM
    assert set(lesson_draft.WORDS) == {"A1", "A2", "B1", "B2", "C1", "C2", "default"}
    assert set(passage.LENGTH) == {"A1", "A2", "B1", "B2", "C1", "C2"}
    for lo, hi in [*lesson_draft.WORDS.values(), *passage.LENGTH.values()]:
        assert 0 < lo < hi
    assert passage.MAX_OUTPUT_TOKENS > 0 and upgrade.MAX_INPUT_WORDS > 0


def test_the_schema_names_every_key_the_parsers_read() -> None:
    assert set(upgrade.SCHEMA["properties"]) == {"upgraded", "changes", "phrases"}
    assert set(lesson_draft.SCHEMA["properties"]) == {
        "title",
        "summary",
        "model_text",
        "keywords",
        "free_prompt",
    }
    assert set(passage.SCHEMA["properties"]) == {"text"}


def test_no_coach_module_holds_an_instruction_to_a_model() -> None:
    """A string that addresses the model belongs in a prompt file.

    Docstrings describe the code to its reader and are left out; what is
    looked for is a string value of several lines, or one that opens the way
    an instruction does.
    """
    found = []
    for path in sorted(COACH.glob("*.py")):
        tree = ast.parse(path.read_text(encoding="utf-8"))
        docstrings = {
            id(node.body[0].value)
            for node in ast.walk(tree)
            if isinstance(node, ast.Module | ast.ClassDef | ast.FunctionDef | ast.AsyncFunctionDef)
            and node.body
            and isinstance(node.body[0], ast.Expr)
            and isinstance(node.body[0].value, ast.Constant)
        }
        for node in ast.walk(tree):
            if not isinstance(node, ast.Constant) or not isinstance(node.value, str):
                continue
            if id(node) in docstrings:
                continue
            text = node.value.strip()
            if text.count("\n") >= 2 or text.startswith(("You are ", "You write ", "You receive ")):
                found.append(f"{path.name}:{node.lineno}")
    assert found == []


def test_the_prompt_files_are_part_of_the_installed_package() -> None:
    """Without this line the wheel holds only .py files and production fails to start."""
    project = tomllib.loads((ROOT / "pyproject.toml").read_text(encoding="utf-8"))
    assert "coach/prompts/*.prompt.md" in project["tool"]["setuptools"]["package-data"]["aicefr"]
    assert any(d.startswith("pyyaml") for d in project["project"]["dependencies"])
