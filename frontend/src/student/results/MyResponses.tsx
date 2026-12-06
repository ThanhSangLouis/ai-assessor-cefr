// "Bài của tôi": submission history (FR-04) and the profile export (FR-38).
//
// A list rather than a seven-column table: on a phone the table scrolled sideways
// and its first column was a twelve-character id. Each row leads with what the
// student recognises -- the task -- and reads as one sentence: when, what state,
// what result. Rows are grouped by the day they were sent, newest first.
import { useQuery } from "@tanstack/react-query";
import { Fragment, useState } from "react";
import { api } from "../../api/client";
import { notify } from "../../lib/shell";
import { Icon } from "../../ui/Icon";
import { CardTitle, Hero, ResponseRow, ResultsNav, SkeletonList, StagePage, StatePanel, TableHead, useTaskTitles } from "../stage";
import type { ResultRow } from "../types";
import { downloadJson } from "./download";

const two = (n: number) => String(n).padStart(2, "0");

/** "27 tháng 11, 2026": the day heading the rows submitted on it. */
function dayKey(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  return `${d.getDate()} tháng ${d.getMonth() + 1}, ${d.getFullYear()}`;
}

function clock(iso: string): string {
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? "" : `${two(d.getHours())}:${two(d.getMinutes())}`;
}

function byDay(rows: ResultRow[]): { key: string; rows: ResultRow[] }[] {
  const days: { key: string; rows: ResultRow[] }[] = [];
  for (const r of rows) {
    const key = dayKey(r.created_at);
    const last = days[days.length - 1];
    if (last && last.key === key) last.rows.push(r);
    else days.push({ key, rows: [r] });
  }
  return days;
}

function History() {
  const { titles, ready } = useTaskTitles();
  const q = useQuery({ queryKey: ["me", "responses"], queryFn: () => api.get("/api/v1/me/responses") as Promise<ResultRow[]> });

  if (q.isPending || !ready) {
    return (
      <div id="list" aria-busy="true" aria-live="polite">
        <SkeletonList />
      </div>
    );
  }
  let body;
  if (q.isError || !Array.isArray(q.data)) {
    body = (
      <StatePanel
        kind="error"
        title={q.isError ? "Không kết nối được máy chủ" : "Không đọc được danh sách bài"}
        body="Kiểm tra kết nối rồi thử lại."
        actions={
          <button type="button" className="rs-ghost" onClick={() => q.refetch()}>
            Thử lại
          </button>
        }
      />
    );
  } else if (!q.data.length) {
    body = (
      <StatePanel
        title="Bạn chưa nộp bài nói nào"
        body={
          "Ghi âm khoảng một phút trả lời một đề bài, hệ thống sẽ trả về một ước lượng tổng thể " +
          "kèm bằng chứng cụ thể để bạn biết nên luyện tiếp phần nào."
        }
        actions={
          <>
            <a className="rs-primary" href="/">
              Nộp bài đầu tiên
            </a>
            <a className="rs-ghost" href="/practice">
              Học theo lộ trình trước
            </a>
          </>
        }
      />
    );
  } else {
    body = (
      <>
        <TableHead />
        {byDay(q.data).map((d) => (
          <Fragment key={d.key || "?"}>
            <div className="rs-day">
              <span>{d.key || "Không rõ ngày"}</span>
              <span>{d.rows.length} bài</span>
            </div>
            {d.rows.map((r) => (
              // FR-21: a band the teacher has not verified carries the "estimate" label.
              <ResponseRow
                key={r.response_id}
                r={r}
                title={titles[r.task_id] || r.task_id}
                when={[clock(r.created_at), `Mã bài ${r.response_id}`].filter(Boolean).join(" · ")}
                bandText={r.overall_band || ""}
              />
            ))}
          </Fragment>
        ))}
      </>
    );
  }
  const count = Array.isArray(q.data) && q.data.length ? `${q.data.length} bài nói` : "";
  return (
    <>
      <p className="rs-muted rs-count" id="list-count">
        {count}
      </p>
      <div id="list" aria-live="polite">
        {body}
      </div>
    </>
  );
}

// FR-38. The endpoint sets Content-Disposition; fetching first lets an expired
// session go to the login page instead of downloading an error page.
function Export() {
  const [state, setState] = useState<"idle" | "busy" | "ok" | "error">("idle");
  async function handleExport() {
    setState("busy");
    try {
      await downloadJson("/api/v1/me/profile.json", "speaking_profile.json");
      setState("ok");
      notify("Đã tải tệp speaking_profile.json.", "ok");
    } catch {
      setState("error");
      notify("Không xuất được hồ sơ. Hãy thử lại sau.", "error");
    }
  }
  return (
    <>
      <div className="rs-export">
        <p className="rs-muted">Chỉ gồm các kết quả giảng viên đã xác nhận.</p>
        <button
          id="export"
          type="button"
          className="rs-ghost"
          disabled={state === "busy"}
          aria-busy={state === "busy" || undefined}
          onClick={handleExport}
        >
          <Icon name="download" />
          <span>Tải hồ sơ năng lực (JSON)</span>
        </button>
      </div>
      <div id="export-note" aria-live="polite">
        {state === "ok" && (
          <p className="rs-inline success">
            <Icon name="check-circle" />
            <span>
              Đã tải tệp <code>speaking_profile.json</code>. Tệp chỉ gồm những kết quả giảng viên đã xác nhận.
            </span>
          </p>
        )}
        {state === "error" && (
          <p className="rs-inline error" role="alert">
            <Icon name="alert" />
            <span>Không xuất được hồ sơ. Hãy thử lại sau.</span>
          </p>
        )}
      </div>
    </>
  );
}

export function MyResponses() {
  return (
    <StagePage>
      <ResultsNav current="mine" />
      <Hero title="Bài của tôi" lede="Điểm chưa được giảng viên xác nhận là ước lượng." />
      <div className="rs-actions">
        <a className="rs-primary" href="/">
          Nộp bài mới <span aria-hidden="true">↗</span>
        </a>
      </div>
      <section className="rs-card" aria-labelledby="list-h">
        <CardTitle icon="folder" text="Lịch sử nộp bài" id="list-h" />
        <History />
      </section>
      <section className="rs-card" aria-labelledby="export-h">
        <CardTitle icon="chart" text="Hồ sơ năng lực" id="export-h" />
        <Export />
      </section>
    </StagePage>
  );
}
