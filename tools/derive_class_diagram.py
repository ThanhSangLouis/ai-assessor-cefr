"""Derive the class diagrams from Nguyên's A4 page, changing content only.

    D=docs/sdd/sources/class
    .venv/bin/python tools/derive_class_diagram.py \
        $D/detailed/02_class_a4_ngang.drawio $D/detailed/02_class_detailed.drawio
    .venv/bin/python tools/derive_class_diagram.py --level core \
        $D/detailed/02_class_a4_ngang.drawio docs/sdd/diagrams/class/02_class_core.drawio

The A4 page (`class/detailed/02_class_a4_ngang.drawio`) is the official layout and is
never edited here. Both pages keep its boxes, frames and edge waypoints, so
the report's two figures look alike; only the content changes:

  * `--level detailed` (default, Hình 2c): every business field and each
    entity's id (`orderId`, `responseId`, ...), no technical-only one
    (timestamps no rule depends on, gateway references, OTP codes, the review
    lock); business rows the code has added; two fixes (`DrillPassage.drills`,
    `Response.criterionIndicators`).
  * `--level core` (Hình 2a): the main attributes only -- the id, every
    attribute that holds a relation, the business state, the fields a rule
    depends on. It hides the fourteen small records of `HIDDEN_IN_CORE`, with
    the attributes typed by them and the lines to them.
  * Both (D110): `Order.buyer` (the code's `buyer_id`); no `AuditEntry`,
    `LedgerEntry` and their enums (technical records, kept on the ERD); a
    passage gathers `1..*` drills.
  * Both (D128): end markers set by the relationship rules -- composition (a
    part lives and dies with its whole) a filled diamond at the whole;
    aggregation (the holder keeps an attribute typed with the other class,
    one object or a List of them) a hollow diamond at the holder; an
    attribute typed with an enum a dashed line with an open arrow at the
    enum. No plain association: every line drawn has its attribute. The lock
    edge removed; two relations the code has added. `StepAttempt.overriddenBy`
    is not drawn.
  * Both (D128): a record a class keeps inside itself is a class with a box,
    a part of its holder (composition), never a `List<Map>` or a `List<str>`
    standing in for it. Nine boxes the A4 page does not have: `RunPack` and
    `PlanOffer` (parts of `PriceList`), `Grant` (of `Wallet`), `UpgradeChange`
    and `UpgradePhrase` (of `CoachUpgrade`), `StepResult` (of `StepAttempt`),
    `PlanGoal` and `PlannedUnit` (of `LearningPlan`), `PlannedLesson` (of
    `PlannedUnit`). Two relations move to the part that holds the attribute:
    `StepResult` -> `Step` (was `StepAttempt` -> `Step`) and `PlannedLesson`
    -> `Lesson` (was `LearningPlan` -> `Lesson`). `StepAttempt.override` is
    not drawn, like `overriddenBy`: nothing writes it any more.
  * Detailed (D138): `AssignedTask` and `ClassNotice`, what a class asks of its
    students and tells them, both parts of `Classroom`.
  * Both (D128): `Wallet` -> `Account` is 1 : 1. Every account has its one
    wallet; the code makes it at the account's first use of runs.

Ports keep their absolute position; a port that falls off a shrunk box moves
up and a short jog beside the box takes the line back to its old height, so
the rest of the route is untouched. `tests/test_class_diagram_in_code.py`
checks both pages against the code and the relationship rules.
"""

import copy
import html
import re
import sys
import xml.etree.ElementTree as ET

ARGS = sys.argv[1:]
LEVEL = "detailed"
if "--level" in ARGS:
    LEVEL = ARGS.pop(ARGS.index("--level") + 1)
    ARGS.remove("--level")
SRC, OUT = ARGS
# Least gap between two ports on one box side, and between two jogs beside it.
PORT_GAP, JOG_DX = 20, 12
TITLE, ROW = 46, 22

DROP = {
    "Account": ["identities", "emailCodes", "reminderSentOn", "isStaff"],
    "Achievement": ["unlockedAt"],
    "CoachUpgrade": ["createdAt"],
    "DrillPassage": ["takes", "createdAt"],
    "Lesson": ["versions", "media"],
    "Order": [
        "createdAt",
        "creditedAt",
        "checkoutRef",
        "reference",
        "settledAt",
        "events",
    ],
    "PriceList": ["changedAt"],
    # D128: the step, round, verdict and speaking time are the result's own
    # fields (D105), drawn on `StepResult`.
    "StepAttempt": ["lessonVersion", "createdAt", "step", "round", "passed", "speakingS"],
    "WordDrill": ["takes", "createdAt"],
}
# Replace one row with one or more rows, in place.
REPLACE = {
    ("DrillPassage", "words"): ["- drills: List<WordDrill>", "- words: List<str>"],
    ("Lesson", "title"): ["- title: str", "- summary: str", "- keywords: List<str>"],
    ("LessonPath", "title"): ["- title: str", "- description: str"],
    ("Order", "createdBy"): ["- buyer: Account"],
    # D114: what an order bought, the wallet's monthly plans, the plans on sale.
    ("Order", "expiresAt"): [
        "- expiresAt: datetime",
        "- orderType: str",
        "- tier: str",
        "- days: int",
    ],
    # D129: names that say what the field holds, as the code and the store keep them.
    ("Account", "dailyGoalS"): ["- dailyGoalSeconds: int"],
    ("CoachUpgrade", "upgraded"): ["- rewrittenText: str"],
    ("ReviewItem", "kind"): ["- itemType: str"],
    ("ReviewItem", "box"): ["- leitnerBox: int"],
    ("Unit", "function"): ["- communicativeFunction: str"],
    ("Wallet", "period"): ["- billingPeriod: str"],
    ("Wallet", "grants"): ["- grants: List<Grant>", "- plans: List<MonthlyPlan>"],
    # D128: a record kept inside its holder is a class of its own, never `List<str>`.
    ("CoachUpgrade", "changes"): ["- changes: List<UpgradeChange>"],
    ("CoachUpgrade", "phrases"): ["- phrases: List<UpgradePhrase>"],
    ("LearningPlan", "goal"): ["- goal: PlanGoal"],
    ("LearningPlan", "lessons"): ["- units: List<PlannedUnit>"],
    ("PriceList", "packs"): ["- packs: List<RunPack>", "- plans: List<PlanOffer>"],
    # D138: what the class asks of its students and tells them.
    ("Classroom", "archived"): [
        "- assignedTasks: List<AssignedTask>",
        "- notice: ClassNotice",
        "- archived: bool",
    ],
    ("ReviewItem", "drill"): ["- drill: WordDrill", "- step: Step"],
    ("ReviewItem", "dueDate"): ["- dueDate: date", "- done: bool"],
    ("StepAttempt", "result"): [
        "- lesson: Lesson",
        "- result: StepResult",
        "- reviewItem: ReviewItem",
    ],
}
# Step: every business field of the code class, in a reading order.
STEP_ROWS = [
    "- stepId: str", "- kind: StepKind", "- title: str", "- instruction: str", "- text: str",
    "- hintWords: List<str>", "- answers: List<str>", "- keywords: List<str>",
    "- starter: str", "- outline: List<str>",
    "- useAtLeast: int", "- minWords: int", "- prepSeconds: int", "- showSeconds: int",
    "- minSeconds: int", "- maxSeconds: int", "- rounds: List<int>", "- strictness: Strictness",
    "- modelAudio: str", "- image: str", "- tip: str",
]  # fmt: skip
# Response: what was said and by whom; its score is a part of it (`Assessment`).
RESPONSE_ROWS = [
    "- responseId: str", "- speaker: Account", "- task: Task", "- status: ResponseStatus",
    "- transcript: str", "- assessment: Assessment", "- reviews: List<Review>",
    "- upgrade: CoachUpgrade", "- configVersion: str",
]  # fmt: skip

# Relationship rules (D128). Composition stays; a holder that keeps an attribute
# typed with another class, one object or a List of them, is an aggregation
# (hollow diamond at the holder); an attribute typed with an enum is a dashed
# line with an open arrow at the enum.
# `--level core`: the main attributes of each class. The rows typed by a class
# in `HIDDEN_IN_CORE` are listed here too and left out when the page is written.
CORE_ROWS = {
    "Account": ["- accountId: str", "- email: str", "- fullName: str",
                "- role: Role", "- dailyGoalSeconds: int"],
    "Task": ["- taskId: str", "- title: str", "- promptText: str", "- topicKeywords: List<str>",
             "- band: Band"],
    "Response": ["- responseId: str", "- speaker: Account", "- task: Task",
                 "- status: ResponseStatus", "- transcript: str", "- assessment: Assessment",
                 "- reviews: List<Review>", "- upgrade: CoachUpgrade"],
    "Assessment": ["- overallScore: float", "- overallBand: Band", "- interval: ScoreInterval",
                   "- indicators: List<CriterionIndicator>", "- comments: List<Comment>",
                   "- vocabulary: VocabularyProfile"],
    "VocabularyProfile": ["- totalWords: int", "- band: Band", "- needed: int"],
    "ScoreInterval": ["- low: float", "- high: float"],
    "CriterionIndicator": ["- criterion: Criterion", "- feature: str", "- percentile: float"],
    "Comment": ["- criterion: Criterion", "- text: str"],
    "Review": ["- reviewer: Account", "- oldBand: Band", "- newBand: Band",
               "- reason: str"],
    "CoachUpgrade": ["- fromBand: Band", "- toBand: Band", "- rewrittenText: str",
                     "- changes: List<UpgradeChange>", "- phrases: List<UpgradePhrase>"],
    "Classroom": ["- classId: str", "- name: str", "- joinCode: str", "- teachers: List<Account>",
                  "- members: List<Account>", "- invited: List<Account>",
                  "- assignedTasks: List<AssignedTask>", "- notice: ClassNotice",
                  "- archived: bool"],
    "AssignedTask": ["- task: Task", "- dueOn: date"],
    "ClassNotice": ["- text: str", "- author: Account"],
    "LessonPath": ["- pathId: str", "- title: str", "- bandFrom: Band", "- bandTo: Band",
                   "- status: PathStatus", "- units: List<Unit>"],
    "Unit": ["- unitId: str", "- title: str", "- band: Band", "- criterion: Criterion",
             "- lessons: List<Lesson>"],
    "Lesson": ["- lessonId: str", "- title: str", "- band: Band", "- criterion: Criterion",
               "- passRatio: float", "- steps: List<Step>"],
    "Step": ["- stepId: str", "- kind: StepKind", "- text: str",
             "- strictness: Strictness"],
    "StepAttempt": ["- attemptId: str", "- learner: Account", "- lesson: Lesson",
                    "- result: StepResult", "- reviewItem: ReviewItem"],
    "WordDrill": ["- drillId: str", "- learner: Account", "- response: Response", "- word: str",
                  "- passed: bool"],
    "DrillPassage": ["- passageId: str", "- learner: Account", "- drills: List<WordDrill>",
                     "- text: str"],
    "ReviewItem": ["- itemId: str", "- learner: Account", "- lesson: Lesson", "- drill: WordDrill",
                   "- step: Step", "- dueDate: date", "+ isDue(today: date): bool"],
    "Achievement": ["- code: str", "- learner: Account"],
    "LearningPlan": ["- planId: str", "- owner: Account", "- goal: PlanGoal", "- audience: Role",
                     "- units: List<PlannedUnit>"],
    "Order": ["- orderId: str", "- runs: int", "- amountVnd: int", "- status: OrderStatus",
              "- buyer: Account", "- orderType: str", "- tier: str"],
    "Wallet": ["- owner: Account", "- balance: int", "- grants: List<Grant>",
               "- plans: List<MonthlyPlan>", "+ available(): int"],
    "PriceList": ["- freeRuns: float", "- packs: List<RunPack>",
                  "- plans: List<PlanOffer>"],
    "PlanOffer": ["- tier: str", "- runs: int", "- priceVnd: int", "- days: int"],
    "Grant": ["- milliRuns: int", "- source: str", "- createdAt: datetime"],
    "UpgradeChange": ["- before: str", "- after: str"],
    "UpgradePhrase": ["- phrase: str", "- meaningVi: str"],
    "StepResult": ["- step: Step", "- kind: StepKind", "- passed: bool", "- round: int"],
    "PlanGoal": ["- bandFrom: Band", "- bandTo: Band", "- wish: str"],
    "PlannedUnit": ["- title: str", "- lessons: List<PlannedLesson>"],
    "PlannedLesson": ["- lesson: Lesson", "- title: str", "- relevance: float"],
    "MonthlyPlan": ["- order: Order", "- tier: str", "- milliRuns: int",
                    "- used: int", "- endsAt: datetime", "+ left(): int"],
}  # fmt: skip
# D114: a monthly plan, a part of its wallet. Not on the A4 page: drawn below
# `Wallet` in the commerce frame, where the column is free.
MONTHLY_PLAN_ROWS = [
    "- planId: str", "- order: Order", "- tier: str", "- name: str", "- milliRuns: int",
    "- used: int", "- startsAt: datetime", "- endsAt: datetime", "+ left(): int",
]  # fmt: skip
# D128: what a price list puts on sale, each a part of it -- a pack of runs and
# a monthly plan. Not on the A4 page: `RunPack` is drawn below `PriceList`,
# `PlanOffer` beside it in the column of `Wallet`.
RUN_PACK_ROWS = ["- runs: int", "- priceVnd: int"]
PLAN_OFFER_ROWS = [
    "- tier: str", "- name: str", "- runs: int", "- priceVnd: int", "- days: int",
]  # fmt: skip
# D128: the records a class keeps inside itself, each drawn as a part of it.
# `Grant` under the commerce column of `Wallet`; the two parts of `CoachUpgrade`
# under it; `StepResult` in the free part of the learning frame's third column;
# the three parts of `LearningPlan` in a fourth column of that frame.
NEW_ROWS = {
    "Grant": ["- grantId: str", "- milliRuns: int", "- source: str", "- ref: str",
              "- createdAt: datetime"],
    "UpgradeChange": ["- before: str", "- after: str", "- whyVi: str"],
    "UpgradePhrase": ["- phrase: str", "- meaningVi: str"],
    "StepResult": ["- step: Step", "- kind: StepKind", "- passed: bool", "- measured: bool",
                   "- round: int", "- speakingS: float", "- transcript: str", "- tip: str"],
    "PlanGoal": ["- bandFrom: Band", "- bandTo: Band", "- wish: str", "- length: int",
                 "- assignedBy: str"],
    "PlannedUnit": ["- title: str", "- topic: str", "- lessons: List<PlannedLesson>"],
    "PlannedLesson": ["- lesson: Lesson", "- title: str", "- summary: str", "- fromPath: str",
                      "- steps: int", "- relevance: float", "- reasons: List<str>"],
    # The score of a response and its parts, below the assessment frame's boxes.
    "Assessment": ["- overallScore: float", "- overallBand: Band", "- interval: ScoreInterval",
                   "- indicators: List<CriterionIndicator>", "- comments: List<Comment>",
                   "- vocabulary: VocabularyProfile", "- modelScore: float",
                   "- modelBand: Band", "- modelVersion: str", "- teacherVerified: bool"],
    # D127: the words of the answer by band, behind the vocabulary ceiling.
    "VocabularyProfile": ["- wordListVersion: str", "- totalWords: int", "- band: Band",
                          "- needed: int", "- isShort: bool"],
    "ScoreInterval": ["- low: float", "- high: float", "- bandSet: List<Band>",
                      "- coverage: float"],
    "CriterionIndicator": ["- criterion: Criterion", "- feature: str", "- value: float",
                           "- percentile: float", "- higherIsBetter: bool"],
    "Comment": ["- criterion: Criterion", "- text: str", "- evidenceRefs: List<str>"],
    # D138: the parts of `Classroom`, above it in a frame that grows upwards.
    "AssignedTask": ["- assignmentId: str", "- task: Task", "- dueOn: date",
                     "- assignedAt: datetime"],
    "ClassNotice": ["- text: str", "- author: Account", "- postedAt: datetime"],
}  # fmt: skip
# An enum the A4 page does not have: how strictly a step is judged.
STRICTNESS = ["EASY", "NORMAL", "STRICT"]

# Not drawn: technical records, not business concepts. `AuditEntry` (audit_log)
# is a log of who did what; `LedgerEntry` (ledger) is how a run is held,
# charged or given back exactly once -- the business sees the wallet's balance.
# Their two enums go with them. Both stay on the ERD and in the data dictionary.
REMOVED = {"AuditEntry", "LedgerEntry", "LedgerState", "MeteredAction"}
# Multiplicity labels changed: a passage gathers many drills, the 3..5 its
# writer picks is a rule of `coach/passage.py`, not a bound of the relation.
# D128: every account has its one wallet -- a run is never taken from an
# account without one (`_ensure_wallet` before every hold, charge and top-up).
RELABEL = {
    ("DrillPassage", "WordDrill", "3..5"): "1..*",
    ("Wallet", "Account", "0..1"): "1",
}
# D128: relations of the A4 page that moved to a part of their class --
# the step of an attempt is its result's, the lessons of a plan its units'.
# The band of a response is its assessment's.
MOVED = {("StepAttempt", "Step"), ("LearningPlan", "Lesson"), ("Response", "Band")}

tree = ET.parse(SRC)
root = tree.getroot()
model_root = root.find(".//root")
cells = {c.get("id"): c for c in root.iter("mxCell")}


def text(c):
    """A cell's text: the label unescaped, HTML tags turned into spaces."""
    return re.sub(r"<[^>]+>", " ", html.unescape(html.unescape(c.get("value") or ""))).strip()


boxes = {}  # id -> name
enum_ids = set()
for cid, c in cells.items():
    if "swimlane" in (c.get("style") or ""):
        boxes[cid] = text(c).replace("«entity»", "").replace("«enumeration»", "").strip()
        if "«enumeration»" in text(c):
            enum_ids.add(cid)
by_name = {n: i for i, n in boxes.items()}

# --- classes not drawn: their boxes, rows, edges and edge labels go
gone = {bid for bid, n in boxes.items() if n in REMOVED}
gone |= {
    c.get("id")
    for c in model_root
    if c.get("edge") == "1" and (c.get("source") in gone or c.get("target") in gone)
}
for c in list(model_root):
    if c.get("id") in gone or c.get("parent") in gone:
        model_root.remove(c)
for bid in gone:
    boxes.pop(bid, None)
    cells.pop(bid, None)
by_name = {n: i for i, n in boxes.items()}


def rows_of(bid):
    rows = [c for c in model_root if c.get("parent") == bid and c.get("vertex") == "1"]
    return sorted(rows, key=lambda c: float(c.find("mxGeometry").get("y")))


def attr(c):
    m = re.match(r"[-+#~]\s*(\w+)", text(c))
    return m.group(1) if m else None


def new_row(template, value, n):
    r = copy.deepcopy(template)
    r.set("id", f"{template.get('parent')}-r{n}")
    r.set("value", html.escape(value))
    return r


# `--level core` leaves out the small records that belong to one class only.
# Hiding a class hides the attribute typed by it and every line to it, so no
# attribute on the compact page names a box that is not drawn. The detailed
# page keeps them all.
HIDDEN_IN_CORE = {
    "Grant", "RunPack", "PlanOffer",
    "UpgradeChange", "UpgradePhrase", "Comment", "CriterionIndicator", "VocabularyProfile",
    "PlanGoal", "PlannedUnit", "PlannedLesson", "StepResult",
    "AssignedTask", "ClassNotice",
}  # fmt: skip
HIDDEN = HIDDEN_IN_CORE if LEVEL == "core" else set()


def names_hidden(value):
    """Whether the row's type is a class this page does not draw."""
    m = re.match(r"[-+#~]\s*\w+\s*:\s*(?:List<)?(\w+)>?\s*$", html.unescape(value))
    return bool(m) and m.group(1) in HIDDEN


old_h = {bid: float(cells[bid].find("mxGeometry").get("height")) for bid in boxes}
serial = 0
for bid, name in boxes.items():
    rows = rows_of(bid)
    if not rows:
        continue
    template = rows[0]
    out = []
    if LEVEL == "core" and name in CORE_ROWS:
        out = [new_row(template, v, (serial := serial + 1)) for v in CORE_ROWS[name]]
    elif name == "Step":
        keep_ops = [r for r in rows if text(r).startswith("+")]
        out = [new_row(template, v, (serial := serial + 1)) for v in STEP_ROWS] + keep_ops
    elif name == "Response":
        out = [new_row(template, v, (serial := serial + 1)) for v in RESPONSE_ROWS]
    else:
        for r in rows:
            a = attr(r)
            if a in DROP.get(name, []):
                continue
            if (name, a) in REPLACE:
                for v in REPLACE[(name, a)]:
                    serial += 1
                    out.append(new_row(template, v, serial))
            else:
                out.append(r)
    # The raw label: `text` would read `List<Grant>` as an HTML tag.
    out = [r for r in out if not names_hidden(r.get("value") or "")]
    for r in rows:
        model_root.remove(r)
    insert_at = list(model_root).index(cells[bid]) + 1
    for k, r in enumerate(out):
        r.find("mxGeometry").set("y", str(TITLE + k * ROW))
        model_root.insert(insert_at + k, r)
    cells[bid].find("mxGeometry").set("height", str(TITLE + len(out) * ROW))

# --- D114: MonthlyPlan, below Wallet in the commerce frame, rows like Wallet's
wallet = by_name["Wallet"]
wg = cells[wallet].find("mxGeometry")
plan_rows = CORE_ROWS["MonthlyPlan"] if LEVEL == "core" else MONTHLY_PLAN_ROWS
plan_box = copy.deepcopy(cells[wallet])
plan_box.set("id", "MPlan")
plan_box.set("value", (cells[wallet].get("value") or "").replace("Wallet", "MonthlyPlan"))
pg = plan_box.find("mxGeometry")
# D128: `Grant`, the wallet's other part, stands between the two, a narrow box
# at the right of the column: the line to MonthlyPlan passes on its left.
# Below the lane Order -> Account runs along (y=750) on both pages.
grant_rows = CORE_ROWS["Grant"] if LEVEL == "core" else NEW_ROWS["Grant"]
grant_y = max(float(wg.get("y")) + float(wg.get("height")) + 64, 790.0)
pg.set("y", str(grant_y + TITLE + len(grant_rows) * ROW + 64))
pg.set("height", str(TITLE + len(plan_rows) * ROW))
at = list(model_root).index(cells[wallet]) + 1 + len(rows_of(wallet))
model_root.insert(at, plan_box)
row_template = rows_of(wallet)[0]
for k, v in enumerate(plan_rows):
    r = copy.deepcopy(row_template)
    r.set("id", f"MPlan-r{k}")
    r.set("parent", "MPlan")
    r.set("value", html.escape(v))
    r.find("mxGeometry").set("y", str(TITLE + k * ROW))
    model_root.insert(at + 1 + k, r)
cells["MPlan"] = plan_box
boxes["MPlan"] = "MonthlyPlan"
by_name["MonthlyPlan"] = "MPlan"
old_h["MPlan"] = float(pg.get("height"))


def add_box(bid, name, x, y, rows, width=None):
    """A box the A4 page does not have, drawn like `Wallet`."""
    box = copy.deepcopy(cells[wallet])
    box.set("id", bid)
    box.set("value", (cells[wallet].get("value") or "").replace("Wallet", name))
    rows = [v for v in rows if not names_hidden(v)]
    g = box.find("mxGeometry")
    g.set("x", str(x))
    g.set("y", str(y))
    g.set("height", str(TITLE + len(rows) * ROW))
    if width:
        g.set("width", str(width))
    at = list(model_root).index(cells["MPlan"]) + 1 + len(rows_of("MPlan"))
    model_root.insert(at, box)
    for k, v in enumerate(rows):
        r = copy.deepcopy(row_template)
        r.set("id", f"{bid}-r{k}")
        r.set("parent", bid)
        r.set("value", html.escape(v))
        r.find("mxGeometry").set("y", str(TITLE + k * ROW))
        if width:
            r.find("mxGeometry").set("width", str(width))
        model_root.insert(at + 1 + k, r)
    cells[bid] = box
    boxes[bid] = name
    by_name[name] = bid
    old_h[bid] = float(g.get("height"))


# --- D128: RunPack below PriceList; PlanOffer beside it, under MonthlyPlan
# PriceList keeps its distance below MonthlyPlan, which moved down for `Grant`:
# the line MonthlyPlan -> Order turns left above it.
price = cells[by_name["PriceList"]].find("mxGeometry")
price_y = max(float(price.get("y")), float(pg.get("y")) + 280)
price.set("y", str(price_y))
add_box(
    "RPack",
    "RunPack",
    float(price.get("x")),
    price_y + float(price.get("height")) + 64,
    RUN_PACK_ROWS,
)
add_box(
    "POffer",
    "PlanOffer",
    float(wg.get("x")),
    max(float(pg.get("y")) + float(pg.get("height")) + 64, price_y),
    CORE_ROWS["PlanOffer"] if LEVEL == "core" else PLAN_OFFER_ROWS,
)


def rows_for(name):
    return CORE_ROWS[name] if LEVEL == "core" else NEW_ROWS[name]


def box_of(name):
    g = cells[by_name[name]].find("mxGeometry")
    return tuple(float(g.get(k)) for k in ("x", "y", "width", "height"))


# --- D128: the parts of Wallet, CoachUpgrade, StepAttempt and LearningPlan
GRANT_W = 150
add_box("Grant", "Grant", float(wg.get("x")) + 230 - GRANT_W, grant_y, grant_rows, GRANT_W)
x, y, _w, h = box_of("CoachUpgrade")
add_box("UChange", "UpgradeChange", x, y + h + 64, rows_for("UpgradeChange"))
_x, y, _w, h = box_of("UpgradeChange")
add_box("UPhrase", "UpgradePhrase", x, y + h + 64, rows_for("UpgradePhrase"))
PART_X = 2780  # a fourth column of the learning frame, 310 right of the third
add_box("SResult", "StepResult", box_of("DrillPassage")[0], 1090, rows_for("StepResult"))
add_box("PGoal", "PlanGoal", PART_X, 600, rows_for("PlanGoal"))
add_box("PUnit", "PlannedUnit", PART_X, 850, rows_for("PlannedUnit"))
add_box("PLesson", "PlannedLesson", PART_X, 1040, rows_for("PlannedLesson"))
# The score of a response and its parts, in a band below the assessment frame's
# boxes: `Assessment` under Review, its interval and indicators under Criterion,
# its comments and its vocabulary profile under the parts of CoachUpgrade.
PARTS_Y = 1810
add_box("Assess", "Assessment", 1210, PARTS_Y, rows_for("Assessment"), 280)
add_box("Indic", "CriterionIndicator", 1550, 1690, rows_for("CriterionIndicator"), 180)
# On the compact page the indicators are not drawn: the interval takes their row.
INTERVAL_Y = PARTS_Y if LEVEL == "core" else 1900
add_box("Interval", "ScoreInterval", 1550, INTERVAL_Y, rows_for("ScoreInterval"), 180)
add_box("Comment", "Comment", 900, PARTS_Y, rows_for("Comment"))
add_box("Vocab", "VocabularyProfile", 900, 1970, rows_for("VocabularyProfile"))
# D138: the narrow one leaves room on its left for the line Classroom ◆ ClassNotice.
add_box("Assigned", "AssignedTask", 950, 390, rows_for("AssignedTask"), 180)
add_box("Notice", "ClassNotice", 900, 220, rows_for("ClassNotice"))


def add_enum(bid, name, x, y, values):
    """An enum the A4 page does not have, drawn like `StepKind`."""
    like = by_name["StepKind"]
    box = copy.deepcopy(cells[like])
    box.set("id", bid)
    box.set("value", (cells[like].get("value") or "").replace("StepKind", name))
    g = box.find("mxGeometry")
    g.set("x", str(x))
    g.set("y", str(y))
    g.set("height", str(TITLE + len(values) * ROW))
    model_root.append(box)
    value_row = rows_of(like)[0]
    for k, v in enumerate(values):
        r = copy.deepcopy(value_row)
        r.set("id", f"{bid}-r{k}")
        r.set("parent", bid)
        r.set("value", v)
        r.find("mxGeometry").set("y", str(TITLE + k * ROW))
        model_root.append(r)
    cells[bid] = box
    boxes[bid] = name
    by_name[name] = bid
    old_h[bid] = float(g.get("height"))
    enum_ids.add(bid)


sk = cells[by_name["StepKind"]].find("mxGeometry")
add_enum("Strict", "Strictness", float(sk.get("x")), 1700, STRICTNESS)

new_h = {bid: float(cells[bid].find("mxGeometry").get("height")) for bid in boxes}
geo = {
    bid: tuple(float(cells[bid].find("mxGeometry").get(k)) for k in ("x", "y", "width"))
    for bid in boxes
}


def style_dict(st):
    return dict(p.split("=", 1) for p in st.split(";") if "=" in p)


def style_str(d):
    return ";".join(f"{k}={v}" for k, v in d.items()) + ";"


# --- drop the relations that moved to a part (D128), with their labels
for c in list(model_root):
    if c.get("edge") == "1" and (boxes.get(c.get("source")), boxes.get(c.get("target"))) in MOVED:
        for x in [x for x in model_root if x.get("parent") == c.get("id")]:
            model_root.remove(x)
        model_root.remove(c)

# --- drop the lock edge (Response -> Account with target "0..1")
for c in list(model_root):
    if (
        c.get("edge") == "1"
        and boxes.get(c.get("source")) == "Response"
        and boxes.get(c.get("target")) == "Account"
    ):
        labels = [x for x in model_root if x.get("parent") == c.get("id")]
        if any("0..1" in (x.get("value") or "") for x in labels):
            for x in labels:
                model_root.remove(x)
            model_root.remove(c)

# --- ports: keep absolute positions; pull up a port that fell off a shrunk box
clamped = {}
# Ports that stay where they were, per box side: a port pulled up must keep
# clear of them, or its line runs right beside theirs.
staying: dict[tuple[str, float], list[float]] = {}
for c in [x for x in model_root if x.get("edge") == "1"]:
    d = style_dict(c.get("style") or "")
    for key_x, key_y, bid in (
        ("exitX", "exitY", c.get("source")),
        ("entryX", "entryY", c.get("target")),
    ):
        if bid in boxes and key_y in d:
            fx, fy = float(d[key_x]), float(d[key_y])
            if fx in (0.0, 1.0) and fy * old_h[bid] <= new_h[bid] - 12:
                staying.setdefault((bid, fx), []).append(fy * old_h[bid])


def free_offset(bid, fx, h1):
    """The lowest point on this side at least PORT_GAP from every other port."""
    taken = staying.setdefault((bid, fx), [])
    off = h1 - 14
    while off > 14 and any(abs(off - t) < PORT_GAP for t in taken):
        off -= 2
    taken.append(off)
    return off


for c in [x for x in model_root if x.get("edge") == "1"]:
    d = style_dict(c.get("style") or "")
    pts = c.find("mxGeometry").find("Array")
    plist = list(pts) if pts is not None else []
    for end, key_x, key_y, bid in (
        ("exit", "exitX", "exitY", c.get("source")),
        ("entry", "entryX", "entryY", c.get("target")),
    ):
        if bid not in boxes or key_y not in d:
            continue
        fx, fy = float(d[key_x]), float(d[key_y])
        h0, h1 = old_h[bid], new_h[bid]
        x, y, w = geo[bid]
        if fy in (0.0, 1.0) and fx not in (0.0, 1.0):
            continue  # top or bottom side: keeps its x; the segment just gets longer or shorter
        off = fy * h0
        if off > h1 - 12:
            k = clamped.setdefault((bid, fx), 0)
            clamped[(bid, fx)] += 1
            old_abs = y + off
            off = free_offset(bid, fx, h1)
            # Keep the old route: a short jog 20 points beside the box takes the
            # line from the new port back to the height it used to run at.
            side_x = x + w + 20 + JOG_DX * k if fx == 1.0 else x - 20 - JOG_DX * k
            jog = [(side_x, y + off), (side_x, old_abs)]
            if end == "entry":
                jog.reverse()
            if pts is None:
                pts = ET.SubElement(c.find("mxGeometry"), "Array", {"as": "points"})
            items = list(pts)
            for p in items:
                pts.remove(p)
            new_pts = [ET.Element("mxPoint", {"x": str(jx), "y": str(jy)}) for jx, jy in jog]
            items = new_pts + items if end == "exit" else items + new_pts
            for p in items:
                pts.append(p)
            plist = items
        d[key_y] = f"{off / h1:.4f}"
    # --- markers per the relationship rules
    if d.get("startArrow") == "diamondThin" and d.get("startFill") == "1":
        pass  # composition stays
    elif c.get("target") in enum_ids:  # an attribute typed with an enum
        d.pop("strokeWidth", None)
        d.pop("startFill", None)
        d.pop("startSize", None)
        d.update({"dashed": "1", "startArrow": "none", "endArrow": "open", "endSize": "10"})
    else:  # the holder keeps an attribute typed with the other class: aggregation
        d.pop("dashed", None)
        d.pop("strokeWidth", None)
        d.pop("endSize", None)
        d.update(
            {
                "startArrow": "diamondThin",
                "startFill": "0",
                "startSize": "14",
                "endArrow": "none",
                "endFill": "0",
            }
        )
    c.set("style", style_str(d))

# D138: Classroom's two new rows would push it out of its frame: the box moves up,
# its lines to Account stay where they are.
CLASS_UP = 0 if LEVEL == "core" else 24
room = by_name["Classroom"]
geo[room] = (geo[room][0], geo[room][1] - CLASS_UP, geo[room][2])
cells[room].find("mxGeometry").set("y", str(geo[room][1]))
for c in [x for x in model_root if x.get("source") == room]:
    d = style_dict(c.get("style"))
    d["exitY"] = f"{float(d['exitY']) + CLASS_UP / new_h[room]:.4f}"
    c.set("style", style_str(d))

for c in [x for x in model_root if x.get("edge") == "1"]:
    s_t = (boxes.get(c.get("source")), boxes.get(c.get("target")))
    for lab in [x for x in model_root if x.get("parent") == c.get("id")]:
        if (*s_t, lab.get("value")) in RELABEL:
            lab.set("value", RELABEL[(*s_t, lab.get("value"))])

# --- two new relations, routed in free space
template = next(
    x
    for x in model_root
    if x.get("edge") == "1"
    and boxes.get(x.get("source")) == "StepAttempt"
    and boxes.get(x.get("target")) == "Account"
)
tlabels = [x for x in model_root if x.get("parent") == template.get("id")]


def add_edge(eid, src, dst, exit_xy, entry_xy, points, src_mult, dst_mult, like=None):
    e = copy.deepcopy(template)
    e.set("id", eid)
    e.set("source", by_name[src])
    e.set("target", by_name[dst])
    d = style_dict(e.get("style"))
    d.update(
        {
            "exitX": f"{exit_xy[0]:.4f}",
            "exitY": f"{exit_xy[1]:.4f}",
            "entryX": f"{entry_xy[0]:.4f}",
            "entryY": f"{entry_xy[1]:.4f}",
        }
    )
    e.set("style", style_str(d))
    g = e.find("mxGeometry")
    for a in g.findall("Array"):
        g.remove(a)
    if points:
        arr = ET.SubElement(g, "Array", {"as": "points"})
        for px, py in points:
            ET.SubElement(arr, "mxPoint", {"x": str(px), "y": str(py)})
    model_root.append(e)
    if src_mult is None:  # a line to an enum carries no multiplicity
        d.pop("startFill", None)
        d.pop("startSize", None)
        d.update({"dashed": "1", "startArrow": "none", "endArrow": "open", "endSize": "10"})
        e.set("style", style_str(d))
        return
    ref = template
    if like:  # borrow the label placement of an existing edge running the same way
        ref = next(
            x
            for x in model_root
            if x.get("edge") == "1"
            and boxes.get(x.get("source")) == like[0]
            and boxes.get(x.get("target")) == like[1]
        )
    rlabels = [x for x in model_root if x.get("parent") == ref.get("id")]
    for lab, val, end in zip(
        sorted(rlabels, key=lambda x: float(x.find("mxGeometry").get("x"))),
        (src_mult, dst_mult),
        "st",
        strict=True,
    ):
        l2 = copy.deepcopy(lab)
        l2.set("id", f"{eid}-{end}")
        l2.set("parent", eid)
        l2.set("value", val)
        model_root.append(l2)


def frac_y(name, y):
    return (y - geo[by_name[name]][1]) / new_h[by_name[name]]


def frac_x(name, x):
    return (x - geo[by_name[name]][0]) / geo[by_name[name]][2]


ra, ri, st, ac = (geo[by_name[n]] for n in ("StepAttempt", "ReviewItem", "Step", "Account"))
# StepAttempt -> ReviewItem: straight up, attempt top to item bottom
add_edge(
    "n1",
    "StepAttempt",
    "ReviewItem",
    (0.78, 0.0),
    (0.78, 1.0),
    [],
    "0..*",
    "0..1",
    like=("ReviewItem", "WordDrill"),
)
# ReviewItem -> Step: item right side to the top of Step's left side; straight
# across when the two boxes overlap in height, else across above Step and down
# into its top (on the core page the item's box ends above Step's top).
y = st[1] + 20
ri_bottom = ri[1] + new_h[by_name["ReviewItem"]]
y_out, bend, entry = y, [], (0.0, (y - st[1]) / new_h[by_name["Step"]])
if y > ri_bottom - 14:
    # Into Step's top: the gutter is the lane of StepAttempt ◆ StepResult.
    y_out = ri_bottom - 16
    bend = [(st[0] + 20, y_out)]
    entry = (20 / st[2], 0.0)
add_edge(
    "n2",
    "ReviewItem",
    "Step",
    (1.0, frac_y("ReviewItem", y_out)),
    entry,
    bend,
    "0..*",
    "0..1",
    like=("ReviewItem", "Lesson"),
)
# StepAttempt -> Lesson: out of the attempt's right side at its `lesson` row, up
# the gutter left of Step, into Lesson's bottom left of the line to Step.
le = geo[by_name["Lesson"]]
y_out = ra[1] + TITLE + ROW * 2.5
y_in = le[1] + new_h[by_name["Lesson"]] + 22
add_edge(
    "n31",
    "StepAttempt",
    "Lesson",
    (1.0, frac_y("StepAttempt", y_out)),
    (20 / le[2], 1.0),
    [(le[0] - 20, y_out), (le[0] - 20, y_in), (le[0] + 20, y_in)],
    "0..*",
    "0..1",
)
# --- D114: Wallet ◆ MonthlyPlan straight down; MonthlyPlan -> Order (the order
# that bought it) out of the plan's left side at its `order` row, left to just
# right of OrderStatus, then up into Order's bottom: clear of Order -> Account,
# which leaves Order's right side.
add_edge(
    "n4",
    "Wallet",
    "MonthlyPlan",
    (0.17, 1.0),  # left of `Grant`
    (0.17, 0.0),
    [],
    "1",
    "0..*",
    like=("Response", "Review"),
)
mg = geo["MPlan"]
# The `order` row: under `planId` on the detailed page, the first on the compact one.
plan_rows = CORE_ROWS["MonthlyPlan"] if LEVEL == "core" else MONTHLY_PLAN_ROWS
y_out = mg[1] + TITLE + ROW * (plan_rows.index("- order: Order") + 0.5)
x_in = 475  # right of OrderStatus (ends at 460), left of Order's right side (490)
add_edge(
    "n5",
    "MonthlyPlan",
    "Order",
    (0.0, frac_y("MonthlyPlan", y_out)),
    (frac_x("Order", x_in), 1.0),
    [(x_in, y_out)],
    "0..1",
    "1",
)

# --- D128: PriceList ◆ RunPack straight down; PriceList ◆ PlanOffer straight
# across, at the height of the offer's title.
add_edge(
    "n6",
    "PriceList",
    "RunPack",
    (0.5, 1.0),
    (0.5, 0.0),
    [],
    "1",
    "0..*",
    like=("Response", "Review"),
)
y_offer = geo["POffer"][1] + 20
add_edge(
    "n7",
    "PriceList",
    "PlanOffer",
    (1.0, frac_y("PriceList", y_offer)),
    (0.0, frac_y("PlanOffer", y_offer)),
    [],
    "1",
    "0..*",
    like=("Response", "Review"),
)
# --- D128: the parts. Wallet ◆ Grant straight down.
gx, _gy, gw = geo["Grant"]
add_edge(
    "n8",
    "Wallet",
    "Grant",
    (frac_x("Wallet", gx + gw / 2), 1.0),
    (0.5, 0.0),
    [],
    "1",
    "0..*",
    like=("Response", "Review"),
)
# CoachUpgrade ◆ UpgradeChange straight down; ◆ UpgradePhrase down the gutter
# left of the two boxes.
add_edge(
    "n9",
    "CoachUpgrade",
    "UpgradeChange",
    (0.3, 1.0),
    (0.3, 0.0),
    [],
    "1",
    "0..*",
    like=("Response", "Review"),
)
cx, cy, _cw = geo[by_name["CoachUpgrade"]]
y_out = cy + new_h[by_name["CoachUpgrade"]] - 20
y_in = geo["UPhrase"][1] + 20
add_edge(
    "n10",
    "CoachUpgrade",
    "UpgradePhrase",
    (0.0, frac_y("CoachUpgrade", y_out)),
    (0.0, frac_y("UpgradePhrase", y_in)),
    [(cx - 18, y_out), (cx - 18, y_in)],
    "1",
    "0..*",
    like=("Response", "Review"),
)
# CoachUpgrade -> Band used to turn at y=1500, where UpgradeChange now stands:
# it turns just under CoachUpgrade instead.
for c in model_root:
    if (boxes.get(c.get("source")), boxes.get(c.get("target"))) == ("CoachUpgrade", "Band"):
        for p in c.find("mxGeometry").iter("mxPoint"):
            if p.get("y") == "1500":
                p.set("y", str(cy + new_h[by_name["CoachUpgrade"]] + 20))
# StepAttempt ◆ StepResult: out of the attempt's right side, up the gutter left
# of Lesson and Step, across between the two, up the gutter left of the result.
sx, sy, sw = geo["SResult"]
y_out = geo[by_name["StepAttempt"]][1] + 20
lane = st[1] - 46  # between Lesson's bottom and Step's top
add_edge(
    "n11",
    "StepAttempt",
    "StepResult",
    (1.0, frac_y("StepAttempt", y_out)),
    (0.0, frac_y("StepResult", sy + 30)),
    [(st[0] - 36, y_out), (st[0] - 36, lane), (sx - 30, lane), (sx - 30, sy + 30)],
    "1",
    "1",
    like=("Response", "Review"),
)
# StepResult ◇ Step: down beside StepKind, then into Step's right side.
y_in = st[1] + 40
add_edge(
    "n12",
    "StepResult",
    "Step",
    (frac_x("StepResult", sx + 15), 1.0),
    (1.0, frac_y("Step", y_in)),
    [(sx + 15, y_in)],
    "0..*",
    "1",
)
# LearningPlan ◆ PlanGoal straight across, between LessonPath and Unit;
# ◆ PlannedUnit beside it, then down the gutter left of the fourth column.
add_edge(
    "n13",
    "LearningPlan",
    "PlanGoal",
    (1.0, frac_y("LearningPlan", 690)),
    (0.0, frac_y("PlanGoal", 690)),
    [],
    "1",
    "1",
    like=("Response", "Review"),
)
y_in = geo["PUnit"][1] + 20
add_edge(
    "n14",
    "LearningPlan",
    "PlannedUnit",
    (1.0, frac_y("LearningPlan", 706)),
    (0.0, frac_y("PlannedUnit", y_in)),
    [(PART_X - 40, 706), (PART_X - 40, y_in)],
    "1",
    "0..*",
    like=("Response", "Review"),
)
add_edge(
    "n15",
    "PlannedUnit",
    "PlannedLesson",
    (0.5, 1.0),
    (0.5, 0.0),
    [],
    "1",
    "0..*",
    like=("Response", "Review"),
)
# PlannedLesson ◇ Lesson: straight across, between DrillPassage and StepResult.
add_edge(
    "n16",
    "PlannedLesson",
    "Lesson",
    (0.0, frac_y("PlannedLesson", 1058)),
    (1.0, frac_y("Lesson", 1058)),
    [],
    "0..*",
    "1",
)
# The enums the parts use. StepResult -> StepKind straight down; PlanGoal ->
# Band over the top of the frame, then down a lane of its own between the frames.
add_edge(
    "n17",
    "StepResult",
    "StepKind",
    (frac_x("StepResult", 2608), 1.0),
    (frac_x("StepKind", 2608), 0.0),
    [],
    None,
    None,
)
add_edge(
    "n18",
    "PlanGoal",
    "Band",
    (0.5, 0.0),
    (1.0, frac_y("Band", 1290)),
    [(PART_X + 115, 396), (1810, 396), (1810, 1290)],
    None,
    None,
)
# --- the score of a response. Response ◆ Assessment: out of the response's
# right side, down the gutter beside Review, into the assessment's top.
add_edge(
    "n20",
    "Response",
    "Assessment",
    (1.0, frac_y("Response", 1110)),
    (frac_x("Assessment", 1474), 0.0),
    [(1474, 1110)],
    "1",
    "0..1",
    like=("Response", "Review"),
)
# Assessment ◆ CriterionIndicator up the gutter left of it; ◆ ScoreInterval and
# ◆ Comment straight across.
add_edge(
    "n21",
    "Assessment",
    "CriterionIndicator",
    (1.0, frac_y("Assessment", 1840)),
    (0.0, frac_y("CriterionIndicator", 1730)),
    [(1520, 1840), (1520, 1730)],
    "1",
    "0..*",
    like=("Response", "Review"),
)
add_edge(
    "n22",
    "Assessment",
    "ScoreInterval",
    (1.0, frac_y("Assessment", INTERVAL_Y + 30)),
    (0.0, frac_y("ScoreInterval", INTERVAL_Y + 30)),
    [],
    "1",
    "0..1",
    like=("Response", "Review"),
)
add_edge(
    "n23",
    "Assessment",
    "Comment",
    (0.0, frac_y("Assessment", 1850)),
    (1.0, frac_y("Comment", 1850)),
    [],
    "1",
    "0..*",
    like=("Response", "Review"),
)
# Assessment ◆ VocabularyProfile: out of the assessment's left side, down the
# gutter between the two columns, into the profile's right side.
add_edge(
    "n29",
    "Assessment",
    "VocabularyProfile",
    (0.0, frac_y("Assessment", 1950)),
    (1.0, frac_y("VocabularyProfile", 2000)),
    [(1170, 1950), (1170, 2000)],
    "1",
    "0..1",
    like=("Response", "Review"),
)
# The enums they use. Assessment -> Band up beside Review, into the place the
# line Response -> Band had; ScoreInterval -> Band up the lane right of the
# frame's enums; CriterionIndicator -> Criterion straight up; Comment ->
# Criterion between Review and Assessment, then up into the enum's bottom;
# VocabularyProfile -> Band under the assessment's boxes, then up the lane
# right of the frame.
add_edge(
    "n24",
    "Assessment",
    "Band",
    (frac_x("Assessment", 1456), 0.0),
    (0.0, frac_y("Band", 1300)),
    [(1456, 1300)],
    None,
    None,
)
# D129: the compact page does not draw `bandSet`, so it has no line to `Band`.
if LEVEL != "core":
    add_edge(
        "n25",
        "ScoreInterval",
        "Band",
        (1.0, frac_y("ScoreInterval", INTERVAL_Y + 20)),
        (1.0, frac_y("Band", 1310)),
        [(1760, INTERVAL_Y + 20), (1760, 1310)],
        None,
        None,
    )
add_edge(
    "n26",
    "CriterionIndicator",
    "Criterion",
    (frac_x("CriterionIndicator", 1640), 0.0),
    (frac_x("Criterion", 1640), 1.0),
    [],
    None,
    None,
)
add_edge(
    "n27",
    "Comment",
    "Criterion",
    (frac_x("Comment", 1100), 0.0),
    (frac_x("Criterion", 1590), 1.0),
    [(1100, 1782), (1500, 1782), (1500, 1658), (1590, 1658)],
    None,
    None,
)
# Out of the profile's bottom: the box is shorter on the compact page, so a
# lane under it clears the assessment's boxes on both pages.
vocab_lane = geo[by_name["VocabularyProfile"]][1] + new_h[by_name["VocabularyProfile"]] + 24
add_edge(
    "n30",
    "VocabularyProfile",
    "Band",
    (0.5, 1.0),
    (1.0, frac_y("Band", 1350)),
    [(1015, vocab_lane), (1815, vocab_lane), (1815, 1350)],
    None,
    None,
)
# Step -> Strictness: straight across when Step reaches that low, else out of
# Step's bottom, down the column the shorter box leaves free, and across. (Not
# out of its right side: on the compact page the line to StepKind leaves there,
# at the height this one would.)
step_bottom = st[1] + new_h[by_name["Step"]]
y_strict = 1756
x_down = st[0] + 200
reaches = step_bottom - 16 >= y_strict
add_edge(
    "n28",
    "Step",
    "Strictness",
    (1.0, frac_y("Step", y_strict)) if reaches else (frac_x("Step", x_down), 1.0),
    (0.0, frac_y("Strictness", y_strict)),
    [] if reaches else [(x_down, y_strict)],
    None,
    None,
)
# --- D138: Classroom ◆ AssignedTask and ◆ ClassNotice straight up. AssignedTask ◇
# Task down the gap right of the frame; ClassNotice ◇ Account over the identity frame.
for eid, part, x_line in (("n32", "AssignedTask", 1060), ("n33", "ClassNotice", 925)):
    add_edge(
        eid,
        "Classroom",
        part,
        (frac_x("Classroom", x_line), 0.0),
        (frac_x(part, x_line), 1.0),
        [],
        "1",
        "0..*" if part == "AssignedTask" else "0..1",
        like=("Response", "Review"),
    )
y_task = geo[by_name["Task"]][1] + 20
add_edge(
    "n34",
    "AssignedTask",
    "Task",
    (1.0, 0.5),
    (1.0, frac_y("Task", y_task)),
    [(1172, geo["Assigned"][1] + new_h["Assigned"] / 2), (1172, y_task)],
    "0..*",
    "1",
)
add_edge(
    "n35",
    "ClassNotice",
    "Account",
    (1.0, 0.5),
    (0.5, 0.0),
    [(ac[0] + ac[2] / 2, geo["Notice"][1] + new_h["Notice"] / 2)],
    "0..*",
    "1",
)
for eid in (
    "n4", "n6", "n7", "n8", "n9", "n10", "n11", "n13", "n14", "n15",
    "n20", "n21", "n22", "n23", "n29", "n32", "n33",
):  # a part of its whole  # fmt: skip
    comp = next(x for x in model_root if x.get("id") == eid)
    cd = style_dict(comp.get("style"))
    cd.update(
        {"startArrow": "diamondThin", "startFill": "1", "startSize": "22", "endArrow": "none"}
    )
    cd.pop("endSize", None)
    comp.set("style", style_str(cd))

# Their multiplicities beside the line, never on a box's title.
for lid, (ox, oy) in {
    "n4-s": (12, 16), "n4-t": (12, -16), "n5-s": (-26, -12), "n5-t": (10, 18),
    "n6-s": (12, 16), "n6-t": (12, -16), "n7-s": (24, -12), "n7-t": (-16, -12),
    "n8-s": (12, 16), "n8-t": (12, -16), "n2-t": (-48, -12), "n9-s": (12, 16), "n9-t": (12, -16),
    "n10-s": (-12, -12), "n10-t": (-12, 14), "n11-s": (24, -12), "n11-t": (-12, 14),
    "n12-s": (-14, 14), "n12-t": (12, -12), "n13-s": (24, -12), "n13-t": (-16, -12),
    "n14-s": (24, 12), "n14-t": (-16, -12), "n15-s": (12, 16), "n15-t": (12, -16),
    "n16-s": (-22, -12), "n16-t": (14, -12),
    "n20-s": (24, -12), "n20-t": (12, -16), "n21-s": (24, -12), "n21-t": (-16, -12),
    "n22-s": (24, -12), "n22-t": (-16, -12), "n23-s": (-24, -12), "n23-t": (16, -12),
    "n29-s": (-14, -12), "n29-t": (20, -12), "n31-s": (22, 12), "n31-t": (-16, 12),
    "n32-s": (12, -16), "n32-t": (14, 14), "n33-s": (-12, -16), "n33-t": (14, 14),
    "n34-s": (16, -12), "n34-t": (12, -12), "n35-s": (22, -12), "n35-t": (12, -14),
}.items():  # fmt: skip
    lab = next(x for x in model_root if x.get("id") == lid)
    lab.find("mxGeometry").find("mxPoint").attrib.update({"x": str(ox), "y": str(oy)})

# LessonPath ◆ Unit: its two multiplicities keep close to the boxes, clear of
# the two lines LearningPlan sends across between them.
e = next(
    x
    for x in model_root
    if (boxes.get(x.get("source")), boxes.get(x.get("target"))) == ("LessonPath", "Unit")
)
for lab in [x for x in model_root if x.get("parent") == e.get("id")]:
    g = lab.find("mxGeometry")
    g.find("mxPoint").attrib.update(
        {"x": "12", "y": "12"} if float(g.get("x")) < 0 else {"x": "14", "y": "-11"}
    )

# Review -> Account: its multiplicity at the review moves right, under the
# line: the two lines to Assessment now run down beside Review.
e = next(
    x
    for x in model_root
    if (boxes.get(x.get("source")), boxes.get(x.get("target"))) == ("Review", "Account")
)
for lab in [x for x in model_root if x.get("parent") == e.get("id")]:
    g = lab.find("mxGeometry")
    if float(g.get("x")) < 0:
        g.find("mxPoint").attrib.update({"x": "62", "y": "12"})

# --- the compact page: take out the hidden records with their lines
hidden_ids = {bid for bid, name in boxes.items() if name in HIDDEN}
for c in list(model_root):
    if c.get("edge") == "1" and {c.get("source"), c.get("target")} & hidden_ids:
        for x in [x for x in model_root if x.get("parent") == c.get("id")]:
            model_root.remove(x)
        model_root.remove(c)
for c in list(model_root):
    if c.get("id") in hidden_ids or c.get("parent") in hidden_ids:
        model_root.remove(c)
for bid in hidden_ids:
    by_name.pop(boxes.pop(bid))

# --- frames grow to hold the tallest box, and sideways for the new gutters
# and the fourth column of the learning frame (the plan's parts, detailed page)
bottom = max(geo[b][1] + new_h[b] for b in boxes)
if "VocabularyProfile" in by_name:
    bottom = max(bottom, vocab_lane)
bottom += 40
WIDER = {"zone-assessment": (-16, 16), "zone-learning": (0, 0 if LEVEL == "core" else 310)}
for c in model_root:
    if (c.get("id") or "").startswith("zone-"):
        g = c.find("mxGeometry")
        dx, dw = WIDER.get(c.get("id"), (0, 0))
        g.set("x", str(float(g.get("x")) + dx))
        g.set("width", str(float(g.get("width")) + dw))
        y0, h0 = float(g.get("y")), float(g.get("height"))
        if c.get("id") == "zone-classroom" and LEVEL != "core":  # D138: room for its two parts
            g.set("y", "175")
            g.set("height", str(y0 + h0 - 175))
        if y0 + h0 < bottom and y0 + h0 > 1700:
            g.set("height", str(bottom - y0))

        if c.get("id") == "zone-commerce":
            c.set("value", "Thương mại: ví lượt, gói tháng, đơn mua")

for d in root.iter("diagram"):
    d.set("name", "So do lop gon" if LEVEL == "core" else "So do lop chi tiet")
tree.write(OUT, encoding="utf-8", xml_declaration=False)
print(
    "written",
    OUT,
    "| rows:",
    sum(1 for c in model_root if c.get("parent") in boxes and c.get("vertex") == "1"),
    "| edges:",
    sum(1 for c in model_root if c.get("edge") == "1"),
)
