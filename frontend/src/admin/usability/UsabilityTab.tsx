import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { api } from "../../api/client";
import type { UsabilityFigures, UsabilityReport, UsabilitySession, UsabilityStep } from "../../api/types";
import { Badge, Empty, ErrorBox, Loading, Panel } from "../../ui/Panel";
import { Select } from "../../ui/Select";
import { TableScroll } from "../../ui/TableScroll";
import { keys } from "../queries";

// The targets of the commitment (rubric TC2.7, level 5).
const TARGET_COMPLETION = 0.9;
const TARGET_SUS = 80;

const pct = (rate: number | null | undefined): string => (rate == null ? "—" : `${Math.round(rate * 100)} %`);
const secs = (s: number | null | undefined): string => {
  if (s == null) return "";
  const m = Math.floor(s / 60);
  const rest = Math.round(s % 60);
  return m ? `${m}:${String(rest).padStart(2, "0")}` : `${Math.round(s)}s`;
};

function Outcome({ step }: { step: UsabilityStep | undefined }) {
  if (!step || step.outcome === "n/a") return <span className="muted">–</span>;
  if (step.outcome === null) return <span className="muted">{step.started ? "…" : ""}</span>;
  if (!step.completed)
    return (
      <Badge tone="FAILED" title={step.outcome === "skipped" ? "Bỏ qua" : "Quá 2 lần thời gian chuẩn"}>
        ✗
      </Badge>
    );
  return <Badge tone="COMPLETED">✓ {secs(step.seconds)}</Badge>;
}

function Verdict({ ok }: { ok: boolean | null }) {
  if (ok === null) return null;
  return <Badge tone={ok ? "ok" : "warn"}>{ok ? "Đạt" : "Chưa đạt"}</Badge>;
}

/** The figures of each round side by side: the before-after comparison the rubric asks for. */
function Rounds({ data }: { data: UsabilityReport }) {
  const rounds = Object.keys(data.figures);
  const f = (r: string): UsabilityFigures => data.figures[r]!;
  const rows: { label: string; value: (x: UsabilityFigures) => string; ok?: (x: UsabilityFigures) => boolean | null }[] = [
    { label: "Người tham gia", value: (x) => `${x.participants} (${x.finished} gửi phiếu)` },
    {
      label: `Hoàn thành việc (đích ≥ ${TARGET_COMPLETION * 100} %)`,
      value: (x) => pct(x.completion_rate),
      ok: (x) => (x.completion_rate == null ? null : x.completion_rate >= TARGET_COMPLETION),
    },
    {
      label: `SUS trung bình (đích ≥ ${TARGET_SUS})`,
      value: (x) => (x.sus_mean == null ? "—" : String(x.sus_mean)),
      ok: (x) => (x.sus_mean == null ? null : x.sus_mean >= TARGET_SUS),
    },
  ];
  const m = data.model;
  return (
    <>
      <TableScroll label="Số liệu theo vòng">
        <table className="adm-table">
          <thead>
            <tr>
              <th>Chỉ số</th>
              {rounds.map((r) => (
                <th key={r} className="num">
                  Vòng {r}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => (
              <tr key={row.label}>
                <td>{row.label}</td>
                {rounds.map((r) => (
                  <td key={r} className="num">
                    <b>{row.value(f(r))}</b> {row.ok && <Verdict ok={row.ok(f(r))} />}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </TableScroll>
      <p className="muted">
        Band mô hình trùng giảng viên: <b>{pct(m.exact_rate)}</b> ({m.reviewed} bài đã duyệt / {m.recordings} bài nộp)
      </p>
    </>
  );
}

/** One row per participant: who, each task, the SUS score; what they wrote underneath. */
function People({ sessions, tasks }: { sessions: UsabilitySession[]; tasks: UsabilityReport["tasks"] }) {
  return (
    <>
      <ol className="muted">
        {tasks.map((t) => (
          <li key={t.key}>{t.goal}</li>
        ))}
      </ol>
      <TableScroll label="Từng người tham gia">
        <table className="adm-table">
          <thead>
            <tr>
              <th>Người</th>
              <th>Vòng</th>
              {tasks.map((t, i) => (
                <th key={t.key} title={t.goal}>
                  {i + 1}
                </th>
              ))}
              <th className="num">SUS</th>
            </tr>
          </thead>
          <tbody>
            {sessions.map((s) => {
              const notes = [
                ...s.steps.filter((x) => x.note).map((x) => x.note),
                s.sus?.hardest,
                s.sus?.fix_first,
              ].filter(Boolean);
              const id = `${s.round}-${s.email}-${s.started_at}`;
              return [
                <tr key={id}>
                  <td>
                    <b>{s.name || s.email}</b>
                    {s.name && <span className="cell-sub">{s.email}</span>}
                  </td>
                  <td>{s.round}</td>
                  {tasks.map((t) => (
                    <td key={t.key}>
                      <Outcome step={s.steps.find((x) => x.key === t.key)} />
                    </td>
                  ))}
                  <td className="num">{s.sus ? <b>{s.sus.score}</b> : <span className="muted">–</span>}</td>
                </tr>,
                notes.length > 0 && (
                  <tr key={`${id}-notes`}>
                    <td colSpan={tasks.length + 3} className="muted">
                      Góp ý: {notes.join(" · ")}
                    </td>
                  </tr>
                ),
              ];
            })}
          </tbody>
        </table>
      </TableScroll>
    </>
  );
}

/**
 * SCRUM-209, TC2.7: the usability test run inside SpeakUp. The figures by round, then
 * each participant by name and email (to match the survey sheet); the CSV holds the rows.
 */
export function UsabilityTab() {
  const [round, setRound] = useState("");
  const q = useQuery({
    queryKey: keys.usability(round),
    queryFn: () => api.get("/api/v1/admin/usability", { query: { round } }),
  });
  const data = q.data;
  const options = [
    { value: "", label: "Mọi vòng" },
    ...(data?.rounds ?? []).map((r) => ({ value: String(r), label: `Vòng ${r}` })),
  ];
  const csv = (kind: string) => `/api/v1/admin/usability/export?kind=${kind}${round ? `&round=${round}` : ""}`;

  return (
    <>
      <Panel
        id="usability-rounds"
        icon="target"
        title="Kết quả theo vòng"
        titleId="usability-rounds-h"
        actions={<Select label="Vòng" value={round} options={options} onChange={setRound} />}
      >
        {q.isPending && <Loading rows={4} />}
        {q.isError && <ErrorBox error={q.error} retry={() => q.refetch()} />}
        {data && !data.sessions.length && <Empty icon="target">Chưa có ai tham gia.</Empty>}
        {data && data.sessions.length > 0 && <Rounds data={data} />}
      </Panel>

      {data && data.sessions.length > 0 && (
        <Panel
          icon="users"
          title="Người tham gia"
          titleId="usability-people-h"
          actions={
            <>
              <a className="button secondary small" href={csv("people")} download>
                CSV người tham gia
              </a>
              <a className="button secondary small" href={csv("recordings")} download>
                CSV bài nộp
              </a>
            </>
          }
        >
          <People sessions={data.sessions} tasks={data.tasks} />
        </Panel>
      )}
    </>
  );
}
