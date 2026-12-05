import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { api } from "../../api/client";
import type { Health } from "../../api/types";
import { int, localTime } from "../../lib/format";
import { Icon } from "../../ui/Icon";
import { Empty, ErrorBox, Loading, Panel, Stat } from "../../ui/Panel";
import { ACTIVITY_NAMES } from "../accounts/rules";
import { keys, nameOf, useAccounts } from "../queries";

// The same words as common.js STATUS_NAMES, which every other screen uses.
const STATUS_NAMES: Record<string, string> = {
  QUEUED: "Đang chờ xử lý",
  RUNNING: "Đang chấm",
  COMPLETED: "Đã chấm xong",
  REVIEW_REQUIRED: "Chờ giảng viên duyệt",
  REJECTED: "Bản ghi bị từ chối",
  FAILED: "Xử lý thất bại",
};
const BANDS = ["A1", "A2", "B1", "B2", "C1", "C2"];
// The audit actions an administrator reads most, in words; any other code shows as it is.
const AUDIT_NAMES: Record<string, string> = {
  ...ACTIVITY_NAMES,
  "metering.grant": "Tặng lượt",
  "config.update": "Sửa ngưỡng",
  "model.activate": "Kích hoạt mô hình",
  "erase.subject": "Xoá dữ liệu người học",
};

/** The problems a health check reports, one sentence each; none means all is well. */
export function healthProblems(d: Health): string[] {
  const p: string[] = [];
  if (d.status !== "ok") p.push(`Hệ thống báo lỗi: ${d.status}.`);
  if (d.asr_is_real === false) p.push("Đang chép lời giả lập: máy không nghe bài nói thật, điểm chỉ để thử.");
  if (d.recording_enabled === false) p.push("Máy chủ thiếu ffmpeg: nút ghi âm bị ẩn, người học chỉ tải tệp lên được.");
  return p;
}

export const useHealth = () => useQuery({ queryKey: keys.health, queryFn: () => api.get("/api/v1/health") });

/** NFR-11: is the system well, what has been submitted, and who did what. */
export function OpsTab() {
  return (
    <>
      <HealthPanel />
      <StatsPanel />
      <AuditPanel />
    </>
  );
}

function HealthPanel() {
  const q = useHealth();
  const problems = q.data ? healthProblems(q.data) : [];
  return (
    <Panel id="health-body" icon={problems.length ? "alert" : "check-circle"} title={problems.length ? "Cần xử lý" : "Tình trạng hệ thống"} titleId="health-h">
      {q.isPending && <Loading rows={1} />}
      {q.isError && <ErrorBox error={q.error} retry={() => q.refetch()} />}
      {q.data &&
        (problems.length ? (
          problems.map((p) => (
            <div key={p} className="notice notice-danger">
              {p}
            </div>
          ))
        ) : (
          <p className="adm-ok">
            <Icon name="check-circle" /> Hệ thống hoạt động bình thường
          </p>
        ))}
    </Panel>
  );
}

function StatsPanel() {
  const q = useQuery({ queryKey: keys.stats, queryFn: () => api.get("/api/v1/stats") });
  const d = q.data;
  const total = Number(d?.total ?? 0);
  const verified = Number(d?.teacher_verified ?? 0);
  const byStatus = Object.entries(d?.by_status ?? {}).sort((x, y) => y[1] - x[1]);
  const byBand = d?.by_band ?? {};
  const most = Math.max(1, ...BANDS.map((b) => Number(byBand[b] ?? 0)));
  return (
    <Panel id="stats-body" icon="inbox" title="Bài nộp" titleId="stats-h">
      {q.isPending && <Loading rows={3} />}
      {q.isError && <ErrorBox error={q.error} retry={() => q.refetch()} />}
      {d && (
        <>
          <div className="adm-stats">
            <Stat value={int(total)} label="Tổng số bài nộp" />
            <Stat value={int(verified)} label={`Giảng viên đã duyệt${total ? ` · ${Math.round((verified / total) * 100)}%` : ""}`} />
          </div>
          <div className="adm-split">
            <div className="adm-block">
              <h3>Theo trạng thái xử lý</h3>
              {byStatus.length ? (
                <ul className="adm-list">
                  {byStatus.map(([k, v]) => (
                    <li key={k}>
                      <span className={`badge ${k}`}>{STATUS_NAMES[k] ?? k}</span>
                      <b>{int(v)}</b>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="muted">Chưa có bài nào.</p>
              )}
            </div>
            <div className="adm-block">
              <h3>Theo band CEFR</h3>
              {Object.keys(byBand).length ? (
                // One A1–C2 scale, every band in its band colour, even the ones no answer reached yet.
                <div className="adm-band-bars">
                  {BANDS.map((b) => {
                    const n = Number(byBand[b] ?? 0);
                    return (
                      <div key={b} className="adm-band-bar">
                        <span className="band-chip" data-band={b}>
                          {b}
                        </span>
                        <span className="adm-band-track">
                          <span className="adm-band-fill" data-band={b} style={{ width: `${((n / most) * 100).toFixed(1)}%` }} />
                        </span>
                        <b>{int(n)}</b>
                      </div>
                    );
                  })}
                </div>
              ) : (
                <p className="muted">Chưa có bài nào được chấm xong.</p>
              )}
            </div>
          </div>
        </>
      )}
    </Panel>
  );
}

function AuditPanel() {
  const q = useQuery({ queryKey: keys.audit, queryFn: () => api.get("/api/v1/audit") });
  // Who is who: account codes become names where the accounts list knows them.
  const accounts = useAccounts();
  const [filter, setFilter] = useState("");
  const names = new Map((accounts.data ?? []).map((a) => [a.account_id, nameOf(a)]));
  const who = (id?: string | null) => (id ? names.get(id) ?? id : "—");
  const f = filter.trim().toLowerCase();
  const rows = (q.data ?? []).filter(
    (x) => !f || [who(x.actor_id), who(x.target_id), AUDIT_NAMES[x.action] ?? x.action, x.action, x.detail].some((v) => String(v ?? "").toLowerCase().includes(f)),
  );

  return (
    <Panel
      id="audit-body"
      icon="clock"
      title="Nhật ký thao tác"
      titleId="audit-h"
      actions={
        q.data?.length ? (
          <div className="adm-search">
            <Icon name="search" />
            <label className="visually-hidden" htmlFor="audit-filter">
              Lọc nhật ký
            </label>
            <input id="audit-filter" type="search" placeholder="Lọc theo người, hành động hoặc chi tiết" autoComplete="off" value={filter} onChange={(e) => setFilter(e.target.value)} />
          </div>
        ) : null
      }
    >
      {q.isPending && <Loading rows={4} />}
      {q.isError && <ErrorBox error={q.error} retry={() => q.refetch()} />}
      {q.isSuccess && !q.data.length && <Empty icon="clock">Chưa có thao tác nào.</Empty>}
      {q.isSuccess && q.data.length > 0 && !rows.length && <p className="muted">Không có dòng nào khớp.</p>}
      {rows.length > 0 && (
        <div className="table-scroll adm-table-wrap">
          <table className="adm-table audit-table">
            <thead>
              <tr>
                <th>Thời gian</th>
                <th>Người thực hiện</th>
                <th>Hành động</th>
                <th>Đối tượng</th>
                <th>Chi tiết</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((x, i) => (
                <tr key={i}>
                  <td className="muted adm-nowrap">{localTime(x.created_at)}</td>
                  <td>{who(x.actor_id)}</td>
                  <td title={x.action}>{AUDIT_NAMES[x.action] ?? x.action}</td>
                  <td>{x.target_id ? who(x.target_id) : "—"}</td>
                  <td>{x.detail ?? "—"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </Panel>
  );
}
