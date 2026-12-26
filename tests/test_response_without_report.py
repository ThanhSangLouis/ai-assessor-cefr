"""A response on record with no recording and no report behind it: every screen still
opens, and its report says so instead of failing."""

from __future__ import annotations

import pytest
from test_billing import boot
from test_classes import join, login_as

from aicefr.services.core.assessment.context import svc

pytestmark = pytest.mark.integration

RID = "resp_bare"


@pytest.mark.parametrize("band", ["B1", "B1+"])
def test_a_response_without_a_report_says_so(tmp_path, monkeypatch, band):
    m = boot(tmp_path, monkeypatch)
    teacher, student = login_as(m, "GV-01", "teacher"), login_as(m, "SV-001")
    join(teacher, student)
    stranger = login_as(m, "SV-002")
    svc().repo.col("response").insert_one(
        {
            "response_id": RID,
            "account_id": student.get("/api/v1/me").json()["account_id"],
            "task_id": "P3",
            "status": "COMPLETED",
            "created_at": "2026-12-19T13:56:14+00:00",
            "assessment": {"overall_band": band, "scored_at": "2026-12-19T13:56:50+00:00"},
        }
    )
    for reader in (student, teacher):
        r = reader.get(f"/api/v1/responses/{RID}")
        assert r.status_code == 409 and "không có bản ghi âm" in r.json()["detail"]
    # Someone else is not told that it exists (FR-04).
    assert stranger.get(f"/api/v1/responses/{RID}").status_code == 404
    assert student.get(f"/api/v1/responses/{RID}/coach").status_code == 404

    export = student.get("/api/v1/me/export.json")
    assert export.status_code == 200, export.text
    (item,) = export.json()["responses"]
    assert (item["response_id"], item["overall_band"], item["task_id"]) == (RID, band, "P3")
