import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { api } from "../../api/client";
import { notify } from "../../lib/shell";
import type { UsabilityFigures, UsabilityReport, UsabilitySession, UsabilityStep } from "../../api/types";
import { Icon } from "../../ui/Icon";
import { Pager } from "../../ui/Pager";
import { Badge, Empty, ErrorBox, Loading, Panel } from "../../ui/Panel";
import { Select } from "../../ui/Select";
import { TableScroll } from "../../ui/TableScroll";
import { keys } from "../queries";
import { noteOf, PAGE_SIZE, shorten, taskName, visibleSessions } from "./rules";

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
    { label: "Người đã nộp phiếu", value: (x) => String(x.participants) },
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

/** What a person wrote, read in place: a long one is cut, and opens where it stands. */
function Note({ text, who }: { text: string; who: string }) {
  const [open, setOpen] = useState(false);
  const short = shorten(text);
  if (short === text) return <>{text}</>;
  return (
    <>
      {open ? text : short}{" "}
      <button
        type="button"
        className="link-button"
        aria-expanded={open}
        aria-label={`${open ? "Thu gọn" : "Xem thêm"} góp ý của ${who}`}
        onClick={() => setOpen((v) => !v)}
      >
        {open ? "Thu gọn" : "Xem thêm"}
      </button>
    </>
  );
}

/** One row per participant: who, each task, the SUS score, what they wrote. */
function Person({ s, tasks }: { s: UsabilitySession; tasks: UsabilityReport["tasks"] }) {
  return (
    <tr>
      <td>
        <b>{s.name || s.email}</b>
        {s.name && <span className="cell-sub">{s.email}</span>}
      </td>
      <td className="ut-round">{s.round}</td>
      {tasks.map((t) => (
        <td key={t.key}>
          <Outcome step={s.steps.find((x) => x.key === t.key)} />
        </td>
      ))}
      <td className="num">{s.sus ? <b>{s.sus.score}</b> : <span className="muted">–</span>}</td>
      <td className="ut-note">
        <Note text={noteOf(s)} who={s.name || s.email || ""} />
      </td>
    </tr>
  );
}

/** The list alone is searched, filtered and paged: the rounds above always stand side by side. */
function People({ data, round, onRound }: { data: UsabilityReport; round: string; onRound: (round: string) => void }) {
  const [query, setQuery] = useState("");
  const [page, setPage] = useState(0);
  const found = visibleSessions(data.sessions, query, round);
  // A refetch may leave fewer pages than the one on screen.
  const at = Math.min(page, Math.max(0, Math.ceil(found.length / PAGE_SIZE) - 1));
  const shown = found.slice(at * PAGE_SIZE, (at + 1) * PAGE_SIZE);
  const rounds = [{ value: "", label: "Mọi vòng" }, ...data.rounds.map((r) => ({ value: String(r), label: `Vòng ${r}` }))];
  return (
    <>
      <div className="adm-toolbar">
        <div className="adm-search">
          <Icon name="search" />
          <label className="visually-hidden" htmlFor="ut-search">
            Tìm theo tên hoặc email
          </label>
          <input
            id="ut-search"
            type="search"
            placeholder="Tìm theo tên hoặc email"
            autoComplete="off"
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setPage(0);
            }}
          />
        </div>
        <Select
          label="Vòng"
          value={round}
          options={rounds}
          onChange={(v) => {
            onRound(v);
            setPage(0);
          }}
        />
      </div>
      {shown.length === 0 && <p className="muted">Không tìm thấy ai.</p>}
      {shown.length > 0 && (
        <TableScroll label="Từng người tham gia">
          <table className="adm-table">
            <thead>
              <tr>
                <th>Người</th>
                <th className="ut-round">Vòng</th>
                {data.tasks.map((t) => (
                  <th key={t.key} title={t.goal}>
                    {taskName(t.key)}
                  </th>
                ))}
                <th className="num">SUS</th>
                <th>Góp ý</th>
              </tr>
            </thead>
            <tbody>
              {shown.map((s) => (
                <Person key={`${s.round}-${s.email}-${s.started_at}`} s={s} tasks={data.tasks} />
              ))}
            </tbody>
          </table>
        </TableScroll>
      )}
      <Pager label="Trang danh sách người tham gia" page={at} pageSize={PAGE_SIZE} shown={shown.length} total={found.length} onPage={setPage} />
    </>
  );
}

/**
 * SCRUM-209, TC2.7: the usability test run inside SpeakUp. The figures by round, then
 * each participant by name and email (to match the survey sheet); the CSV holds the rows.
 */
/** The class the test sends people to: its code shows in the participant's panel. */
function ClassCode({ saved }: { saved: string | null }) {
  const qc = useQueryClient();
  const [code, setCode] = useState(saved ?? "");
  const save = useMutation({
    mutationFn: () => api.put("/api/v1/admin/usability/class-code", { code }),
    onSuccess: (d) => {
      setCode(d.class_code ?? "");
      notify(d.class_code ? `Đã lưu mã của “${d.class_name}”.` : "Đã bỏ mã lớp.", "ok");
      void qc.invalidateQueries({ queryKey: keys.usability });
    },
    onError: (e) => notify(e.message, "error"),
  });
  return (
    <form
      className="ut-admin-code"
      onSubmit={(e) => {
        e.preventDefault();
        save.mutate();
      }}
    >
      <label htmlFor="ut-class-code">Mã lớp hiện cho người tham gia</label>
      <input
        id="ut-class-code"
        value={code}
        onChange={(e) => setCode(e.target.value)}
        placeholder="VD: K7M2QX"
        autoCapitalize="characters"
        spellCheck={false}
        maxLength={20}
      />
      <button type="submit" className="small" disabled={save.isPending} aria-busy={save.isPending || undefined}>
        Lưu
      </button>
    </form>
  );
}

export function UsabilityTab() {
  const [round, setRound] = useState("");
  const q = useQuery({ queryKey: keys.usability, queryFn: () => api.get("/api/v1/admin/usability") });
  const data = q.data;
  const csv = (kind: string) => `/api/v1/admin/usability/export?kind=${kind}${round ? `&round=${round}` : ""}`;

  return (
    <>
      <Panel id="usability-rounds" icon="target" title="Kết quả theo vòng" titleId="usability-rounds-h">
        {data && <ClassCode key={data.class_code ?? ""} saved={data.class_code} />}
        {q.isPending && <Loading rows={4} />}
        {q.isError && <ErrorBox error={q.error} retry={() => q.refetch()} />}
        {data && !data.sessions.length && <Empty icon="target">Chưa có ai nộp phiếu.</Empty>}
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
          <People data={data} round={round} onRound={setRound} />
        </Panel>
      )}
    </>
  );
}
