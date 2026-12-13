// The lesson's rules and words, with no drawing in them: which words the text highlights, how a
// step's round is limited and resumed, what counts as passed, what is said about the cost of a
// recording. model.test.ts checks these; the components only place what this file answers.
import { THEMES } from "../path/model";
import type { AttemptResult, Meter, Signal, Step, Word } from "./types";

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
        ? `Chưa nhận ra từ này. Nghe giống «${w.said}»`
        : "Chưa nhận ra"
      : st === "unsure"
        ? w.said
          ? `Chưa rõ, nghe giống «${w.said}»`
          : "Chưa nghe rõ"
        : "Đã nhận ra";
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
  if (!i.passed) return "chưa nghe rõ, bạn sẽ ôn lại vào ngày mai.";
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

/** A speaking window is the available time, not the minimum needed to pass. */
export function goalRow(signal: Signal, limit?: number) {
  const { key, value, target, text } = signal;
  const label = signal.label || text || "";
  const raw = { label: text || label, score: "" };
  if (value == null || target == null || key === "starter" || (key === "time_used" && limit == null)) return raw;
  if (key === "time_used" && limit != null) {
    return { label: "Thời gian nói", score: `${Math.round(value)}/${limit} giây` };
  }
  if (signal.unit === "%" || key === "mission_read_aloud") {
    return { label, score: `${Math.round(value * 100)}% / ${Math.round(target * 100)}%` };
  }
  if (key === "mission_max_pause" || key === "mission_speak_seconds") return raw;
  const labels: Record<string, string> = {
    mission_unique_words: "Số từ khác nhau",
    mission_use_words: "Từ khóa gợi ý",
    bank: "Từ gợi ý đã dùng",
  };
  if (key?.startsWith("mission_") && !labels[key]) return raw;
  const unit = key === "gaps" || key === "markers" ? "" : " từ";
  return { label: labels[key ?? ""] ?? label, score: `${value}/${target}${unit}` };
}

/** State what was observed, without treating uncertain recognition as a mistake. */
export function goalComment(s: Signal, kind?: Step["kind"]) {
  const { key, value, target, met } = s;
  if (key === "description") return s.text;
  if (key === "time_used" || key === "mission_speak_seconds") {
    if (value == null) return s.text || s.label;
    const seconds = value.toLocaleString("vi-VN");
    return !met && target != null
      ? `Bạn mới nói được ${seconds} giây, cần ít nhất ${target.toLocaleString("vi-VN")} giây.`
      : `Bạn đã nói ${seconds} giây.`;
  }
  if (key === "starter") return met ? "Bạn đã mở đầu đúng khung câu." : "Chưa nhận ra phần mở đầu theo mẫu.";
  if (value == null) return s.text || s.label;
  const need = !met && target != null ? `, cần ít nhất ${target}` : "";
  switch (key) {
    case "coverage":
    case "content":
    case "mission_read_aloud": {
      const words = key === "content" ? "từ chính của câu" : kind === "repeat" ? "từ trong câu mẫu" : "từ trong bài đọc";
      if (value === 0) return kind === "repeat" || key === "content"
        ? "Chưa nhận ra các từ trong câu mẫu." : "Chưa nhận ra các từ trong bài đọc.";
      const threshold = !met && target != null ? ` Cần đạt ${Math.round(target * 100)}%.` : "";
      return `Bản ghi khớp với ${Math.round(value * 100)}% số ${words}.${threshold}`;
    }
    case "hints":
      return met ? `Bạn đã đọc đủ ${value} từ gợi ý.` : `Đã nhận ra ${value} từ gợi ý${need}.`;
    case "keywords":
    case "bank":
      if (!value && !met) return `Chưa nhận ra từ gợi ý nào${need}.`;
      if (met && value === target) return `Bạn đã dùng đủ ${value} từ ${key === "bank" ? "gợi ý" : "khóa"}.`;
      return `Bạn đã dùng ${value} từ ${key === "bank" ? "gợi ý" : "khóa"}${need}.`;
    case "words": return `Câu trả lời có ${value} từ${need}.`;
    case "words_after": return `Bạn nói thêm ${value} từ sau phần mở đầu${need}.`;
    case "gaps": return !value && !met ? `Chưa điền đúng chỗ nào${need}.` : s.text || `Bạn đã điền đúng ${value} chỗ trống${need}.`;
    case "markers": return !value && !met ? `Chưa nhận ra các từ nối theo thứ tự gợi ý${need}.` : `Bạn đã dùng ${value} từ nối đúng thứ tự${need}.`;
    case "mission_past_verbs": return `Nhận ra ${value} động từ ở thì quá khứ${need}.`;
    case "mission_conditionals": return `Nhận ra ${value} cấu trúc điều kiện với “if”${need}.`;
    case "mission_max_pause": {
      if (met && value === 0) return "Bạn nói liền mạch, không có khoảng dừng dài.";
      const max = !met && target != null ? `, mục tiêu là không quá ${target.toLocaleString("vi-VN")} giây` : "";
      return `Bạn dừng lâu nhất ${value.toLocaleString("vi-VN")} giây${max}.`;
    }

    default: return s.text || s.label;
  }
}

export function practiceTip(tip?: string | null) {
  return tip?.replace(/^Đạt\. Máy chưa nghe ra «([^»]+)».+$/, "Thử đọc lại câu có từ “$1”. Nói chậm hơn một chút để từ này nghe rõ hơn.")
    .replace(/^Máy nghe ra đủ ý\. /, "")
    .replace(/^Bài nói đi đúng dàn ý\. /, "")
    .replace(/^Máy chưa nghe thấy/, "Chưa nghe rõ")
    .replace(/^Máy nhận dạng gặp lỗi\./, "Chưa xử lý được âm thanh.")
    .replace(/^(Đạt|Tốt)\. /, "")
    .replace(/máy chưa nghe ra/g, "chưa nghe rõ")
    .replace(/Máy chưa nghe ra/g, "Chưa nghe rõ");
}

export function feedbackTitle(result: AttemptResult) {
  if (!result.measured) return "Chưa thể đánh giá bản ghi này";
  if (result.passed) return "Bạn đã đạt yêu cầu!";
  const failed = (key: string) => result.signals?.some(s => s.key === key && s.met === false);
  if (failed("description")) return "Thử tả tranh bằng câu đầy đủ";
  if (failed("starter")) return "Hãy bắt đầu bằng khung câu";
  if (failed("gaps")) return "Thử lại chỗ trống chưa đúng";
  if (failed("markers")) return "Chú ý thứ tự các từ nối";
  if (failed("keywords") || failed("bank") || failed("mission_use_words")) return "Bạn cần dùng thêm từ gợi ý";
  if (failed("time_used") || failed("mission_speak_seconds")) return "Bạn cần nói thêm một chút";
  if (failed("words_after") || failed("words")) return "Hãy nói thêm một ý";
  if (failed("mission_max_pause")) return "Thử nối các ý liền mạch hơn";
  if (failed("content") || failed("coverage")) return "Một số từ chưa nghe rõ";
  return "Bạn chưa đạt yêu cầu lần này";
}

// Saved attempts may predate the more specific guidance.
export function attemptTip(result: AttemptResult) {
  if (!result.measured) return practiceTip(result.tip) || "Kiểm tra micrô rồi thử ghi âm lại.";
  const gap = result.gaps?.find(g => g.status !== "correct");
  if (gap && result.tip?.startsWith("Bạn chọn đúng từ cho các chỗ trống")) {
    return `Thử đọc lại câu có chỗ trống ${gap.index + 1}. Chọn từ phù hợp với nghĩa của cả câu.`;
  }
  return practiceTip(result.tip);
}

export function neutralChange(text: string) {
  return text.replace(/, tốt hơn lượt đầu$/, "");
}

/** Use measured goal flags for coaching; the step verdict still belongs to the server. */
export function speakingFeedback(result: AttemptResult, round: number, next?: number, first?: AttemptResult) {
  const signals = result.signals ?? [];
  const goals = signals.filter(s => s.met != null && (s.label || s.text));
  const count = goals.filter(s => s.met).length;
  const all = count === goals.length;
  const pauses = signals.find(s => s.key === "pauses_per_min")?.value;
  const seconds = goals.find(s => s.key === "time_used")?.value;
  const baseline = first?.signals?.find(s => s.key === "time_used")?.value;
  const shorter = round > 1 && baseline != null && seconds != null ? Math.round(baseline - seconds) : 0;
  const change = result.changes?.[0];
  const comparison = shorter > 0
    ? `Bạn đã nói ngắn hơn lượt đầu ${shorter} giây. Nghe lại xem bạn có giữ đủ ý chính không nhé.`
    : round > 1 && change ? neutralChange(change) : undefined;
  // The round floor is mandatory. Easy lessons may also set an optional duration goal.
  const floor = goals.find(s => s.key === "time_used");
  const mission = goals.find(s => s.key === "mission_speak_seconds");
  const duration = floor && mission && !result.passed && (mission.target ?? 0) > (floor.target ?? 0)
    ? mission : floor ?? mission;
  const points = goals.filter(s =>
    (s.key !== "time_used" && s.key !== "mission_speak_seconds") || s === duration
  ).map(s => {
    const { value, target, key } = s;
    let text = goalComment(s);
    if (value != null && target != null) {
      if (key === "time_used" && s.met && pauses === 0) {
        text = "Không có khoảng ngừng nào từ 1 giây trở lên.";
      }
      if (key === "mission_use_words") {
        text = s.met
          ? `Bạn đã dùng ${value} từ khóa${value > target ? `, vượt yêu cầu ${target} từ` : ""}.`
          : `Bạn đã dùng ${value} trong số ${target} từ khóa cần dùng.`;
      }
      if (key === "mission_unique_words") {
        text = s.met ? `Bạn đã dùng ${value} từ khác nhau.` : `Bạn đã dùng ${value} từ khác nhau, cần ít nhất ${target} từ.`;
      }
    }
    return { met: s.met, text };
  }).sort((a, b) => Number(a.met) - Number(b.met));
  const missing = (key: string) => goals.find(s => s.key === key && !s.met);
  const time = duration?.met === false ? duration : undefined;
  const keywords = missing("mission_use_words");
  let advice = practiceTip(result.tip);
  if (keywords && keywords.value != null && keywords.target != null) {
    advice = `Thử dùng thêm ${keywords.target - keywords.value} từ gợi ý. Với mỗi từ, hãy kể một ví dụ ngắn.`;
  } else if (time?.target != null) {
    advice = "Hãy thêm một ví dụ cho ý vừa nói. Bạn có thể bắt đầu bằng “For example, …”.";
  } else if (missing("mission_unique_words")) {
    advice = "Thử thay những từ lặp lại bằng từ đồng nghĩa và thêm chi tiết cho từng ý.";
  } else if (missing("mission_max_pause")) {
    advice = "Ghi nhớ vài từ khóa rồi nối các ý bằng “because”, “so” hoặc “then” để bớt ngập ngừng.";
  } else if (missing("mission_past_verbs")) {
    advice = "Kể lại một việc đã xảy ra. Thử dùng “went”, “saw” hoặc “visited”.";
  } else if (missing("mission_conditionals")) {
    advice = "Thử nói một câu theo mẫu “If I could …, I would …”.";

  } else if (all && next != null && next < (seconds ?? 0)) {
    advice = `Kể lại trong ${next} giây. Giữ các ý chính và lược bớt chi tiết phụ.`;
  }
  const success = count === 1 ? "Bạn đã đạt mục tiêu!" : `Bạn đã đạt cả ${count} mục tiêu!`;
  const title = result.passed && all ? success : `Bạn đã đạt ${count}/${goals.length} mục tiêu`;
  return { title, points, comparison, advice, keywords, all };
}
