"""Email to the administrators when the language model's daily caps near (SCRUM-172).

The assessment service, which counts the model's requests, publishes
`coach.quota` once per level and provider day (`contracts.py`); this handler,
in the identity service where the addresses are, emails every administrator
whose account is on and has a mailbox -- the same Observer as the class and
payment email. A key per level, day and administrator, claimed before sending,
keeps a second delivery of the event from sending a second email.
"""

from __future__ import annotations

import logging

from aicefr.notify.email import EmailError, EmailSender, has_mailbox
from aicefr.notify.messages import coach_quota_email
from aicefr.storage.db import now_iso, setting_once

logger = logging.getLogger(__name__)

KEY = "coach_quota_email:"


def on_quota(payload: dict, auth, sender: EmailSender, site: str) -> int:
    """Tell each administrator a cap is near or reached; how many emails went out."""
    sent = 0
    for admin in auth.list_accounts():
        if (
            admin.get("role") != "admin"
            or admin.get("disabled")
            or not has_mailbox(admin.get("email"))
        ):
            continue
        key = f"{KEY}{payload.get('day')}:{payload.get('level')}:{admin['account_id']}"
        if not setting_once(auth.db, key, now_iso())[1]:
            continue  # delivered before
        email = coach_quota_email(admin["email"], admin.get("full_name") or "bạn", payload, site)
        try:
            sender.send(email)
        except EmailError as e:
            logger.warning("coach quota email %s not sent: %s", key, e)
            continue
        sent += 1
    return sent
