"""D129: stored fields and collections named for what they hold.

Migrations 28 to 30 run here on documents shaped as schema 27 kept them (the
shapes are copied from a store the release before wrote), under the indexes of
that schema:

* 28 drops what nothing reads and writes a teacher's correction of an attempt
  into the attempt's result;
* 29 renames keys and keeps every value, and moves the indexes with them;
* 30 moves each collection to its new name, document for document, and keeps
  the settings of the store (the signing secrets among them).

Each migration runs twice: the second run changes nothing.
"""

from __future__ import annotations

import copy

import pytest
from test_lessons_integration import account_id, login_as
from test_metering import metered  # noqa: F401 - the fixture of the metered application

from aicefr.config import get_settings
from aicefr.contracts import Response, ResponseStatus
from aicefr.storage.db import database
from aicefr.storage.migrations import LATEST, MIGRATIONS, migrate

pytestmark = pytest.mark.integration

M28, M29, M30 = MIGRATIONS[27], MIGRATIONS[28], MIGRATIONS[29]

RESPONSE = {
    "response_id": "e57813c60bfc",
    "account_id": "f07669395f93",
    "task_id": "P3",
    "status": "COMPLETED",
    "audio_path": "uploads/e57813c60bfc.mp4",
    "asr": {"text": "There has been a lot of talk", "engine": "whisper-mlx", "language": "en"},
    "qc": {"duration_ms": 90961, "snr_db": 44.4, "qc_status": "PASS", "reasons": []},
    "assessment": {
        "overall_0_6": 5.17,
        "overall_band": "C1",
        "calibration_version": "oofq90_fusion_resp_v4",
        "windows": [
            {"index": 0, "start_s": 0.0, "end_s": 45.48, "overall_0_6": 5.22, "band": "C1"},
            {"index": 1, "start_s": 45.48, "end_s": 90.96, "overall_0_6": 5.12, "band": "C1"},
        ],
        "window_spread": 0.1,
        "weakest_criteria": [],
        "is_calibrated": True,
        "indicators": [],
        "interval": None,
    },
    "coach_upgrade": {
        "from_band": "B1",
        "to_band": "B2",
        "upgraded": "In my view, online learning works.",
        "changes": [{"from": "but sometimes", "to": "However,", "why_vi": "Từ nối mạch lạc hơn."}],
        "phrases": [{"phrase": "On balance", "meaning_vi": "cân nhắc mọi mặt"}],
        "created_at": "2026-10-30T09:05:00+00:00",
    },
    "reviews": [
        {
            "reviewer_id": "0bf8ca6d382a",
            "old_score": 5.17,
            "new_score": None,
            "old_band": "C1",
            "new_band": "C1",
            "reason": "Đã nghe lại cả bài, điểm giữ nguyên.",
            "created_at": "2026-12-06T14:22:32+00:00",
            "review_id": 1,
        }
    ],
    "created_at": "2026-12-06T14:20:49+00:00",
}
ORDER = {
    "order_id": "DL261107BC18BA",
    "runs": 10,
    "amount_vnd": 19000,
    "status": "failed",
    "kind": "runs",
    "created_at": "2026-11-07T06:01:17+00:00",
    "expires_at": "2026-11-07T06:16:17+00:00",
    "credited_at": None,
    "checkout_ref": "pl-9f1c",
    "reference": "FT26311",
    "settled_at": "2026-11-07T06:01:18+00:00",
    "buyer_id": "e6f84d1a6402",
    "events": [
        {
            "kind": "created",
            "fingerprint": '{"amount": 19000, "kind": "runs", "runs": 10}',
            "detail": {"amount": 19000, "runs": 10, "kind": "runs"},
            "created_at": "2026-11-07T06:01:17+00:00",
            "repeats": 0,
            "last_at": None,
        },
        {
            "kind": "checkout",
            "fingerprint": '{"code": "403", "outcome": "failed"}',
            "detail": {"outcome": "failed", "code": "403", "reference": "", "applied": True},
            "created_at": "2026-11-07T06:01:18+00:00",
            "repeats": 0,
            "last_at": None,
        },
    ],
}
WALLET = {
    "user_ref": "504a78b97b6a",
    "balance": 20000,
    "free_used": 1000,
    "period": "2026-11",
    "grants": [
        {
            "grant_id": "8caf6148245b4e41",
            "units": 10000,
            "source": "order",
            "ref": "DL-1",
            "by": None,
            "created_at": "2026-11-07T06:04:13+00:00",
        },
        {
            "grant_id": "db552656b0264fc4",
            "units": 10000,
            "source": "order",
            "ref": "DL-2",
            "by": None,
            "created_at": "2026-11-07T09:39:24+00:00",
        },
    ],
    "plans": [
        {
            "plan_id": "91a9dbaf97f7",
            "order_id": "GT-1",
            "tier": "plus",
            "name": "Plus",
            "units": 60000,
            "used": 0,
            "starts_at": "2026-12-06T14:22:37+00:00",
            "ends_at": "2027-01-05T14:22:37+00:00",
            "upgrades": [],
        }
    ],
}
# What a lesson was charged under: an id of the ledger row, not a credential.
CHARGE = "lesson-261116cac98f8967787f8b"

LEDGER = {
    "entry_id": "2a2d12373f814590",
    "user_ref": "d615e1155871",
    "action": "lesson",
    "key": CHARGE,
    "from_free": 0,
    "from_wallet": 0,
    "charged": 0,
    "state": "charged",
    "period": "2026-11",
    "created_at": "2026-11-16T11:22:00+00:00",
    "settled_at": "2026-11-16T11:22:00+00:00",
    "day": "2026-11-16",
    "free_slot": True,
    "included": None,
}
REVIEW_ITEM = {
    "item_id": "r499982e78b",
    "account_id": "f07669395f93",
    "kind": "word",
    "lesson_id": "lesson-pr-flu-a1",
    "step_id": "lesson-pr-flu-a1-starter-1",
    "word": "sport",
    "box": 1,
    "due_date": "2026-12-07",
    "done": 0,
    "created_at": "2026-12-06T14:22:34+00:00",
    "drill_id": None,
}
CLASSROOM = {
    "class_id": "lop-0d4fb004fb",
    "name": "Lớp thử D109",
    "created_at": "2026-11-16T16:19:55+00:00",
    "teacher_ids": ["ffcc647b9f4a"],
    "archived": False,
    "members": ["a0a8aae761ad", "46fce94f572a"],
    "invited": ["d615e1155871"],
    "join_code": "DZQFE2",
}


def _unit(unit_id: str, title: str, function: str, band: str) -> dict:
    return {
        "unit_id": unit_id,
        "title": title,
        "function": function,
        "band": band,
        "criterion": None,
        "topic": "daily_life",
    }


PATH = {
    "path_id": "path-sample",
    "title": "Nói tiếng Anh A1 → C2",
    "description": "Sáu bậc từ Làm quen tới Thành thạo",
    "band_from": "A1",
    "band_to": "C2",
    "status": "published",
    "created_at": "2026-10-29T15:23:19+00:00",
    "units": [
        _unit("unit-a1-basics", "Làm quen", "Giới thiệu bản thân", "A1"),
        _unit("unit-a2-town", "Khu phố", "Tả nơi ở", "A2"),
    ],
}
# A teacher's own path: the sample one is laid out again by its seed at every start.
TEACHER_PATH = {
    **PATH,
    "path_id": "path-7c1e09",
    "title": "Lộ trình lớp 12A",
    "units": [_unit("unit-7c1e-1", "Trường lớp", "Kể về trường", "A2")],
}
LESSON = {
    "lesson_id": "lesson-pr-flu-a1",
    "draft": {"lesson_id": "lesson-pr-flu-a1", "title": "Giới thiệu bản thân thật", "band": "A1"},
    "versions": [
        {
            "version": 1,
            "lesson": {"lesson_id": "lesson-pr-flu-a1", "title": "Giới thiệu", "steps": []},
        }
    ],
}


def _task(task_id: str, active: int, title: str, **more) -> dict:
    return {
        "task_id": task_id,
        "active": active,
        "band": None,
        "max_seconds": 300,
        "min_seconds": 120,
        "prompt_text": "Hãy trình bày trong 2–5 phút.",
        "prompt_version": "v1",
        "title": title,
        "topic_keywords": "",
        **more,
    }


TASKS = [
    _task("P3", 1, "Nói theo chủ đề", band="B1"),
    # Retired once (D076), then brought back by a teacher.
    _task("P5", 1, "Thuyết trình ngắn", retired="D076"),
    _task("T-OLD", 0, "Đề giảng viên đã tắt"),
]
PLAN = {
    "plan_id": "lp4143161b59",
    "account_id": "d615e1155871",
    "goal": {"band_from": "A1", "band_to": "C2", "path_id": "path-sample", "path_title": "Nói"},
    "plan": {"units": [], "warnings": [], "candidates": 12, "order_model": {"name": "v1"}},
    "active": 1,
}
SETTINGS = [
    {"key": "identity.secret.session_token", "value": "old-signing-secret", "updated_by": None},
    {"key": "pricing.free_runs", "value": 3, "updated_by": "admin"},
]


def _result(**more) -> dict:
    return {
        "step_id": "lesson-a2-neighborhood-r",
        "kind": "repeat",
        "passed": True,
        "measured": True,
        "words": [
            {"index": 0, "text": "I", "status": "heard"},
            {"index": 8, "text": "friendly", "status": "missed"},
        ],
        "rules_version": "step-v1",
        **more,
    }


ATTEMPTS = [
    {  # corrected by a teacher before SCRUM-182 took the feature away
        "attempt_id": "a2612075fb5ed46",
        "account_id": "d79fa743bc65",
        "lesson_id": "lesson-a2-neighborhood",
        "result": _result(),
        "created_at": "2026-12-07T04:35:13+00:00",
        "override": {"words": {"8": "heard"}, "note": "Cô nghe rõ từ friendly.", "passed": False},
        "overridden_by": "ee98a9a08d9e",
        "overridden_at": "2026-12-07T04:35:25+00:00",
    },
    {  # as every other attempt is kept
        "attempt_id": "a261116f653728a",
        "account_id": "d615e1155871",
        "lesson_id": "lesson-pr-flu-a1",
        "result": _result(teacher_reviewed=False, teacher_note=""),
        "created_at": "2026-11-16T11:22:00+00:00",
        "override": None,
        "overridden_by": None,
        "overridden_at": None,
    },
]


def _index(db, collection: str, keys: tuple[str, ...], unique: bool = False) -> None:
    name = ("u_" if unique else "i_") + "_".join(keys)
    db[collection].create_index([(k, 1) for k in keys], unique=unique, name=name)


@pytest.fixture
def old():
    """A store holding what schema 27 held, under that schema's indexes."""
    target = get_settings().store("core")
    db = database(target)
    for name in db.list_collection_names():
        db.drop_collection(name)
    rows = {
        "response": [RESPONSE],
        "account": [{"account_id": "d615e1155871", "role": "student", "daily_goal_s": 180}],
        "classroom": [CLASSROOM],
        "order": [ORDER],
        "wallet": [WALLET],
        "ledger": [LEDGER],
        "review_item": [REVIEW_ITEM],
        "path": [PATH, TEACHER_PATH],
        "lesson": [LESSON],
        "attempt": ATTEMPTS,
        "task": TASKS,
        "learning_plan": [PLAN],
        "system": SETTINGS,
    }
    for collection, documents in rows.items():
        db[collection].insert_many(copy.deepcopy(documents))
    _index(db, "response", ("reviews.created_at",))
    _index(db, "classroom", ("members",))
    _index(db, "classroom", ("invited",))
    _index(db, "order", ("checkout_ref",))
    _index(db, "wallet", ("user_ref",), unique=True)
    _index(db, "ledger", ("user_ref", "created_at"))
    _index(db, "ledger", ("key", "action"), unique=True)
    _index(db, "review_item", ("account_id", "kind", "lesson_id", "step_id", "word"), unique=True)
    _index(db, "system", ("key",), unique=True)
    return db, target


def _twice(migration, db, target) -> None:
    migration.apply(db, target)
    before = _dump(db)
    migration.apply(db, target)
    assert _dump(db) == before, "the second run changed something"


def _dump(db) -> dict:
    return {
        name: sorted(
            (repr(sorted(d.items(), key=str)) for d in db[name].find({}, {"_id": 0})),
        )
        for name in sorted(db.list_collection_names())
        if name != "schema_migrations"
    }


def _one(db, collection: str, **where) -> dict:
    found = db[collection].find_one(where, {"_id": 0})
    assert found is not None, f"no {collection} {where}"
    return found


def test_migration_28_writes_a_teachers_correction_into_the_result(old):
    db, target = old
    _twice(M28, db, target)
    fixed = _one(db, "attempt", attempt_id="a2612075fb5ed46")
    assert not {"override", "overridden_by", "overridden_at"} & set(fixed)
    assert fixed["result"]["passed"] is False
    assert fixed["result"]["teacher_reviewed"] is True
    assert fixed["result"]["teacher_note"] == "Cô nghe rõ từ friendly."
    words = {w["index"]: w for w in fixed["result"]["words"]}
    assert words[8] == {"index": 8, "text": "friendly", "status": "missed", "teacher": "heard"}
    assert words[0] == {"index": 0, "text": "I", "status": "heard"}
    plain = _one(db, "attempt", attempt_id="a261116f653728a")
    assert not {"override", "overridden_by", "overridden_at"} & set(plain)
    assert plain["result"] == _result()


def test_migration_28_drops_what_nothing_reads(old):
    db, target = old
    _twice(M28, db, target)
    assessment = _one(db, "response")["assessment"]
    assert not {"is_calibrated", "weakest_criteria", "window_spread"} & set(assessment)
    assert assessment["calibration_version"] == "oofq90_fusion_resp_v4"
    lesson = _one(db, "lesson")
    assert lesson["lesson_id"] == "lesson-pr-flu-a1"
    assert lesson["draft"] == {"title": "Giới thiệu bản thân thật", "band": "A1"}
    assert lesson["versions"] == [{"version": 1, "lesson": {"title": "Giới thiệu", "steps": []}}]
    plan = _one(db, "learning_plan")
    assert plan["plan"] == {"units": [], "warnings": []}
    assert plan["goal"] == {"band_from": "A1", "band_to": "C2", "path_id": "path-sample"}
    assert not any("retired" in t for t in db["task"].find())
    # The long talk was retired once: remembered as a setting, beside the old ones.
    kept = {s["key"]: s["value"] for s in db["system_setting"].find()}
    assert kept["task.long_talk_retired"] == "D076"
    assert kept["identity.secret.session_token"] == "old-signing-secret"


def test_migration_29_renames_keys_and_keeps_values(old):
    db, target = old
    M28.apply(db, target)
    _twice(M29, db, target)

    response = _one(db, "response")
    assert response["speech_recognition"] == RESPONSE["asr"]
    assert response["audio_quality"] == RESPONSE["qc"]
    assert response["audio_key"] == "uploads/e57813c60bfc.mp4"
    assert not {"asr", "qc", "audio_path"} & set(response)
    assert response["assessment"]["overall_score"] == 5.17
    assert [w["overall_score"] for w in response["assessment"]["windows"]] == [5.22, 5.12]
    assert "overall_0_6" not in repr(response)
    upgrade = response["coach_upgrade"]
    assert upgrade["rewritten_text"] == "In my view, online learning works."
    assert "upgraded" not in upgrade and upgrade["changes"] == RESPONSE["coach_upgrade"]["changes"]
    (review,) = response["reviews"]
    assert review["decided_at"] == "2026-12-06T14:22:32+00:00" and "created_at" not in review
    assert response["created_at"] == RESPONSE["created_at"]  # the response's own date stays

    assert _one(db, "account")["daily_goal_seconds"] == 180
    room = _one(db, "classroom")
    assert room["member_ids"] == CLASSROOM["members"] and room["invited_ids"] == ["d615e1155871"]
    assert not {"members", "invited"} & set(room)

    order = _one(db, "order")
    assert order["order_type"] == "runs"
    assert order["bank_transaction_code"] == "FT26311"
    assert order["gateway_checkout_id"] == "pl-9f1c"
    assert order["runs_credited_at"] is None and order["settled_at"] == ORDER["settled_at"]
    assert not {"kind", "reference", "checkout_ref", "credited_at"} & set(order)
    assert [e["event_type"] for e in order["events"]] == ["created", "checkout"]
    assert order["events"][0]["detail"] == {"amount": 19000, "runs": 10, "order_type": "runs"}
    # What the gateway said is kept under its own word.
    assert order["events"][1]["detail"]["reference"] == ""
    assert order["events"][0]["fingerprint"] == ORDER["events"][0]["fingerprint"]

    wallet = _one(db, "wallet")
    assert wallet["account_id"] == "504a78b97b6a" and wallet["billing_period"] == "2026-11"
    assert [g["milli_runs"] for g in wallet["grants"]] == [10000, 10000]
    assert wallet["plans"][0]["milli_runs"] == 60000 and wallet["plans"][0]["used"] == 0
    assert "units" not in repr(wallet) and wallet["balance"] == 20000

    entry = _one(db, "ledger")
    assert entry == {
        "entry_id": "2a2d12373f814590",
        "account_id": "d615e1155871",
        "action": "lesson",
        "charge_key": CHARGE,
        "from_free": 0,
        "from_wallet": 0,
        "charged": 0,
        "state": "charged",
        "billing_period": "2026-11",
        "created_at": "2026-11-16T11:22:00+00:00",
        "settled_at": "2026-11-16T11:22:00+00:00",
        "lesson_day": "2026-11-16",
        "used_free_lesson": True,
        "covered_by_run": None,
    }
    item = _one(db, "review_item")
    assert item["item_type"] == "word" and item["leitner_box"] == 1
    assert not {"kind", "box"} & set(item)
    units = _one(db, "path", path_id="path-sample")["units"]
    assert [u["communicative_function"] for u in units] == ["Giới thiệu bản thân", "Tả nơi ở"]
    assert not any("function" in u for u in units)
    assert {t["task_id"]: t["active"] for t in db["task"].find()} == {
        "P3": True,
        "P5": True,
        "T-OLD": False,
    }


def test_migration_29_moves_the_indexes_with_the_fields(old):
    db, target = old
    M28.apply(db, target)
    _twice(M29, db, target)
    names = {
        c: set(db[c].index_information()) for c in ("response", "classroom", "order", "wallet")
    }
    assert "i_reviews.decided_at" in names["response"]
    assert "i_reviews.created_at" not in names["response"]
    assert {"i_member_ids", "i_invited_ids"} <= names["classroom"]
    assert not {"i_members", "i_invited"} & names["classroom"]
    assert "i_gateway_checkout_id" in names["order"] and "i_checkout_ref" not in names["order"]
    assert "u_account_id" in names["wallet"] and "u_user_ref" not in names["wallet"]
    assert db["wallet"].index_information()["u_account_id"].get("unique") is True


def test_migration_30_moves_every_document_to_the_new_collection(old):
    db, target = old
    db["attempt"].create_index([("attempt_id", 1)], unique=True, name="u_attempt_id")
    counts = {
        new: db[old_name].count_documents({})
        for old_name, new in (
            ("path", "lesson_path"),
            ("attempt", "step_attempt"),
            ("task", "speaking_task"),
            ("ledger", "run_ledger"),
            ("review_item", "practice_item"),
        )
    }
    M28.apply(db, target)
    M29.apply(db, target)
    before = {
        name: list(db[name].find({}, {"_id": 0}).sort(key, 1))
        for name, key in (
            ("path", "path_id"),
            ("attempt", "attempt_id"),
            ("task", "task_id"),
            ("ledger", "entry_id"),
            ("review_item", "item_id"),
        )
    }
    _twice(M30, db, target)
    left = set(db.list_collection_names())
    assert not {"path", "attempt", "task", "ledger", "review_item", "system"} & left
    assert {n: db[n].count_documents({}) for n in counts} == counts
    for (old_name, key), new in zip(
        (
            ("path", "path_id"),
            ("attempt", "attempt_id"),
            ("task", "task_id"),
            ("ledger", "entry_id"),
            ("review_item", "item_id"),
        ),
        counts,
        strict=True,
    ):
        assert list(db[new].find({}, {"_id": 0}).sort(key, 1)) == before[old_name]
    assert set(db["run_ledger"].index_information()) >= {
        "u_entry_id",
        "u_charge_key_action",
        "i_account_id_created_at",
        "i_state_created_at",
    }
    assert (
        "u_account_id_item_type_lesson_id_step_id_word" in db["practice_item"].index_information()
    )
    assert {"u_attempt_id", "i_account_id_lesson_id"} <= set(db["step_attempt"].index_information())
    assert "u_path_id" in db["lesson_path"].index_information()
    assert "u_task_id" in db["speaking_task"].index_information()


def test_migration_30_keeps_the_settings_of_the_store(old):
    """The signing secrets live there: a new one would sign every session out."""
    db, target = old
    M28.apply(db, target)
    M29.apply(db, target)
    _twice(M30, db, target)
    kept = {s["key"]: s["value"] for s in db["system_setting"].find()}
    assert kept["identity.secret.session_token"] == "old-signing-secret"
    assert kept["pricing.free_runs"] == 3
    assert db["system_setting"].count_documents({"key": "identity.secret.session_token"}) == 1
    assert "system" not in db.list_collection_names()
    assert db["system_setting"].index_information()["u_key"].get("unique") is True


def test_a_process_of_the_release_before_cannot_replace_a_setting(old):
    """Still running while the services are replaced, it finds no `system` and fills it anew."""
    from aicefr.storage.db import ensure_system, get_setting

    db, target = old
    for migration in (M28, M29, M30):
        migration.apply(db, target)
    db["system"].insert_many(
        [
            {"key": "identity.secret.session_token", "value": "made-anew-by-the-old-process"},
            {"key": "coach_usage.2026-12-10", "value": 1},
        ]
    )
    ensure_system(db)  # as every repository of this release does when it opens
    assert get_setting(db, "identity.secret.session_token") == "old-signing-secret"
    assert get_setting(db, "coach_usage.2026-12-10") == 1  # not known before: taken
    assert "system" not in db.list_collection_names()


def test_migration_30_puts_the_old_document_over_a_newly_seeded_one(old):
    """A repository of this release opened first: it made the collection and its sample."""
    db, target = old
    M28.apply(db, target)
    M29.apply(db, target)
    db["lesson_path"].insert_one({"path_id": "path-sample", "title": "seeded again", "units": []})
    db["speaking_task"].insert_one({"task_id": "P5", "active": False, "title": "seeded again"})
    db["speaking_task"].insert_one(
        {"task_id": "P9", "active": True, "title": "new in this release"}
    )
    _twice(M30, db, target)
    path = _one(db, "lesson_path", path_id="path-sample")
    assert path["title"] == "Nói tiếng Anh A1 → C2" and len(path["units"]) == 2
    assert db["lesson_path"].count_documents({}) == 2
    tasks = {t["task_id"]: t for t in db["speaking_task"].find({}, {"_id": 0})}
    assert set(tasks) == {"P3", "P5", "P9", "T-OLD"}
    assert tasks["P5"]["active"] is True and tasks["P5"]["title"] == "Thuyết trình ngắn"


def test_the_application_reads_a_store_migrated_from_schema_27(old):
    """The repositories of this release find, under the new names, what the old ones wrote."""
    from aicefr.storage.classroom_repository import ClassroomRepository
    from aicefr.storage.lesson_repository import LessonRepository
    from aicefr.storage.metering_repository import MeteringRepository
    from aicefr.storage.task_repository import TaskRepository

    db, target = old
    db["schema_migrations"].insert_many(
        [
            {"version": m.version, "name": m.name, "applied_at": "2026-12-01"}
            for m in MIGRATIONS[:27]
        ]
    )
    assert migrate(target) == [28, 29, 30, 31]
    assert max(d["version"] for d in db["schema_migrations"].find()) == LATEST

    metering = MeteringRepository(target)
    assert metering.wallet("504a78b97b6a") == 20000
    wallet = metering._wallet("504a78b97b6a")
    assert wallet.owner_id == "504a78b97b6a" and wallet.billing_period == "2026-11"
    assert [g.milli_runs for g in wallet.grants] == [10000, 10000]
    assert [p.milli_runs for p in wallet.plans] == [60000]

    # The long talk a teacher brought back stays offered: it is not retired again.
    tasks = TaskRepository(target)
    offered = {t.task_id for t in tasks.list_active()}
    assert {"P3", "P5"} <= offered and "T-OLD" not in offered
    assert tasks.get("T-OLD").title == "Đề giảng viên đã tắt"
    rooms = ClassroomRepository(target)
    assert [m["account_id"] for m in rooms.members("lop-0d4fb004fb")] == CLASSROOM["members"]
    assert rooms.invited_of("lop-0d4fb004fb") == ["d615e1155871"]
    lessons = LessonRepository(target)
    assert lessons.path("path-7c1e09")["title"] == "Lộ trình lớp 12A"
    (unit,) = lessons._path("path-7c1e09").units
    assert (unit.unit_id, unit.communicative_function) == ("unit-7c1e-1", "Kể về trường")
    # The sample path keeps the two units people saw, each with its own text.
    sample = {u.unit_id: u for u in lessons._path("path-sample").units}
    assert sample["unit-a2-town"].communicative_function == "Tả nơi ở"


def _scored(rid: str) -> dict:
    """A worker's report as it crosses the bus."""
    from aicefr.contracts import AnalysisWindow, Assessment, Band, QcResult, Transcript, Word

    report = Response(
        response_id=rid,
        status=ResponseStatus.COMPLETED,
        config_version="v1",
        audio_quality=QcResult(
            duration_ms=42000,
            sample_rate_hz=16000,
            channels=1,
            silence_ratio=0.1,
            clipping_ratio=0.0,
            snr_db=30.0,
            qc_status="PASS",
            qc_config_version="qc-v1",
        ),
        speech_recognition=Transcript(
            text="i think online learning is flexible",
            words=[Word(text="i", start_s=0.0, end_s=0.2, prob=0.9)],
            engine="whisper-mlx",
            model_version="large-v3-turbo",
        ),
        assessment=Assessment(
            overall_score=4.25,
            overall_band=Band.B2,
            model_version="ridge_resp_v1",
            windows=[
                AnalysisWindow(index=0, start_s=0.0, end_s=21.0, overall_score=4.0, band=Band.B2),
                AnalysisWindow(index=1, start_s=21.0, end_s=42.0, overall_score=4.5, band=Band.B2),
            ],
        ),
    )
    return report.model_dump(mode="json")


def _as_the_release_before(wire: dict) -> dict:
    """The same report under the names a worker used before D129."""
    old = dict(wire)
    old["asr"], old["qc"] = old.pop("speech_recognition"), old.pop("audio_quality")
    assessment = dict(old["assessment"])
    assessment["overall_0_6"] = assessment.pop("overall_score")
    assessment["windows"] = [
        {("overall_0_6" if k == "overall_score" else k): v for k, v in w.items()}
        for w in assessment["windows"]
    ]
    assessment["is_calibrated"] = False  # stored then, worked out from the report now
    old["assessment"] = assessment
    return old


@pytest.mark.parametrize("shape", [dict, _as_the_release_before], ids=["this", "before-d129"])
def test_a_report_is_saved_whichever_release_of_the_worker_sent_it(metered, shape):  # noqa: F811
    """D129: a worker being replaced may answer a job in the old names; nothing is lost."""
    from aicefr.services.core.assessment import scoring

    m = metered
    login_as(m, "SV-001")
    who = account_id(m, "SV-001")
    m.repo.save(
        Response(response_id="r-wire", status=ResponseStatus.QUEUED, config_version="v1"),
        "P3",
        account_id=who,
    )
    scoring.on_scoring(
        {
            "response_id": "r-wire",
            "task_id": "P3",
            "account_id": who,
            "report": shape(_scored("r-wire")),
        }
    )
    saved = m.repo.get("r-wire")
    assert saved.status is ResponseStatus.COMPLETED
    assert saved.speech_recognition.text == "i think online learning is flexible"
    assert saved.audio_quality.duration_ms == 42000
    assert saved.assessment.overall_score == 4.25
    assert [w.overall_score for w in saved.assessment.windows] == [4.0, 4.5]
    stored = m.repo.col("response").find_one({"response_id": "r-wire"})
    assert not {"asr", "qc"} & set(stored) and "overall_0_6" not in stored["assessment"]
