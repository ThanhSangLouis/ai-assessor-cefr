// The parts every student screen shares (SCRUM-156..161): the page that wears the
// banner of the learner's world, the centred state panel, the card title and the
// response row. They render the same classes as the approved design
// (results_stage.css, practice_stage.css), so the stylesheets are unchanged.
import { useQuery } from "@tanstack/react-query";
import { useEffect, useRef, type ReactNode } from "react";
import { api, ApiError } from "../api/client";
import { Icon } from "../ui/Icon";
import { statusName } from "./legacy";
import type { Bands, Health, ResultRow, Task } from "./types";

// ---------------------------------------------------------------- world (D093)

/** Which world a band belongs to, as on the roadmap (the retired student_stage.js). */
const WORLDS: Record<string, string> = {
  A1: "forest",
  A2: "volcano",
  B1: "snow",
  B2: "river",
  C1: "desert",
  C2: "flowers",
};

const isLearner = () => document.body.classList.contains("role-student");

/**
 * The world of the band the learner studies: their band path, else where their
 * latest assessment put them, else A1. Staff (who open /account) stay in A1: the
 * band path is a learner's (STUDENT_ONLY) and would only answer 403.
 */
function useWorld(): string {
  const { data } = useQuery({
    queryKey: ["learn", "bands"],
    queryFn: () => api.get("/api/v1/learn/bands") as Promise<Bands>,
    enabled: isLearner(),
    retry: false,
  });
  const band = data?.plan?.goal?.band_from || data?.suggested_from || "A1";
  return WORLDS[band] ?? "forest";
}

// The charts are drawn in their own units and scale with the card; their labels
// keep the same size on the screen (12px) at any width.
function sizeChartLabels(page: HTMLElement) {
  page.querySelectorAll<SVGSVGElement>("svg.trend-chart").forEach((svg) => {
    const scale = svg.getBoundingClientRect().width / svg.viewBox.baseVal.width;
    if (scale > 0) svg.querySelectorAll("text").forEach((t) => (t.style.fontSize = `${12 / scale}px`));
  });
}

/** The page: `#rs-page`, its world on `data-world` (results_stage.css picks the painting). */
export function StagePage({ className = "", children }: { className?: string; children: ReactNode }) {
  const world = useWorld();
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const page = ref.current;
    if (!page) return;
    const paint = () => requestAnimationFrame(() => sizeChartLabels(page));
    const watch = new MutationObserver(paint);
    watch.observe(page, { childList: true, subtree: true });
    window.addEventListener("resize", paint);
    paint();
    return () => {
      watch.disconnect();
      window.removeEventListener("resize", paint);
    };
  }, []);
  return (
    <div ref={ref} className={`rs-page ${className}`.trim()} id="rs-page" data-world={world}>
      {children}
    </div>
  );
}

/** The banner: an optional eyebrow, the h1, an optional sentence. */
export function Hero({ eyebrow, title, lede }: { eyebrow?: string; title: string; lede?: string }) {
  return (
    <header className="rs-hero">
      <div className="rs-hero-copy">
        {eyebrow && <span className="pr-eyebrow">{eyebrow}</span>}
        <h1>{title}</h1>
        {lede && <p>{lede}</p>}
      </div>
    </header>
  );
}

/** The two pages that share the "Kết quả" entry, and the way between them (D068). */
export function ResultsNav({ current }: { current: "progress" | "mine" }) {
  return (
    <>
      <p className="rs-crumb">
        <span aria-hidden="true">‹</span>Kết quả
      </p>
      <nav className="subnav" aria-label="Kết quả">
        <a href="/my-progress" aria-current={current === "progress" ? "page" : undefined}>
          Tiến độ
        </a>
        <a href="/my-responses" aria-current={current === "mine" ? "page" : undefined}>
          Bài đã nộp
        </a>
      </nav>
    </>
  );
}

/** The heading every card keeps, whatever its body shows. */
export function CardTitle({ icon, text, id, tabIndex }: { icon: string; text: ReactNode; id?: string; tabIndex?: number }) {
  return (
    <h2 id={id} className="rs-title" tabIndex={tabIndex}>
      <Icon name={icon} />
      <span>{text}</span>
    </h2>
  );
}

type StateKind = "empty" | "error" | "success" | "sample";
const STATE_ICON: Record<StateKind, string> = { empty: "inbox", error: "alert", success: "check-circle", sample: "chart" };

/** A centred panel: an icon, a title, one sentence, optional actions. */
export function StatePanel({
  kind = "empty",
  title,
  body,
  actions,
  compact = false,
}: {
  kind?: StateKind;
  title: string;
  body?: string;
  actions?: ReactNode;
  compact?: boolean;
}) {
  return (
    <div className={`rs-state ${kind}${compact ? " compact" : ""}`} role={kind === "error" ? "alert" : undefined}>
      <div className="rs-state-art" aria-hidden="true">
        <Icon name={STATE_ICON[kind]} />
      </div>
      <h3>{title}</h3>
      {body && <p>{body}</p>}
      {actions && <div className="rs-state-actions">{actions}</div>}
    </div>
  );
}

/** A card that could not load: a panel says so and offers a reload. */
export function LoadError({ title }: { title: string }) {
  return (
    <StatePanel
      kind="error"
      title={title}
      body="Kiểm tra kết nối rồi tải lại trang."
      compact
      actions={
        <button type="button" className="rs-ghost" onClick={() => window.location.reload()}>
          Tải lại
        </button>
      }
    />
  );
}

/** Grey bars while a list loads. */
export function SkeletonList({ rows = 3 }: { rows?: number }) {
  return (
    <div className="rs-skeleton-list">
      {Array.from({ length: rows }, (_, i) => (
        <span key={i} />
      ))}
    </div>
  );
}

// ---------------------------------------------------------------- rows

/** "3,62": the way a Vietnamese reader writes a score. */
export const score = (v: number | null | undefined): string => Number(v).toFixed(2).replace(".", ",");

// Statuses with no score yet, so the row links to the progress screen; and
// AC-09.2: for a rejected or failed response no number is shown in any form.
const PENDING = ["QUEUED", "RUNNING"];
const NO_SCORE = ["REJECTED", "FAILED"];

/**
 * One response as a row: the task, its status, its result, the way on. `when` is
 * the line under the title; `bandText` the band as the page writes it ("B1 cuối").
 */
export function ResponseRow({ r, title, when, bandText }: { r: ResultRow; title: string; when: string; bandText: string }) {
  const id = encodeURIComponent(r.response_id);
  const pending = PENDING.includes(r.status);
  const failed = NO_SCORE.includes(r.status);
  const pill = failed ? "bad" : r.status === "COMPLETED" ? "good" : "wait";
  const hasScore = !failed && r.overall_score != null;
  // A teacher may grade with a band alone (no score): it still shows, with the
  // same verified/estimate label (FR-21).
  const hasResult = hasScore || (!failed && r.overall_band != null);
  const label = r.teacher_verified ? (
    <small className="verified">
      <Icon name="check-circle" />
      Đã xác nhận
    </small>
  ) : (
    <small>
      <Icon name="info" />
      Máy ước lượng
    </small>
  );
  let result: ReactNode = (
    <span className="rs-no-score" aria-label="Chưa có điểm">
      —
    </span>
  );
  if (hasScore) {
    result = (
      <>
        <strong>
          {score(r.overall_score)} <span>/ 6{bandText ? ` · ${bandText}` : ""}</span>
        </strong>
        {label}
      </>
    );
  } else if (hasResult) {
    result = (
      <>
        <strong>{r.overall_band}</strong>
        {label}
      </>
    );
  }
  return (
    <article className={`rs-row${hasResult ? "" : " no-score"}`}>
      <div className="rs-task">
        <span className="rs-row-icon" aria-hidden="true">
          <Icon name={failed ? "alert" : pending ? "hourglass" : "file-check"} />
        </span>
        <div className="rs-task-copy">
          <b>{title}</b>
          <small>{when}</small>
        </div>
      </div>
      <div className="rs-row-status">
        <span className={`rs-pill ${pill}`}>{statusName(r.status)}</span>
      </div>
      <div className="rs-result">{result}</div>
      <a className="rs-row-action" href={pending ? `/responses/${id}/progress` : `/responses/${id}`}>
        {pending ? "Tiến trình" : failed ? "Xem lý do" : "Báo cáo"}
        <Icon name="chevron-right" />
      </a>
    </article>
  );
}

export function TableHead() {
  return (
    <div className="rs-table-head" aria-hidden="true">
      <span>Bài nói</span>
      <span>Trạng thái</span>
      <span>Kết quả</span>
      <span />
    </div>
  );
}

// ---------------------------------------------------------------- shared reads

/**
 * Task titles: "P3" means nothing to a student. A failed call keeps the ids, so it
 * never fails the screen.
 */
export function useTaskTitles(): { titles: Record<string, string>; ready: boolean } {
  const q = useQuery({
    queryKey: ["tasks"],
    queryFn: async () => {
      try {
        return (await api.get("/api/v1/tasks")) as Task[];
      } catch {
        return [] as Task[];
      }
    },
  });
  const titles: Record<string, string> = {};
  for (const t of q.data ?? []) titles[t.task_id] = t.title;
  return { titles, ready: !q.isPending };
}

/** Whether the server can transcode a browser recording (ffmpeg), for the recorder. */
export const useRecordingEnabled = (): boolean | undefined =>
  useQuery({
    queryKey: ["health"],
    queryFn: async () => {
      try {
        return (await api.get("/api/v1/health")) as Health;
      } catch {
        return {} as Health;
      }
    },
    select: (h) => !!h.recording_enabled,
  }).data;

/**
 * The server's own sentence for a failed call (FastAPI's `detail`), the client's
 * own for a lost connection or too many tries, else `fallback`.
 */
export function messageOf(error: unknown, fallback: string): string {
  if (error instanceof ApiError && (error.fromServer || error.status === 0 || error.status === 429)) return error.message;
  return fallback;
}
