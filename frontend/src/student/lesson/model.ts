// The lesson's rules and words, with no drawing in them: which words the text highlights, how a
// step's round is limited and resumed, what counts as passed, what is said about the cost of a
// recording. model.test.ts checks these; the components only place what this file answers.
import { THEMES } from "../path/model";
import type { AttemptResult, Meter, Step, Word } from "./types";

/** The kinds whose unheard words come back in the review, as on the server (WORD_REVIEW_KINDS). */
export const REVIEWED_KINDS: readonly string[] = ["read_aloud", "gap", "keywords", "starter"];

/** The icon of each kind of step, as on the path (D027). */
export const STEP_ICONS: Record<string, string> = {
  read_aloud: "book-open",
  repeat: "headphones",
  look_up: "eye-off",
  gap: "puzzle",
  keywords: "key",
  starter: "message",
  picture: "image",
  outline: "list",
  free: "chat",
};

/** The Vietnamese-learner patterns the machine can name (D039). */
export const PRONUNCIATION_NAMES: Record<string, string> = {
  ed_ending: "Đuôi -ed",
  s_ending: "Đuôi -s, -es",
  final_consonant: "Âm cuối",
  th_sound: "Âm th (/θ/, /ð/)",
  cluster: "Cụm phụ âm đầu",
};

/** The companion's line of each band's world (D093). */
export const STAGE_SAYS: Record<string, string> = {
  A1: "Không cần hoàn hảo. Cứ bắt đầu bằng một câu!",
  A2: "Kể thêm một chi tiết nữa là câu chuyện sống động hơn.",
  B1: "Nối các ý bằng because, so, then nhé.",
  B2: "Nêu ý kiến, rồi cho một ví dụ của chính bạn.",
  C1: "So sánh hai mặt trước khi chốt quan điểm.",
  C2: "Nói tự nhiên như đang trò chuyện với bạn bè.",
};

/** The world a band belongs to: its scene, its name and its companion's line. Unknown bands are the first world. */
export function worldOf(band: string): { band: string; world: string; name: string; say: string } {
  const key = THEMES[band] ? band : "A1";
  const theme = THEMES[key] ?? { title: "Rừng xanh", world: "forest" };
  return { band: key, world: theme.world, name: theme.title, say: STAGE_SAYS[key] ?? "" };
}

/** The recording's limit for this step: a free step's round, or the step's own maximum. */
export function limitOf(step: Step, round: number): number {
  if (step.kind !== "free") return step.max_seconds ?? 60;
  const limits = step.round_limits ?? [];
  return limits[Math.min(round, limits.length) - 1] ?? 60;
}

/** The round a free step opens on: the one after the last round it had, when there is one left. */
export function resumeRound(step: Step, last: AttemptResult | undefined): number {
  const limits = step.round_limits ?? [];
  if (step.kind === "free" && last?.round && last.round < limits.length) return last.round + 1;
  return 1;
}

export interface TextSegment {
  text: string;
  hint: boolean;
}

/**
 * The text split where the hint words are, whole words in any case, longest first: each hint
 * word is marked, and nothing else is. One pass over the raw text; React escapes each piece.
 */
export function hintSegments(text: string, words: readonly string[] | undefined): TextSegment[] {
  const list = (words ?? []).map((w) => w.trim()).filter(Boolean);
  if (!list.length) return [{ text, hint: false }];
  const alts = [...list]
    .sort((a, b) => b.length - a.length)
    .map((w) => w.replace(/[.*+?^${}()|[\]\\]/g, "\\$&").replace(/\s+/g, "\\s+"));
  const out: TextSegment[] = [];
  let last = 0;
  for (const m of text.matchAll(new RegExp(`\\b(?:${alts.join("|")})\\b`, "gi"))) {
    const at = m.index ?? 0;
    if (at > last) out.push({ text: text.slice(last, at), hint: false });
    out.push({ text: m[0], hint: true });
    last = at + m[0].length;
  }
  if (last < text.length) out.push({ text: text.slice(last), hint: false });
  return out;
}

export interface GapSegment {
  text: string;
  /** The number of a blank (1, 2, …), when this segment is one. */
  blank?: number;
}

/** The text split at its blanks ("___"), each numbered in order. */
export function gapSegments(text: string): GapSegment[] {
  const out: GapSegment[] = [];
  let n = 0;
  let last = 0;
  for (const m of text.matchAll(/_{3,}/g)) {
    const at = m.index ?? 0;
    if (at > last) out.push({ text: text.slice(last, at) });
    n += 1;
    out.push({ text: `(${n})`, blank: n });
    last = at + m[0].length;
  }
  if (last < text.length) out.push({ text: text.slice(last) });
  return out;
}

export type StepState = "passed" | "tried" | "todo";

/** A step is passed once any attempt passed, as the server counts it; tried when there is a result. */
export function stateOf(stepId: string, passed: ReadonlySet<string>, results: Record<string, AttemptResult>): StepState {
  if (passed.has(stepId)) return "passed";
  return results[stepId] ? "tried" : "todo";
}

/**
 * Whether a lesson is complete by the server's rule: enough steps passed and every free step spoken.
 * Used where the server has not said so (a teacher's preview).
 */
export function completeHere(
  steps: readonly Step[],
  passed: ReadonlySet<string>,
  results: Record<string, AttemptResult>,
  ratio: number,
): boolean {
  const passedCount = steps.filter((s) => passed.has(s.step_id)).length;
  // As on the server: a free step counts once speech was measured in it.
  const spoke = (r: AttemptResult | undefined) => !!r && r.measured === true && (r.speaking_s ?? 0) > 0;
  const freeDone = steps.filter((s) => s.kind === "free").every((s) => spoke(results[s.step_id]));
  return steps.length > 0 && passedCount >= ratio * steps.length - 1e-9 && freeDone;
}

/** The words a review must bring back: the unheard ones and the gaps the learner got wrong, at most six per step. */
export function missedWords(
  steps: readonly Step[],
  results: Record<string, AttemptResult>,
  previewMode: boolean,
): string[] {
  const missed: string[] = [];
  for (const s of steps) {
    const r = results[s.step_id];
    if (previewMode || !r || !REVIEWED_KINDS.includes(s.kind)) continue;
    const words = [
      ...(r.missing ?? []),
      ...(r.gaps ?? []).filter((g) => g.status !== "correct").map((g) => g.expected ?? ""),
    ];
    for (const w of words.slice(0, 6)) if (w && !missed.includes(w)) missed.push(w);
  }
  return missed;
}

/** The words a step leans on (its hints and keywords, at most six), or its markers, and its tip. */
export function keepWords(step: Step): { words: string[]; fromMarkers: boolean } {
  const words = [...new Set([...(step.hint_words ?? []), ...(step.keywords ?? [])].map((w) => w.trim()).filter(Boolean))].slice(0, 6);
  const markers = (step.markers ?? []).map((g) => g.join(" / ")).filter(Boolean);
  return words.length ? { words, fromMarkers: false } : { words: markers, fromMarkers: true };
}

/** What a word's mark says: the machine's mark, or the teacher's when there is one. */
export function markOf(w: Word): "heard" | "unsure" | "missed" {
  return w.teacher ?? w.status;
}

/** The title a word carries in the feedback: what the machine heard of it, and the pattern it shows when it shows one. */
export function wordTitle(w: Word): string {
  const st = markOf(w);
  const title =
    st === "missed"
      ? w.said
        ? `Máy chưa nghe ra; máy nghe thành «${w.said}»`
        : "Máy chưa nghe ra"
      : st === "unsure"
        ? w.said
          ? `Chưa chắc: máy nghe «${w.said}»`
          : "Máy nghe ra nhưng chưa chắc"
        : "Máy nghe ra";
  // The Vietnamese-learner pattern this word shows, when the machine sees one (D039).
  const named = w.pattern && st !== "heard" ? PRONUNCIATION_NAMES[w.pattern] : undefined;
  return named ? `${title} · ${named}` : title;
}

/** Why a gap was marked as it was, in words. */
export const GAP_NAMES: Record<string, string> = {
  correct: "đúng",
  distractor: "từ khác trong ngân hàng",
  other: "từ khác",
  missing: "chưa nghe ra từ nào",
};

/** What happens next to a review item, in words. `dmy` is the date writer. */
export function reviewLine(i: { word?: string | null; passed: boolean; done?: boolean; due?: string | null }, dmy: (iso: string) => string): string {
  if (!i.passed) return "máy chưa nghe ra, sẽ quay lại vào ngày mai.";
  if (i.done) return "đã ôn đủ ba lần, không cần ôn nữa.";
  return `đã nhớ, lần ôn tới vào ngày ${dmy(i.due ?? "")}.`;
}

/** The lesson's cost line for a metered deployment (D094, D106); null when there is nothing to say. */
export function meterText(q: Meter | null | undefined): string | null {
  if (!q || !q.metering) return null;
  const minute = Number(q.minute_runs ?? 0);
  const left = q.left_today ?? 0;
  const cap = q.daily_cap ?? 0;
  if (!(minute > 0)) {
    // D106: free up to the day's limit; only the limit is worth saying.
    if (q.free_locked) return "Xác minh email ở trang Tài khoản để học lộ trình miễn phí.";
    if (left <= 0) return `Hôm nay bạn đã ghi âm đủ ${cap} lần, mai học tiếp nhé.`;
    return `Luyện trong lộ trình miễn phí · hôm nay còn ${left}/${cap} lần ghi âm.`;
  }
  const price = `${minute.toLocaleString("vi-VN")} lượt mỗi phút nói`;
  if (left <= 0) return `Hôm nay bạn đã ghi âm đủ ${cap} lần, mai học tiếp nhé.`;
  if (q.free_locked) return `Xác minh email ở trang Tài khoản để có ${q.free_per_day ?? 0} lần ghi âm miễn phí mỗi ngày. Hiện tính ${price}.`;
  if ((q.free_left_today ?? 0) > 0) return `Hôm nay còn ${q.free_left_today}/${q.free_per_day ?? 0} lần ghi âm miễn phí, sau đó ${price}.`;
  return `Đã hết lần ghi âm miễn phí hôm nay: ${price}, bạn còn ${Number(q.runs_left ?? 0).toLocaleString("vi-VN")} lượt.`;
}
