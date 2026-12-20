"""The sessions of the usability test (SCRUM-209, rubric TC2.7).

One collection, `usability_session`: a document per participant per round. It
keeps the anonymous code (P01...), the round, the track (students only today),
the account once the participant is signed in, each task with when it was shown,
when it was done and how, and the SUS form. The report names a participant by the
account's name and email (`contacts_of`), read from the account, not copied here.

The browser holds a random token in an HttpOnly cookie; only its SHA-256 is
stored, as for login sessions.

What tells a task done is read from the data the product already keeps -- an
audit entry, a response -- by the `evidence_*` methods, which only read.
"""

from __future__ import annotations

import hashlib
import secrets
import uuid
from pathlib import Path

from pymongo import ASCENDING, ReturnDocument

from aicefr.contracts import Band
from aicefr.research.usability import NOT_APPLICABLE, Task, tasks_of
from aicefr.storage.db import MongoStore, get_setting, next_id, set_setting
from aicefr.storage.db import now_iso as _now
from aicefr.storage.migrations import ensure_current

COLLECTION = "usability_session"
MAX_NOTE = 500


def token_hash(token: str) -> str:
    return hashlib.sha256(token.encode()).hexdigest()


def new_token() -> str:
    return secrets.token_urlsafe(32)


def _step(task: Task) -> dict:
    return {
        "key": task.key,
        "started_at": None,
        "finished_at": None,
        "outcome": None,
        "hinted": False,
        "errors": 0,
        "answer": None,
        "note": None,
    }


# The setting that holds the join code of the class the test sends people to.
CLASS_CODE_KEY = "usability.class_code"


class UsabilityRepository(MongoStore):
    def __init__(self, db_path: str | Path) -> None:
        self.db_path = str(db_path)
        ensure_current(self.db_path)

    # ------------------------------------------------------------ sessions

    def _code_of(self, account_id: str | None) -> str:
        """The participant's code: the one they had in an earlier round, or the next one."""
        if account_id:
            before = self.col(COLLECTION).find_one(
                {"account_id": account_id}, {"code": 1}, sort=[("started_at", ASCENDING)]
            )
            if before:
                return before["code"]
        return f"P{next_id(self.db, 'usability_code'):02d}"

    def start(self, round_no: int, track: str, token: str, device: str) -> dict:
        """A new session, its first task not started until an account is known."""
        doc = {
            "session_id": uuid.uuid4().hex,
            "token_hash": token_hash(token),
            "round": round_no,
            "track": track,
            "code": None,
            "account_id": None,
            "device": device,
            "agreed_at": _now(),
            "started_at": _now(),
            "steps": [_step(t) for t in tasks_of(track)],
            "at": 0,
            "sus": None,
            "finished_at": None,
        }
        self.col(COLLECTION).insert_one(doc)
        doc.pop("_id", None)
        return doc

    def by_token(self, token: str) -> dict | None:
        return self.col(COLLECTION).find_one({"token_hash": token_hash(token)}, {"_id": 0})

    def link(self, session_id: str, account_id: str, not_applicable: set[str]) -> dict:
        """Tie the session to the signed-in account; tasks already behind them are left out."""
        sess = self.col(COLLECTION).find_one({"session_id": session_id}, {"_id": 0})
        steps = sess["steps"]
        for s in steps:
            if s["key"] in not_applicable and s["outcome"] is None:
                s["outcome"] = NOT_APPLICABLE
        return self.col(COLLECTION).find_one_and_update(
            {"session_id": session_id, "account_id": None},
            {"$set": {"account_id": account_id, "code": self._code_of(account_id), "steps": steps}},
            projection={"_id": 0},
            return_document=ReturnDocument.AFTER,
        ) or self.col(COLLECTION).find_one({"session_id": session_id}, {"_id": 0})

    def save_steps(self, session_id: str, steps: list[dict], at: int) -> None:
        self.col(COLLECTION).update_one(
            {"session_id": session_id}, {"$set": {"steps": steps, "at": at}}
        )

    def note(self, session_id: str, key: str, text: str) -> bool:
        done = self.col(COLLECTION).update_one(
            {"session_id": session_id, "steps.key": key},
            {"$set": {"steps.$.note": text.strip()[:MAX_NOTE] or None}},
        )
        return done.matched_count == 1

    def save_sus(self, session_id: str, sus: dict) -> None:
        self.col(COLLECTION).update_one(
            {"session_id": session_id}, {"$set": {"sus": sus, "finished_at": _now()}}
        )

    def all(self, round_no: int | None = None) -> list[dict]:
        query = {} if round_no is None else {"round": round_no}
        rows = self.col(COLLECTION).find(query, {"_id": 0, "token_hash": 0})
        return list(
            rows.sort([("round", ASCENDING), ("code", ASCENDING), ("started_at", ASCENDING)])
        )

    def rounds(self) -> list[int]:
        return sorted(int(r) for r in self.col(COLLECTION).distinct("round"))

    # ------------------------------------------------------------ evidence (read only)

    def evidence_audit(self, actor_id: str, action: str, since: str) -> str | None:
        """When `actor_id` first did `action` at or after `since`, from the audit log."""
        query = {"actor_id": actor_id, "action": action, "created_at": {"$gte": since}}
        row = self.db["audit_log"].find_one(
            query, {"created_at": 1}, sort=[("created_at", ASCENDING)]
        )
        return row["created_at"] if row else None

    def account_created_at(self, account_id: str) -> str | None:
        row = self.db["account"].find_one({"account_id": account_id}, {"created_at": 1})
        return row.get("created_at") if row else None

    def class_code(self) -> str | None:
        """The join code of the test's class, shown in the panel at S2; set by an admin."""
        return get_setting(self.db, CLASS_CODE_KEY) or None

    def set_class_code(self, code: str | None, by: str) -> None:
        set_setting(self.db, CLASS_CODE_KEY, code, by)

    def class_name_of_code(self, code: str) -> str | None:
        """The running class anyone can join with this code, or None."""
        row = self.db["classroom"].find_one(
            {"join_code": code, "archived": {"$ne": True}}, {"name": 1}
        )
        return row["name"] if row else None

    def google_linked_at(self, account_id: str) -> str | None:
        """When the account was tied to a Google identity, or None (D029 identities)."""
        row = self.db["account"].find_one({"account_id": account_id}, {"identities": 1})
        for link in (row or {}).get("identities") or []:
            if link.get("provider") == "google":
                return link.get("linked_at") or ""
        return None

    def contacts_of(self, account_ids: list[str]) -> dict[str, dict]:
        """Name and email of each account, for the administrator's report."""
        rows = self.db["account"].find(
            {"account_id": {"$in": account_ids}}, {"account_id": 1, "email": 1, "full_name": 1}
        )
        found = {
            r["account_id"]: {"name": r.get("full_name"), "email": r.get("email")} for r in rows
        }
        return {a: found.get(a, {"name": None, "email": None}) for a in account_ids}

    def member_of_any_class(self, account_id: str) -> bool:
        return (
            self.db["classroom"].find_one(
                {"member_ids": account_id, "archived": {"$ne": True}}, {"_id": 1}
            )
            is not None
        )

    def evidence_submit(self, account_id: str, since: str) -> str | None:
        """When the first recording the account submitted at or after `since` got its band."""
        row = self.db["response"].find_one(
            {
                "account_id": account_id,
                "created_at": {"$gte": since},
                # A band of the scale, not "$ne": None, which the in-memory store
                # matches when `assessment` itself is null.
                "assessment.overall_band": {"$in": [b.value for b in Band]},
            },
            {"created_at": 1, "assessment.scored_at": 1},
            sort=[("created_at", ASCENDING)],
        )
        if not row:
            return None
        return (row.get("assessment") or {}).get("scored_at") or row["created_at"]

    def recordings_of(self, account_ids: list[str]) -> list[dict]:
        """The participants' responses: model band, teacher band, scoring time inputs."""
        if not account_ids:
            return []
        rows = (
            self.db["response"]
            .find(
                {"account_id": {"$in": account_ids}},
                {
                    "_id": 0,
                    "response_id": 1,
                    "account_id": 1,
                    "status": 1,
                    "created_at": 1,
                    "assessment.overall_band": 1,
                    "assessment.model_band": 1,
                    "assessment.scored_at": 1,
                    "reviews": 1,
                },
            )
            .sort([("created_at", ASCENDING)])
        )
        return list(rows)
