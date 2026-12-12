import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { api } from "../../api/client";
import type {
  UsabilityFigures,
  UsabilityReport,
  UsabilitySession,
  UsabilityStep,
} from "../../api/types";
import { localTime } from "../../lib/format";
import { Badge, Empty, ErrorBox, Loading, Panel } from "../../ui/Panel";
import { Select } from "../../ui/Select";
import { TableScroll } from "../../ui/TableScroll";
import { keys } from "../queries";

// The targets of the commitment (rubric TC2.7, level 5).
const TARGET_COMPLETION = 0.9;
const TARGET_SUS = 80;

const pct = (rate: number | null | undefined): string =>
  rate == null ? "—" : `${Math.round(rate * 100)} %`;
const secs = (s: number | null | undefined): string => {
  if (s == null) return "—";
  const m = Math.floor(s / 60);
  const rest = Math.round(s % 60);
  if (!m) return `${Math.round(s)} giây`;
  return rest ? `${m} ph ${rest} giây` : `${m} phút`;
};

function Outcome({ step }: { step: UsabilityStep | undefined }) {
  if (!step || (step.outcome === null && !step.started))
    return <span className="muted">Chưa tới</span>;
  if (step.outcome === null) return <span className="muted">Đang làm</span>;
  if (step.outcome === "n/a") return <span className="muted">Không tính</span>;
  const time = step.seconds == null ? "" : ` · ${secs(step.seconds)}`;
  if (!step.completed)
    return (
      <Badge
        tone="FAILED"
        title={
          step.outcome === "skipped" ? "Bỏ qua" : "Quá 2 lần thời gian chuẩn"
        }
      >
        Chưa xong{time}
      </Badge>
    );
  if (step.outcome === "helped")
    return <Badge tone="REVIEW_REQUIRED">Có gợi ý{time}</Badge>;
  return <Badge tone="COMPLETED">Tự làm{time}</Badge>;
}

function Verdict({ ok }: { ok: boolean | null }) {
  if (ok === null) return null;
  return <Badge tone={ok ? "ok" : "warn"}>{ok ? "Đạt" : "Chưa đạt"}</Badge>;
}

/** The figures of each round side by side: the before-after comparison the rubric asks for. */
function Rounds({ data }: { data: UsabilityReport }) {
  const rounds = Object.keys(data.figures);
  const f = (r: string): UsabilityFigures => data.figures[r]!;
  const rows: {
    label: string;
    value: (x: UsabilityFigures) => string;
    ok?: (x: UsabilityFigures) => boolean | null;
  }[] = [
    {
      label: "Người tham gia",
      value: (x) => `${x.participants} (${x.finished} gửi phiếu)`,
    },
    {
      label: `Tự hoàn thành (đích ≥ ${TARGET_COMPLETION * 100} %)`,
      value: (x) => pct(x.completion_rate),
      ok: (x) =>
        x.completion_rate == null
          ? null
          : x.completion_rate >= TARGET_COMPLETION,
    },
    {
      label: `SUS trung bình (đích ≥ ${TARGET_SUS})`,
      value: (x) => (x.sus_mean == null ? "—" : String(x.sus_mean)),
      ok: (x) => (x.sus_mean == null ? null : x.sus_mean >= TARGET_SUS),
    },
    {
      label: "Trả lời sai mỗi việc",
      value: (x) =>
        x.errors_per_task == null ? "—" : String(x.errors_per_task),
    },
  ];
  const open = rounds.reduce((n, r) => n + f(r).open, 0);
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
                    <b>{row.value(f(r))}</b>{" "}
                    {row.ok && <Verdict ok={row.ok(f(r))} />}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </TableScroll>
      {open > 0 && <p className="muted">{open} việc đang làm dở, chưa tính.</p>}
    </>
  );
}

function Tasks({ data, round }: { data: UsabilityReport; round: string }) {
  const figures = data.figures[round];
  if (!figures) return null;
  return (
    <TableScroll label={`Từng việc, vòng ${round}`}>
      <table className="adm-table">
        <thead>
          <tr>
            <th>Việc</th>
            <th className="num">Lượt</th>
            <th className="num">Tự làm</th>
            <th className="num">Có gợi ý</th>
            <th className="num">Chưa xong</th>
            <th className="num">Trung vị / chuẩn</th>
          </tr>
        </thead>
        <tbody>
          {data.tasks.map((t) => {
            const x = figures.per_task[t.key];
            if (!x) return null;
            return (
              <tr key={t.key}>
                <td title={t.goal}>
                  <b>{t.key}</b>
                </td>
                <td className="num">{x.attempts}</td>
                <td className="num">{x.unaided}</td>
                <td className="num">{x.helped}</td>
                <td className="num">{x.not_completed}</td>
                <td className="num">
                  {secs(x.median_s)}{" "}
                  <span className="muted">/ {secs(t.standard_s)}</span>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </TableScroll>
  );
}

function People({
  sessions,
  taskKeys,
}: {
  sessions: UsabilitySession[];
  taskKeys: string[];
}) {
  return (
    <TableScroll label="Từng người tham gia">
      <table className="adm-table">
        <thead>
          <tr>
            <th>Mã</th>
            <th>Vòng</th>
            {taskKeys.map((k) => (
              <th key={k}>{k}</th>
            ))}
            <th className="num">SUS</th>
          </tr>
        </thead>
        <tbody>
          {sessions.map((s) => (
            <tr key={`${s.round}-${s.code}-${s.started_at}`}>
              <td>
                <b>{s.code}</b>
                <span className="cell-sub">
                  {s.device === "mobile" ? "Điện thoại" : "Máy tính"} ·{" "}
                  {localTime(s.started_at)}
                </span>
              </td>
              <td>{s.round}</td>
              {taskKeys.map((k) => (
                <td key={k}>
                  <Outcome step={s.steps.find((x) => x.key === k)} />
                </td>
              ))}
              <td className="num">
                {s.sus ? (
                  <b>{s.sus.score}</b>
                ) : (
                  <span className="muted">Chưa gửi</span>
                )}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </TableScroll>
  );
}

/** What the participants wrote: after a task, and in the two open questions of the form. */
function Notes({ sessions }: { sessions: UsabilitySession[] }) {
  const notes = sessions.flatMap((s) => [
    ...s.steps
      .filter((x) => x.note)
      .map((x) => ({
        who: s.code,
        round: s.round,
        where: x.key,
        text: x.note!,
      })),
    ...(s.sus?.hardest
      ? [
          {
            who: s.code,
            round: s.round,
            where: "Khó chịu nhất",
            text: s.sus.hardest,
          },
        ]
      : []),
    ...(s.sus?.fix_first
      ? [
          {
            who: s.code,
            round: s.round,
            where: "Muốn sửa trước",
            text: s.sus.fix_first,
          },
        ]
      : []),
  ]);
  if (!notes.length) return <Empty icon="message">Chưa có góp ý nào.</Empty>;
  return (
    <TableScroll label="Góp ý của người tham gia">
      <table className="adm-table">
        <thead>
          <tr>
            <th>Mã</th>
            <th>Vòng</th>
            <th>Ở đâu</th>
            <th>Góp ý</th>
          </tr>
        </thead>
        <tbody>
          {notes.map((n, i) => (
            <tr key={i}>
              <td>{n.who}</td>
              <td>{n.round}</td>
              <td>{n.where}</td>
              <td>{n.text}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </TableScroll>
  );
}

function Model({ data }: { data: UsabilityReport }) {
  const m = data.model;
  return (
    <>
      <dl className="adm-grid-2 ut-figures">
        <div>
          <dt>Bài đã có band</dt>
          <dd>
            {m.scored}/{m.recordings}
          </dd>
        </div>
        <div>
          <dt>Thời gian chấm (trung vị)</dt>
          <dd>{secs(m.scoring_s_median)}</dd>
        </div>
        <div>
          <dt>Trùng band giảng viên</dt>
          <dd>
            {pct(m.exact_rate)}{" "}
            <span className="muted">
              · lệch ≤ 1: {pct(m.within_one_rate)} · {m.reviewed} bài
            </span>
          </dd>
        </div>
      </dl>
      {data.recordings.length > 0 && (
        <TableScroll label="Bài nộp của người tham gia">
          <table className="adm-table">
            <thead>
              <tr>
                <th>Mã</th>
                <th>Nộp lúc</th>
                <th>Band mô hình</th>
                <th>Band giảng viên</th>
                <th className="num">Thời gian chấm</th>
              </tr>
            </thead>
            <tbody>
              {data.recordings.map((r) => (
                <tr key={r.response_id}>
                  <td>{r.code}</td>
                  <td>{localTime(r.submitted_at)}</td>
                  <td>
                    {r.model_band ?? <span className="muted">Chưa có</span>}
                  </td>
                  <td>
                    {r.teacher_band ?? (
                      <span className="muted">Chưa duyệt</span>
                    )}
                  </td>
                  <td className="num">{secs(r.scoring_s)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </TableScroll>
      )}
    </>
  );
}

/**
 * SCRUM-209, TC2.7: the usability test run inside SpeakUp. The figures the report
 * quotes by round (before and after), each task, each participant by anonymous code
 * only, what they wrote, and the model on their recordings; the CSV files hold the rows.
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
    ...(data?.rounds ?? []).map((r) => ({
      value: String(r),
      label: `Vòng ${r}`,
    })),
  ];
  const csv = (kind: string) =>
    `/api/v1/admin/usability/export?kind=${kind}${round ? `&round=${round}` : ""}`;
  const taskKeys = data?.tasks.map((t) => t.key) ?? [];
  // The tasks of the round picked, or of the latest one.
  const taskRound = round || Object.keys(data?.figures ?? {}).at(-1) || "";

  return (
    <>
      <Panel
        id="usability-rounds"
        icon="target"
        title="Kết quả theo vòng"
        titleId="usability-rounds-h"
        actions={
          <Select
            label="Vòng"
            value={round}
            options={options}
            onChange={setRound}
          />
        }
      >
        {q.isPending && <Loading rows={4} />}
        {q.isError && <ErrorBox error={q.error} retry={() => q.refetch()} />}
        {data && !data.sessions.length && (
          <Empty icon="target">Chưa có ai tham gia.</Empty>
        )}
        {data && data.sessions.length > 0 && <Rounds data={data} />}
      </Panel>

      {data && data.sessions.length > 0 && (
        <>
          {taskRound && (
            <Panel
              icon="list"
              title={`Từng việc · vòng ${taskRound}`}
              titleId="usability-tasks-h"
            >
              <Tasks data={data} round={taskRound} />
            </Panel>
          )}
          <Panel
            icon="users"
            title="Người tham gia"
            titleId="usability-people-h"
            actions={
              <>
                <a
                  className="button secondary small"
                  href={csv("tasks")}
                  download
                >
                  CSV việc
                </a>
                <a
                  className="button secondary small"
                  href={csv("sus")}
                  download
                >
                  CSV SUS
                </a>
              </>
            }
          >
            <People sessions={data.sessions} taskKeys={taskKeys} />
          </Panel>
          <Panel icon="message" title="Góp ý" titleId="usability-notes-h">
            <Notes sessions={data.sessions} />
          </Panel>
          <Panel
            icon="chip"
            title="Mô hình chấm"
            titleId="usability-model-h"
            actions={
              <a
                className="button secondary small"
                href={csv("recordings")}
                download
              >
                CSV bài nộp
              </a>
            }
          >
            <Model data={data} />
          </Panel>
        </>
      )}
    </>
  );
}
