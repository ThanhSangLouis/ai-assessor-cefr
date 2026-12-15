// The rules of the one-response review screen (FR-29..31, SDD R-10), kept apart from the
// drawing so each is tested on its own. Moved from static/review_one.js (SCRUM-202).
import type { ReviewAssessment, ReviewEvidence, ReviewResponse, ReviewWindow } from "../types";

/** The CEFR qualitative aspects, as the report and the review screen name them (the old common.js CRITERION_NAMES). */
export const CRITERION_NAMES: Record<string, string> = {
  fluency: "Độ trôi chảy",
  coherence: "Độ mạch lạc",
  range: "Phạm vi ngôn ngữ",
  accuracy: "Độ chính xác",
  phonology: "Phát âm",
};

export const criterionName = (c: string): string => CRITERION_NAMES[c] ?? c;

/** Kinds of evidence drawn on the recording strip. */
export const TIMELINE_KINDS: Record<string, string> = {
  pause: "Ngừng dài",
  filler: "Từ ngập ngừng",
  low_confidence_word: "Từ máy nghe không rõ",
  lexical: "Vốn từ",
  connector: "Từ nối",
};

/** Reasons a teacher writes again and again: one click inserts one, still editable. */
export const QUICK_REASONS = [
  "Đã nghe lại toàn bài, kết quả máy hợp lý.",
  "Máy đánh giá thấp hơn thực tế.",
  "Máy đánh giá cao hơn thực tế.",
];

export const BANDS = ["A1", "A2", "B1", "B2", "C1", "C2"];

/** The API enforces it too; the screen mirrors the rule rather than relaxing it. */
export const MIN_REASON = 5;

/** Above this gap between the highest and lowest cut, the cuts disagree. */
export const SPREAD_DISAGREE = 0.8;

/** Evidence cards under the transcript; the strip shows every mark. */
export const EVIDENCE_SHOWN = 6;

/** Seconds as m:ss. */
export function mmss(seconds: number | null | undefined): string {
  const s = Math.max(0, Math.floor(Number(seconds) || 0));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
}

/**
 * SCRUM-187: which responses take a decision. One waiting for a teacher, and a finished
 * one that only the machine stands behind; a decision is made once.
 */
export function takesDecision(d: ReviewResponse): boolean {
  const a = d.assessment;
  if (d.status === "REVIEW_REQUIRED") return true;
  return d.status === "COMPLETED" && !!a && a.overall_score != null && !a.teacher_verified;
}

/**
 * SCRUM-189: "no result" is decided from the score and the band, not from a missing
 * object: a result with neither is no result either. There is nothing to agree with.
 */
export const noResult = (a: ReviewAssessment | null | undefined): boolean =>
  a?.overall_score == null && a?.overall_band == null;

/** Where "← …" leads: the class roster (SCRUM-187), one class's queue (SCRUM-182), or the queue. */
export function backLink(search: string): { href: string; label: string } {
  const q = new URLSearchParams(search);
  const roster = q.get("roster") ?? "";
  const klass = q.get("class") ?? "";
  if (roster) return { href: `/teach/classes/${encodeURIComponent(roster)}`, label: "← Lớp" };
  if (klass) return { href: `/teach/review?class=${encodeURIComponent(klass)}`, label: "← Hàng đợi duyệt" };
  return { href: "/teach/review", label: "← Hàng đợi duyệt" };
}

/** The cuts of a long recording as widths of one strip, in percent of the whole. */
export function windowWidths(ws: ReviewWindow[]): number[] {
  const total = ws.at(-1)?.end_s || 0;
  return ws.map((w) => (total ? ((w.end_s - w.start_s) / total) * 100 : 100 / ws.length));
}

/** The criteria measured on less than the whole recording, with how much. */
export function partialCoverage(a: ReviewAssessment): { criterion: string; percent: number }[] {
  return (a.criteria ?? [])
    .map((c) => ({ criterion: c.criterion, value: c.coverage ?? c.confidence }))
    .filter((c): c is { criterion: string; value: number } => c.value != null && c.value < 1)
    .map((c) => ({ criterion: c.criterion, percent: Math.round(c.value * 100) }));
}

export interface Mark {
  kind: string;
  name: string;
  start: number;
  length: number;
  /** Percent of the strip, two decimals, as the style wants it. */
  left: string;
  width: string;
}

/**
 * The recording as one ruled strip: a mark is exactly as long as what it marks.
 * `duration` is the player's, when it knows it; else the last evidence ends the strip.
 */
export function timeline(evidence: ReviewEvidence[], duration: number): { total: number; marks: Mark[] } {
  const ev = evidence.filter((e) => e.start_s != null) as (ReviewEvidence & { start_s: number })[];
  const ends = ev.map((e) => e.end_s ?? e.start_s);
  const total = Number.isFinite(duration) && duration > 0 ? duration : Math.max(0, ...ends);
  if (!ev.length || !total) return { total: 0, marks: [] };
  const pct = (t: number) => `${Math.min(100, Math.max(0, (t / total) * 100)).toFixed(2)}%`;
  const marks = ev.map((e) => {
    const end = e.end_s ?? e.start_s;
    return {
      kind: e.kind,
      name: TIMELINE_KINDS[e.kind] ?? CRITERION_NAMES[e.criterion] ?? e.kind,
      start: e.start_s,
      length: end - e.start_s,
      left: pct(e.start_s),
      width: pct(end - e.start_s),
    };
  });
  return { total, marks };
}

/**
 * The word being spoken at `t`: a word ends where the next one begins. A word with no
 * start never lights. -1 before the first word.
 */
export function wordAt(starts: (number | null)[], t: number): number {
  let found = -1;
  for (let i = 0; i < starts.length; i += 1) {
    const s = starts[i];
    if (s == null) continue;
    if (s <= t) found = i;
    else break;
  }
  return found;
}

/**
 * SCRUM-187: a band moved without a number leaves the response with no score a level
 * can use (report/level.py), so say it while the teacher can still add one.
 */
export const bandNeedsScore = (a: ReviewAssessment | null | undefined, band: string, score: string): boolean =>
  a?.overall_score != null && !!band && band !== a.overall_band && !score;

/** A quick reason goes after what is written. */
export const withReason = (written: string, text: string): string => (written.trim() ? `${written.trim()} ${text}` : text);

export interface Decision {
  reason: string;
  new_score?: number;
  new_band?: string;
}

/** The body of a decision: agreeing or closing sends the reason alone. */
export function decisionBody(reason: string, score: string, band: string, agree: boolean): Decision {
  const body: Decision = { reason };
  if (agree) return body;
  if (score) body.new_score = parseFloat(score);
  if (band) body.new_band = band;
  return body;
}

/** US-15: after a save the next response nobody holds opens, in the class the teacher came from. */
export function nextAfterSave(
  queue: { response_id: string; locked_by?: string | null }[],
  current: string,
  classId: string,
): string {
  const inClass = classId ? `?class=${encodeURIComponent(classId)}` : "";
  const next = queue.find((x) => x.response_id !== current && !x.locked_by);
  return (next ? `/teach/review/${next.response_id}` : "/teach/review") + inClass;
}
