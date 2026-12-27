"""The class diagram is the design the code follows, attribute by attribute.

`tests/test_diagrams.py` checks that every class drawn exists. This goes one
level down, on the three figures (`02_class_detailed.drawio`, its compact page
`02_class_core.drawio`, which hides fourteen small records, and `02_class.drawio`,
the detailed content laid out by `tools/gen_class_diagram.py`). Every attribute
and operation drawn on an entity is a member of the entity's code class, found
by rule, with no table of exceptions to keep:

1. **name**: the drawn name in snake case (`dailyGoalSeconds` -> `daily_goal_seconds`);
2. **type**: `str`, `int`, `float`, `bool` as written; `datetime` and `date` are
   kept as ISO text (`str`); `List<T>` is a `list` or a `tuple` of `T`; an enum
   is that enum;
3. **a part** (composition on the figure): the field holds the part itself --
   `reviews: List<Review>` is `reviews: list[Review]`;
4. **a reference** (aggregation on the figure): the field holds the other's id
   -- `learner: Account` is `learner_id: str`, `teachers: List<Account>` is
   `teacher_ids: list[str]`.

Every business collection in the schema snapshot belongs to an entity
drawn, except the technical ones in `NOT_DRAWN`.
"""

from __future__ import annotations

import ast
import html
import json
import pathlib
import re
import xml.etree.ElementTree as ET
from functools import cache

import pytest

pytestmark = pytest.mark.unit

ROOT = pathlib.Path(__file__).resolve().parents[1]
SRC = ROOT / "src" / "aicefr"
SDD = ROOT / "docs" / "sdd"
CLASS_DIR = SDD / "sources" / "class"
DIAGRAM = CLASS_DIR / "detailed" / "02_class.drawio"
DETAILED = CLASS_DIR / "detailed" / "02_class_detailed.drawio"
CORE = SDD / "diagrams" / "class" / "02_class_core.drawio"
PAGES = [DETAILED, CORE, DIAGRAM]
SNAPSHOT = ROOT / "docs" / "db" / "schema_core.json"

# The code class of each entity drawn, by module.
ENTITY_CLASS = {
    "Account": "storage/auth_repository.py",
    "Task": "storage/task_repository.py",
    "Response": "contracts.py",
    "Review": "contracts.py",
    "CoachUpgrade": "contracts.py",
    "Classroom": "storage/classroom_repository.py",
    "AssignedTask": "storage/classroom_repository.py",  # D138
    "ClassNotice": "storage/classroom_repository.py",  # D138
    "LessonPath": "storage/lesson_repository.py",
    "Unit": "storage/lesson_repository.py",
    "Lesson": "lessons/model.py",
    "Step": "lessons/model.py",
    "StepAttempt": "storage/lesson_repository.py",
    "WordDrill": "storage/drill_repository.py",
    "DrillPassage": "storage/drill_repository.py",
    "ReviewItem": "storage/lesson_repository.py",
    "Achievement": "storage/lesson_repository.py",
    "LearningPlan": "storage/plan_repository.py",
    "Order": "storage/billing_repository.py",
    "Wallet": "storage/metering_repository.py",
    "PriceList": "metering/pricing.py",
    "MonthlyPlan": "storage/metering_repository.py",  # D114
    # D128: the records a class keeps inside itself.
    "RunPack": "metering/pricing.py",
    "PlanOffer": "metering/pricing.py",
    "Grant": "storage/metering_repository.py",
    "UpgradeChange": "contracts.py",
    "UpgradePhrase": "contracts.py",
    "StepResult": "lessons/model.py",
    "PlanGoal": "storage/plan_repository.py",
    "PlannedUnit": "storage/plan_repository.py",
    "PlannedLesson": "storage/plan_repository.py",
    # D128: the score of a response and its parts.
    "Assessment": "contracts.py",
    "ScoreInterval": "contracts.py",
    "CriterionIndicator": "contracts.py",
    "Comment": "contracts.py",
    "VocabularyProfile": "contracts.py",  # D127
}
# The module of each enum drawn.
ENUM_CLASS = {
    "Role": "storage/auth_repository.py",
    "Band": "contracts.py",
    "Criterion": "contracts.py",
    "ResponseStatus": "contracts.py",
    "PathStatus": "lessons/model.py",
    "StepKind": "lessons/model.py",
    "Strictness": "lessons/model.py",
    "OrderStatus": "billing/payments.py",
}
# The compact page leaves these out: small records that belong to one class.
HIDDEN_IN_CORE = {
    "Grant", "RunPack", "PlanOffer",
    "UpgradeChange", "UpgradePhrase", "Comment", "CriterionIndicator", "VocabularyProfile",
    "PlanGoal", "PlannedUnit", "PlannedLesson", "StepResult",
    "AssignedTask", "ClassNotice",
}  # fmt: skip

# A drawn type and the type that keeps it in the code.
KEPT_AS = {"datetime": "str", "date": "str"}

# Each entity that is the root of a collection, and its collection. The others
# live inside their root's document (`Review` in `Response`, `Step` in
# `Lesson`, ...): `EMBEDDED` names the root.
COLLECTION = {
    "Account": "account",
    "Task": "speaking_task",
    "Response": "response",
    "Classroom": "classroom",
    "LessonPath": "lesson_path",
    "Lesson": "lesson",
    "StepAttempt": "step_attempt",
    "WordDrill": "word_drill",
    "DrillPassage": "drill_passage",
    "ReviewItem": "practice_item",
    "Achievement": "achievement",
    "LearningPlan": "learning_plan",
    "Order": "order",
    "Wallet": "wallet",
    "PriceList": "price_list",
}
EMBEDDED = {
    "Review": "Response",
    "CoachUpgrade": "Response",
    "Unit": "LessonPath",
    "Step": "Lesson",
    "AssignedTask": "Classroom",  # D138: `classroom.assigned_tasks`
    "ClassNotice": "Classroom",  # D138: `classroom.notice`
    "MonthlyPlan": "Wallet",  # D114: `wallet.plans`
    "RunPack": "PriceList",  # D128: `price_list.packs`
    "PlanOffer": "PriceList",  # D128: `price_list.plans`
    "Grant": "Wallet",  # `wallet.grants`
    "UpgradeChange": "CoachUpgrade",  # `response.coach_upgrade.changes`
    "UpgradePhrase": "CoachUpgrade",  # `response.coach_upgrade.phrases`
    "StepResult": "StepAttempt",  # `attempt.result`
    "PlanGoal": "LearningPlan",  # `learning_plan.goal`
    "PlannedUnit": "LearningPlan",  # `learning_plan.plan.units`
    "PlannedLesson": "PlannedUnit",  # `learning_plan.plan.units.lessons`
    "Assessment": "Response",  # `response.assessment`
    "ScoreInterval": "Assessment",  # `response.assessment.interval`
    "CriterionIndicator": "Assessment",  # `response.assessment.indicators`
    "Comment": "Assessment",  # `response.assessment.comments`
    "VocabularyProfile": "Assessment",  # `response.assessment.vocabulary`
}
# Collections of the technical machinery, not of the business: not drawn.
NOT_DRAWN = {
    "session": "login sessions, a mechanism like a cookie",
    "system_setting": "configuration, counters, migrations",
    "push_subscription": "a browser's push endpoint; D088 keeps it on the ERD only",
    "usability_session": "the usability test of TC2.7 (SCRUM-209): research evidence",
    "avatar": "the bytes of the photo an account uploads (D117); Account keeps its version",
    "audit_log": "who did what, a log; D110 keeps it on the ERD only",
    "run_ledger": "how a run is held, charged or released once; D110: the wallet is the business",
}


def snake(name: str) -> str:
    return re.sub(r"(?<=[a-z0-9])(?=[A-Z])", "_", name).lower()


@cache
def code_classes() -> dict[tuple[str, str], dict[str, str]]:
    """Every class in the code, by (module, name): each member and its type.

    A field's type is its annotation, a property's or a method's what it
    returns, an enum's member the empty string.
    """
    found: dict[tuple[str, str], dict[str, str]] = {}
    for path in SRC.rglob("*.py"):
        for node in ast.walk(ast.parse(path.read_text(encoding="utf-8"))):
            if not isinstance(node, ast.ClassDef):
                continue
            members: dict[str, str] = {}
            for b in node.body:
                if isinstance(b, ast.AnnAssign) and isinstance(b.target, ast.Name):
                    members[b.target.id] = ast.unparse(b.annotation)
                elif isinstance(b, ast.FunctionDef):
                    members[b.name] = ast.unparse(b.returns) if b.returns else ""
                elif isinstance(b, ast.Assign) and isinstance(b.targets[0], ast.Name):
                    members[b.targets[0].id] = ""
            found[(path.relative_to(SRC).as_posix(), node.name)] = members
    return found


def members_of(name: str) -> dict[str, str] | None:
    module = ENTITY_CLASS.get(name) or ENUM_CLASS.get(name)
    return code_classes().get((module, name))  # type: ignore[arg-type]


def kept_type(annotation: str) -> str:
    """A code annotation as the figure writes it: `tuple[str, ...]` -> `List<str>`."""
    a = annotation.replace(" | None", "").replace("'", "").strip()
    m = re.match(r"^(?:list|tuple)\[(.+?)(?:, \.\.\.)?\]$", a)
    return f"List<{m.group(1)}>" if m else a


def _kind(style: str) -> str:
    d = dict(p.split("=", 1) for p in style.split(";") if "=" in p)
    if d.get("startArrow", "").startswith("diamond") or d.get("endArrow", "").startswith("diamond"):
        return "composition" if d.get("startFill", d.get("endFill")) == "1" else "aggregation"
    if d.get("endArrow") == "block":
        return "generalization"
    if d.get("dashed") == "1":
        return "enum" if d.get("endArrow") == "open" else "dependency"
    return "association"


@cache
def page(diagram: pathlib.Path = DIAGRAM):
    """A figure: each box's rows, the enums among the boxes, the kinds of each edge."""
    cells = list(ET.parse(diagram).getroot().iter("mxCell"))
    name, enums = {}, set()
    for c in cells:
        if "swimlane" in (c.get("style") or ""):
            title = c.get("value") or ""
            name[c.get("id")] = title.split("<br>")[-1]
            if "enumeration" in title:
                enums.add(name[c.get("id")])
    rows: dict[str, list[str]] = {n: [] for n in name.values()}
    for c in cells:
        if c.get("parent") in name and c.get("vertex") == "1":
            rows[name[c.get("parent")]].append(html.unescape(c.get("value") or ""))
    edges: dict[tuple[str, str], list[str]] = {}
    for c in cells:
        if c.get("edge") == "1":
            pair = (name[c.get("source")], name[c.get("target")])
            edges.setdefault(pair, []).append(_kind(c.get("style") or ""))
    return rows, enums, edges


def drawn(diagram: pathlib.Path = DIAGRAM) -> dict[str, list[str]]:
    """Each entity drawn and the names of its attributes and operations."""
    rows, enums, _edges = page(diagram)
    return {
        box: [m.group(1) for r in lines if (m := re.match(r"[-+] (\w+)", r))]
        for box, lines in rows.items()
        if box not in enums
    }


def mismatch(diagram: pathlib.Path, entity: str, row: str) -> str | None:
    """Why this row is not kept in the code as the rules say, or None when it is."""
    rows, enums, edges = page(diagram)
    own = members_of(entity) or {}
    op = re.match(r"^\+ (\w+)\(.*\): (\w+)$", row)
    if op:
        returns = own.get(snake(op.group(1)))
        if returns is None:
            return "không có phương thức hay thuộc tính tính ra"
        return None if kept_type(returns) == op.group(2) else f"trả về {returns}"
    m = re.match(r"^- (\w+): (List<)?(\w+)>?$", row)
    if not m:
        return "dòng không đọc được"
    attribute, many, kind = m.group(1), bool(m.group(2)), m.group(3)
    field = snake(attribute)
    if kind in rows and kind not in enums:  # typed with another entity
        how = edges.get((entity, kind), [])
        if "composition" not in how:  # a reference: the code keeps the other's id
            field = (
                (field[:-1] if field.endswith("s") else field) + "_ids" if many else field + "_id"
            )
            kind = "str"
    wanted = f"List<{KEPT_AS.get(kind, kind)}>" if many else KEPT_AS.get(kind, kind)
    if field not in own:
        return f"không có `{field}`"
    return None if kept_type(own[field]) == wanted else f"`{field}: {own[field]}`, cần {wanted}"


def test_every_entity_drawn_has_its_code_class():
    assert sorted(drawn()) == sorted(ENTITY_CLASS), "sơ đồ và ENTITY_CLASS lệch nhau"
    missing = [e for e in ENTITY_CLASS if members_of(e) is None]
    assert not missing, f"không có lớp trong module đã ghi: {missing}"


@pytest.mark.parametrize("diagram", PAGES, ids=lambda p: p.name)
def test_every_attribute_drawn_is_kept_in_the_code(diagram: pathlib.Path):
    """Name, type, part or reference: each row drawn is in the code by rule."""
    rows, enums, _edges = page(diagram)
    expected = set(ENTITY_CLASS) - (HIDDEN_IN_CORE if diagram == CORE else set())
    assert set(rows) - enums == expected, "hình và ENTITY_CLASS lệch nhau"
    wrong = [
        f"{entity}: {row} ({why})"
        for entity, lines in rows.items()
        if entity not in enums
        for row in lines
        if (why := mismatch(diagram, entity, row))
    ]
    assert not wrong, "thuộc tính trên hình lệch mã:\n  " + "\n  ".join(wrong)


@pytest.mark.parametrize("diagram", PAGES, ids=lambda p: p.name)
def test_every_enum_drawn_lists_the_values_of_the_code(diagram: pathlib.Path):
    rows, enums, _edges = page(diagram)
    assert sorted(enums) == sorted(ENUM_CLASS), "hình và ENUM_CLASS lệch nhau"
    wrong = {
        e: (rows[e], names)
        for e in enums
        if (names := [n for n, t in (members_of(e) or {}).items() if t == "" and n.isupper()])
        != rows[e]
    }
    assert not wrong, f"giá trị của kiểu liệt kê trên hình khác mã: {wrong}"


def test_the_three_figures_draw_the_same_design():
    """`02_class.drawio` is the detailed page in another layout: same rows, same relations."""
    full_rows, _enums, full_edges = page(DETAILED)
    old_rows, _enums, old_edges = page(DIAGRAM)
    assert sorted(old_rows) == sorted(full_rows), "hai hình không cùng các hộp"
    differ = {b: (old_rows[b], full_rows[b]) for b in full_rows if old_rows[b] != full_rows[b]}
    assert not differ, f"Hình 2 và trang chi tiết khác dòng: {differ}"
    assert {k: sorted(v) for k, v in old_edges.items()} == {
        k: sorted(v) for k, v in full_edges.items()
    }, "Hình 2 và trang chi tiết khác quan hệ"


def test_every_business_collection_belongs_to_an_entity_drawn():
    collections = set(json.loads(SNAPSHOT.read_text(encoding="utf-8")))
    owned = set(COLLECTION.values())
    stray = sorted(collections - owned - set(NOT_DRAWN))
    assert not stray, f"collection không thuộc thực thể nào trên sơ đồ: {stray}"
    assert set(COLLECTION) | set(EMBEDDED) == set(drawn()), "thực thể chưa có collection hay gốc"
    assert all(root in drawn() for root in EMBEDDED.values())
    code = "\n".join(p.read_text(encoding="utf-8") for p in SRC.rglob("*.py"))
    unused = [c for c in owned if c not in collections and f'"{c}"' not in code]
    assert not unused, f"COLLECTION nhắc collection mã không dùng: {unused}"


def _generator_spec() -> dict[str, list[str]]:
    """Each entity of `tools/gen_class_diagram.py` and its attributes, in order."""
    import importlib.util

    spec = importlib.util.spec_from_file_location(
        "gen_class_diagram", ROOT / "tools/gen_class_diagram.py"
    )
    gen = importlib.util.module_from_spec(spec)  # type: ignore[arg-type]
    spec.loader.exec_module(gen)  # type: ignore[union-attr]
    return {
        title.split(gen.BR)[-1]: [
            m.group(1) for line in lines if (m := re.match(r"[-+] (\w+)", line))
        ]
        for _cid, title, lines in gen.CLASSES
    }


def test_every_box_drawn_matches_the_generator_spec():
    """The drawio is routed by hand, the spec is where attributes are added: they must agree.

    The diagram had drifted once: D094's lesson counters were in the spec but
    never drawn on `Wallet`, `PriceList` and `LedgerEntry`, and every other
    check passed, since they only ask that what is drawn exists in the code.
    """
    spec, boxes = _generator_spec(), drawn()
    assert sorted(spec) == sorted(boxes), "sơ đồ và bộ sinh không cùng các thực thể"
    differ = {e: (spec[e], boxes[e]) for e in spec if spec[e] != boxes[e]}
    assert not differ, f"hộp trên sơ đồ khác đặc tả trong bộ sinh: {differ}"


def _page(diagram: pathlib.Path) -> tuple[dict[str, list[str]], list[tuple[str, str, str]]]:
    """Each box's rows as drawn, and each edge as (source, target, style without ports)."""
    cells = list(ET.parse(diagram).getroot().iter("mxCell"))
    name = {
        c.get("id"): (c.get("value") or "").split("<br>")[-1]
        for c in cells
        if "swimlane" in (c.get("style") or "")
    }
    rows: dict[str, list[str]] = {}
    for c in cells:
        if c.get("parent") in name and c.get("vertex") == "1":
            rows.setdefault(name[c.get("parent")], []).append(c.get("value") or "")
    edges = []
    for c in cells:
        if c.get("edge") == "1":
            style = ";".join(
                p
                for p in (c.get("style") or "").split(";")
                if p and not p.startswith(("exit", "entry"))
            )
            edges.append((name[c.get("source")], name[c.get("target")], style))
    return rows, edges


def test_the_core_page_is_a_subset_of_the_detailed_page():
    """The report's compact page is the detailed one with less on it, nothing else.

    Both are derived from Nguyên's A4 layout by `tools/derive_class_diagram.py`.
    The core page leaves out the records in `HIDDEN_IN_CORE`, each a part of one
    class, and some rows. What it draws is on the detailed page word for word;
    no attribute it draws names a class it hides; and it draws every relation
    of the detailed page between two boxes it keeps, but one whose attribute
    it leaves out (`ScoreInterval.bandSet`, D129): a line with no attribute
    behind it would say something the boxes do not.
    """
    core_rows, core_edges = _page(CORE)
    full_rows, full_edges = _page(DETAILED)
    assert set(full_rows) - set(core_rows) == HIDDEN_IN_CORE, "trang gọn ẩn sai lớp"
    assert set(core_rows) <= set(full_rows), "trang gọn có hộp không có ở trang chi tiết"
    assert HIDDEN_IN_CORE <= set(EMBEDDED), "chỉ ẩn bản ghi là bộ phận của một lớp"
    extra = {b: [r for r in rs if r not in full_rows[b]] for b, rs in core_rows.items()}
    extra = {b: rs for b, rs in extra.items() if rs}
    assert not extra, f"trang gọn có dòng không có ở trang chi tiết: {extra}"
    dangling = {
        b: [r for r in rs if set(re.findall(r"\w+", html.unescape(r))) & HIDDEN_IN_CORE]
        for b, rs in core_rows.items()
    }
    dangling = {b: rs for b, rs in dangling.items() if rs}
    assert not dangling, f"thuộc tính trên trang gọn có kiểu là lớp đã ẩn: {dangling}"

    def typed(rows: dict, holder: str, other: str) -> bool:
        return any(other in re.findall(r"\w+", html.unescape(r)) for r in rows[holder])

    def left_out(a: str, b: str) -> bool:
        """The detailed page draws the attribute behind this line, the compact one does not."""
        on_full = typed(full_rows, a, b) or typed(full_rows, b, a)
        return on_full and not (typed(core_rows, a, b) or typed(core_rows, b, a))

    kept = [e for e in full_edges if not {e[0], e[1]} & HIDDEN_IN_CORE and not left_out(e[0], e[1])]
    assert sorted(core_edges) == sorted(kept), "trang gọn phải vẽ đủ quan hệ giữa các hộp nó giữ"


@pytest.mark.parametrize("page", [DETAILED, CORE], ids=lambda p: p.name)
def test_relationships_follow_the_rules(page: pathlib.Path):
    """Each edge is the kind its attribute says it is (D128).

    Composition: a part that lives and dies with its whole, held by the whole.
    Aggregation: the holder keeps an attribute typed with the other class, one
    object or a `List` of them; the hollow diamond is at the holder.
    Enum: an attribute typed with an enum is a dashed line with an open arrow
    at the enum, never a diamond.
    Association: only for a relation with no attribute -- none on this page.
    One edge per attribute typed with an entity; one edge per enum used.
    """
    import html

    cells = list(ET.parse(page).getroot().iter("mxCell"))
    name, enums, attrs = {}, set(), {}
    for c in cells:
        if "swimlane" in (c.get("style") or ""):
            title = c.get("value") or ""
            name[c.get("id")] = title.split("<br>")[-1]
            if "enumeration" in title:
                enums.add(name[c.get("id")])
    for c in cells:
        if c.get("parent") in name and c.get("vertex") == "1":
            attrs.setdefault(name[c.get("parent")], []).append(html.unescape(c.get("value") or ""))
    typed = re.compile(r":\s*(List<)?(\w+)>?\s*$")

    def held(owner: str, target: str) -> list[str]:
        return [a for a in attrs.get(owner, []) if (m := typed.search(a)) and m.group(2) == target]

    def kind(style: str) -> str:
        d = dict(p.split("=", 1) for p in style.split(";") if "=" in p)
        if d.get("startArrow", "").startswith("diamond") or d.get("endArrow", "").startswith(
            "diamond"
        ):
            return "composition" if d.get("startFill", d.get("endFill")) == "1" else "aggregation"
        if d.get("endArrow") == "block":
            return "generalization"
        if d.get("dashed") == "1":
            return "enum" if d.get("endArrow") == "open" else "dependency"
        return "association"

    edges: dict[tuple[str, str], list[str]] = {}
    for c in cells:
        if c.get("edge") == "1":
            pair = (name[c.get("source")], name[c.get("target")])
            edges.setdefault(pair, []).append(kind(c.get("style") or ""))
    bad = []
    for (s, t), kinds in edges.items():
        lines = held(s, t)
        if not lines:
            bad.append(f"{s}->{t}: {kinds} nhưng {s} không có thuộc tính kiểu {t}")
        for k in kinds:
            if t in enums:
                if k != "enum":
                    bad.append(f"{s}->{t}: {k}; tới kiểu liệt kê phải là nét đứt, mũi tên mở")
            elif k not in ("aggregation", "composition"):
                bad.append(
                    f"{s}->{t}: {k}; {s} giữ thuộc tính kiểu {t} thì là aggregation/composition"
                )
    for owner in attrs:
        for t in set(name.values()):
            n_attr, n_edge = len(held(owner, t)), len(edges.get((owner, t), []))
            want = (1 if n_attr else 0) if t in enums else n_attr
            if n_edge != want:
                bad.append(f"{owner}: {n_attr} thuộc tính kiểu {t}, {n_edge} đường (cần {want})")
    assert not bad, bad


@pytest.mark.parametrize("page", [DETAILED, CORE], ids=lambda p: p.name)
def test_every_line_starts_and_ends_on_its_box(page: pathlib.Path):
    """A port is a fraction of its box: outside 0..1 the line starts in empty space.

    It happened once: on the core page `ReviewItem` is shorter than on the
    detailed one, and the `ReviewItem -> Step` port fell below its box.
    """
    bad = []
    for c in ET.parse(page).getroot().iter("mxCell"):
        if c.get("edge") == "1":
            for key, value in re.findall(r"(exit[XY]|entry[XY])=([-\d.]+)", c.get("style") or ""):
                if not 0.0 <= float(value) <= 1.0:
                    bad.append(f"{c.get('id')}: {key}={value}")
    assert not bad, f"đầu đường nằm ngoài hộp: {bad}"
