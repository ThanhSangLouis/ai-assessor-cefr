"""The prompts sent to a language model, read from files and not written in code (SCRUM-190).

Each prompt is one file in `prompts/`, named `<id>.prompt.md`: a YAML header
between two `---` lines, then the instruction given to the model as its system
message, in Markdown. This is the layout most prompt tooling shares today
(Prompty, Dotprompt, editor prompt files): what the model reads is plain text
anyone can edit and review as text, and what the program needs to know about
it sits above it.

The header holds:

* `id` -- the file's own name, so a copied file cannot pass for another;
* `version` -- kept with every result the prompt produced; raise it whenever
  the wording changes;
* `limits` -- the numbers the wording and the program must agree on. A number
  written as `{{name}}` in the text is filled from here, so "up to 8 changes"
  and the 8 the parser keeps cannot drift apart;
* `output_schema` -- the JSON Schema of the answer, sent to the provider.

A missing or malformed file stops the service when it starts, with the file's
name in the message, instead of sending a broken instruction to a paid model.
"""

from __future__ import annotations

import re
from dataclasses import dataclass, field
from functools import cache
from pathlib import Path

import yaml

PROMPT_DIR = Path(__file__).parent / "prompts"
SUFFIX = ".prompt.md"
_HEADER = re.compile(r"\A---\n(.*?)\n---\n(.*)\Z", re.S)
_PLACEHOLDER = re.compile(r"\{\{\s*([A-Za-z_][A-Za-z0-9_]*)\s*\}\}")
_ID = re.compile(r"[a-z][a-z0-9_]*")


class PromptFileError(RuntimeError):
    """A prompt file is missing or cannot be used as written."""


@dataclass(frozen=True)
class PromptFile:
    id: str
    version: str
    system: str
    schema: dict
    limits: dict = field(default_factory=dict)

    def limit(self, name: str):
        """One number of the header's `limits`, or an error naming the prompt."""
        if name not in self.limits:
            raise PromptFileError(f"prompt {self.id}: limits thiếu `{name}`")
        return self.limits[name]


def parse(text: str, name: str) -> PromptFile:
    """The prompt written in `text`; `name` is the id its file name gives it."""
    found = _HEADER.match(text.replace("\r\n", "\n"))
    if not found:
        raise PromptFileError(f"prompt {name}: thiếu phần đầu YAML giữa hai dòng ---")
    try:
        head = yaml.safe_load(found.group(1))
    except yaml.YAMLError as e:
        raise PromptFileError(f"prompt {name}: phần đầu không phải YAML hợp lệ ({e})") from e
    if not isinstance(head, dict):
        raise PromptFileError(f"prompt {name}: phần đầu phải là một bảng khoá: giá trị")
    if head.get("id") != name:
        raise PromptFileError(f"prompt {name}: `id` trong tệp là {head.get('id')!r}")
    version = head.get("version")
    if not isinstance(version, str) or not version.strip():
        raise PromptFileError(f"prompt {name}: thiếu `version`")
    schema = head.get("output_schema")
    if not isinstance(schema, dict) or schema.get("type") != "object":
        raise PromptFileError(f"prompt {name}: `output_schema` phải là JSON Schema kiểu object")
    limits = head.get("limits") or {}
    if not isinstance(limits, dict):
        raise PromptFileError(f"prompt {name}: `limits` phải là một bảng khoá: giá trị")

    def fill(match: re.Match) -> str:
        key = match.group(1)
        value = limits.get(key)
        # Only a plain number or word may be written into the instruction.
        if isinstance(value, bool) or not isinstance(value, int | float | str):
            raise PromptFileError(f"prompt {name}: {{{{{key}}}}} không có trong `limits`")
        return str(value)

    system = _PLACEHOLDER.sub(fill, found.group(2)).strip()
    if not system:
        raise PromptFileError(f"prompt {name}: không có lời hướng dẫn sau phần đầu")
    return PromptFile(id=name, version=version.strip(), system=system, schema=schema, limits=limits)


@cache
def load(name: str, directory: Path = PROMPT_DIR) -> PromptFile:
    """The prompt `<name>.prompt.md` of `directory`, read once for the process."""
    if not _ID.fullmatch(name):
        raise PromptFileError(f"tên prompt không hợp lệ: {name!r}")
    path = directory / f"{name}{SUFFIX}"
    try:
        text = path.read_text(encoding="utf-8")
    except OSError as e:
        raise PromptFileError(f"không đọc được tệp prompt {path}") from e
    return parse(text, name)


def available(directory: Path = PROMPT_DIR) -> list[str]:
    """The ids of every prompt file in `directory`, sorted."""
    return sorted(p.name[: -len(SUFFIX)] for p in directory.glob(f"*{SUFFIX}"))
