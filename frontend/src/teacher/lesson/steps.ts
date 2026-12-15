// The lesson builder's rules (D025, M17), kept apart from the drawing so each is
// tested on its own. Moved from static/teach_lesson.js (SCRUM-202): the names, the
// fields each kind of step asks for and how a field's text becomes a step's value.

export type Kind = "read_aloud" | "repeat" | "look_up" | "gap" | "keywords" | "starter" | "picture" | "outline" | "free";
type Stage = "model" | "controlled" | "guided" | "free";

/** A step of the working draft, as the server sends it (lessons/model.py Step) plus its media addresses. */
export interface DraftStep {
  step_id: string;
  kind: Kind;
  title: string;
  instruction: string;
  text: string;
  hint_words: string[];
  answers: string[];
  keywords: string[];
  starter: string;
  outline: string[];
  markers: string[][];
  use_at_least: number;
  min_words: number;
  show_seconds: number;
  prep_seconds: number;
  min_seconds: number;
  max_seconds: number;
  rounds: number[];
  strictness: string;
  model_audio: string | null;
  model_audio_url?: string | null;
  image: string | null;
  image_url?: string | null;
  image_alt: string;
  missions: unknown[];
  tip: string;
  [field: string]: unknown;
}

export interface Draft {
  title: string;
  summary?: string;
  band: string;
  steps: DraftStep[];
  [field: string]: unknown;
}

export interface LintItem {
  level: string;
  message: string;
  step_id?: string | null;
  field?: string | null;
}

export interface LessonMeta {
  published_version?: number | null;
  draft_changed?: boolean;
  updated_at?: string | null;
}

/** `GET /api/v1/teach/lessons/{id}`. */
export interface Loaded {
  lesson: Draft;
  meta: LessonMeta;
  unit: { title: string };
  path: { title: string };
  lint?: LintItem[];
}

/** The same ceiling as the server's lesson model (Lesson.steps). */
export const MAX_STEPS = 12;

export const KIND_NAMES: Record<Kind, string> = {
  read_aloud: "Đọc to có từ gợi ý",
  repeat: "Nghe và nhắc lại",
  look_up: "Đọc rồi nói lại",
  gap: "Đọc đoạn có chỗ trống",
  keywords: "Ghép câu từ từ khóa",
  starter: "Trả lời có khung câu",
  picture: "Mô tả tranh",
  outline: "Nói theo dàn ý",
  free: "Nói tự do",
};

/** The add-step menu, grouped by stage. */
export const KIND_GROUPS: [string, Kind[]][] = [
  ["Mẫu", ["read_aloud", "repeat"]],
  ["Có kiểm soát", ["look_up", "gap"]],
  ["Có hướng dẫn", ["keywords", "starter", "picture", "outline"]],
  ["Tự do", ["free"]],
];

/** One copy with the learner's path and lesson screens (the old common.js STEP_ICONS). */
export const KIND_ICON: Record<Kind, string> = {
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

/** The stage of each kind, as lessons/model.py STAGE_OF (the old common.js STEP_STAGES). */
const STAGE_OF: Record<Kind, Stage> = {
  read_aloud: "model",
  repeat: "model",
  look_up: "controlled",
  gap: "controlled",
  keywords: "guided",
  starter: "guided",
  picture: "guided",
  outline: "guided",
  free: "free",
};
const STAGE_NAMES: Record<Stage, string> = { model: "Mẫu", controlled: "Có kiểm soát", guided: "Có hướng dẫn", free: "Tự do" };
export const stageName = (k: Kind): string => STAGE_NAMES[STAGE_OF[k]];

export const DEFAULT_INSTRUCTION: Record<Kind, string> = {
  read_aloud: "Nghe giọng mẫu (nếu có) rồi đọc to cả đoạn. Từ gợi ý được tô đậm; đọc rõ, đúng nhịp.",
  repeat: "Nghe câu mẫu một lần rồi nhắc lại. Lần thứ hai thử không nhìn chữ.",
  look_up: "Đọc câu trong lúc nó còn hiện. Khi chữ ẩn đi, nhìn lên và nói lại câu.",
  gap: "Đọc to đoạn văn, tự điền từ vào chỗ trống. Có từ trong ngân hàng không dùng đến.",
  keywords: "Nói một hay hai câu của riêng bạn có các từ dưới đây. Mọi dạng của từ đều được tính.",
  starter: "Trả lời câu hỏi, bắt đầu bằng khung câu cho sẵn.",
  picture: "Tả bức tranh bằng vài câu, dùng các từ trong ngân hàng từ.",
  outline: "Chuẩn bị trong thời gian cho phép, rồi nói theo dàn ý. Dùng từ nối để chuyển ý.",
  free: "Nói tự do về đề dưới đây, ba lượt. Mỗi lượt ngắn hơn lượt trước.",
};

/** What each kind of step asks the teacher for, in order. */
export const FIELDS: Record<Kind, string[]> = {
  read_aloud: ["text", "hint_words", "max_seconds"],
  repeat: ["text", "max_seconds"],
  look_up: ["text", "show_seconds", "max_seconds"],
  gap: ["text", "answers", "hint_words", "max_seconds"],
  keywords: ["keywords", "min_words", "max_seconds"],
  starter: ["text", "starter", "keywords", "min_words", "max_seconds"],
  picture: ["text", "hint_words", "use_at_least", "min_words", "image_alt", "max_seconds"],
  outline: ["text", "outline", "markers", "keywords", "prep_seconds", "min_seconds", "max_seconds"],
  free: ["text", "rounds"],
};

const TEXT_LABEL: Partial<Record<Kind, string>> = {
  read_aloud: "Đoạn văn để đọc to (tiếng Anh)",
  repeat: "Câu để nhắc lại (tiếng Anh)",
  look_up: "Câu để đọc rồi nói lại (tiếng Anh)",
  gap: "Đoạn văn có chỗ trống: viết ___ ở mỗi chỗ trống",
  starter: "Câu hỏi (tiếng Anh)",
  picture: "Câu hỏi về bức tranh (không bắt buộc)",
  outline: "Đề bài",
  free: "Đề nói tự do",
};
const LABEL: Record<string, string> = {
  answers: "Đáp án từng chỗ trống, theo thứ tự, cách nhau bằng dấu phẩy. Sinh viên không thấy.",
  starter: "Khung câu mở đầu, ví dụ: In my opinion,",
  outline: "Dàn ý, mỗi dòng một ý",
  markers: "Từ nối theo thứ tự: mỗi dòng một nhóm, các từ cùng nhóm cách nhau bằng /",
  use_at_least: "Dùng ít nhất bao nhiêu từ của ngân hàng (0 = ba từ)",
  min_words: "Số từ tối thiểu (0 = mặc định)",
  show_seconds: "Hiện câu trong bao nhiêu giây",
  prep_seconds: "Thời gian chuẩn bị (giây)",
  min_seconds: "Nói tối thiểu (giây)",
  max_seconds: "Nói tối đa (giây)",
  rounds: "Thời gian từng lượt (giây), cách nhau bằng dấu phẩy. Ví dụ 45, 35, 25 cho kỹ thuật 4/3/2",
  image_alt: "Mô tả ảnh cho người dùng trình đọc màn hình",
};
const LIST_LABEL: Partial<Record<Kind, string>> = {
  read_aloud: "Từ gợi ý được tô đậm, cách nhau bằng dấu phẩy",
  gap: "Ngân hàng từ: đáp án và từ gây nhiễu, cách nhau bằng dấu phẩy",
  picture: "Ngân hàng từ, cách nhau bằng dấu phẩy",
  keywords: "Từ khóa, cách nhau bằng dấu phẩy",
  starter: "Từ nên dùng (không bắt buộc), cách nhau bằng dấu phẩy",
  outline: "Ý cần nhắc tới (không bắt buộc), cách nhau bằng dấu phẩy",
};
const COMMA = new Set(["hint_words", "answers", "keywords"]);
export const NUMBERS = new Set(["use_at_least", "min_words", "show_seconds", "prep_seconds", "min_seconds", "max_seconds"]);
const ENGLISH = new Set(["text", "hint_words", "answers", "keywords", "starter", "markers"]);

export function labelOf(kind: Kind, f: string): string {
  if (f === "text") return TEXT_LABEL[kind] ?? "";
  if (COMMA.has(f) && f !== "answers") return LIST_LABEL[kind] ?? "Danh sách từ";
  return LABEL[f] ?? f;
}

/** The field is English text (the browser spell-checks it so); a topic in Vietnamese is not. */
export const isEnglish = (kind: Kind, f: string): boolean =>
  ENGLISH.has(f) && !(f === "text" && (kind === "outline" || kind === "free"));

/** How a field is drawn: a box of several lines, a number, or one line. */
export function controlOf(kind: Kind, f: string): { as: "textarea"; rows: number } | { as: "number" } | { as: "line" } {
  if (f === "text" || f === "outline" || f === "markers") {
    return { as: "textarea", rows: f === "text" && (kind === "read_aloud" || kind === "gap") ? 6 : 3 };
  }
  return NUMBERS.has(f) ? { as: "number" } : { as: "line" };
}

/** A step's value as the field shows it. */
export function fieldValue(s: DraftStep, f: string): string {
  const v = s[f];
  if (COMMA.has(f) || f === "rounds") return ((v as unknown[] | null) ?? []).join(", ");
  if (f === "outline") return ((v as string[] | null) ?? []).join("\n");
  if (f === "markers") return ((v as string[][] | null) ?? []).map((g) => g.join(" / ")).join("\n");
  return v == null ? "" : String(v);
}

/** What the teacher typed, as the step's value. */
export function parseValue(f: string, raw: string): unknown {
  if (COMMA.has(f)) return raw.split(",").map((w) => w.trim()).filter(Boolean);
  if (f === "outline") return raw.split("\n").map((w) => w.trim()).filter(Boolean);
  if (f === "markers") {
    return raw
      .split("\n")
      .map((line) => line.split("/").map((w) => w.trim()).filter(Boolean))
      .filter((g) => g.length);
  }
  if (f === "rounds") return raw.split(",").map((w) => parseInt(w, 10)).filter((n) => Number.isFinite(n));
  if (NUMBERS.has(f)) return Math.max(0, parseInt(raw, 10) || 0);
  return raw;
}

/**
 * The step with one field changed. The rounds of free speech set its longest turn,
 * so the recorder never stops a round the teacher allowed.
 */
export function withField(s: DraftStep, f: string, raw: string): DraftStep {
  const next: DraftStep = { ...s, [f]: parseValue(f, raw) };
  if (f === "rounds" && next.rounds.length) next.max_seconds = Math.max(...next.rounds);
  return next;
}

/** A new step id, as the server writes them. */
export function newId(): string {
  const bytes = new Uint8Array(5);
  crypto.getRandomValues(bytes);
  return "s" + Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
}

export function newStep(kind: Kind, id: string = newId()): DraftStep {
  return {
    step_id: id,
    kind,
    title: "",
    instruction: DEFAULT_INSTRUCTION[kind],
    text: "",
    hint_words: [],
    answers: [],
    keywords: [],
    starter: "",
    outline: [],
    markers: [],
    use_at_least: 0,
    min_words: 0,
    show_seconds: kind === "look_up" ? 6 : 0,
    prep_seconds: kind === "outline" ? 30 : 0,
    min_seconds: 0,
    max_seconds: kind === "free" ? 60 : 30,
    rounds: kind === "free" ? [60, 45, 35] : [],
    strictness: "normal",
    model_audio: null,
    image: null,
    image_alt: "",
    missions: [],
    tip: "",
  };
}

/** Free speech stays last: a new guided step goes in before it. */
export function insertAt(steps: DraftStep[], kind: Kind): number {
  const lastFree = steps.at(-1)?.kind === "free";
  return kind !== "free" && lastFree ? steps.length - 1 : steps.length;
}

/** The steps with the one at `from` moved to `to`; the same list when `to` is out of range. */
export function moved(steps: DraftStep[], from: number, to: number): DraftStep[] {
  if (to < 0 || to >= steps.length || from === to) return steps;
  const next = steps.slice();
  const [step] = next.splice(from, 1);
  if (step) next.splice(to, 0, step);
  return next;
}

/** How many warnings point at a step. */
export const issuesOf = (lint: LintItem[], stepId: string): number => lint.filter((i) => i.step_id === stepId).length;

/** Where a warning points: "Bước n", or the whole lesson. */
export function whereOf(steps: DraftStep[], item: LintItem): { at: number; label: string } {
  const at = item.step_id ? steps.findIndex((s) => s.step_id === item.step_id) : -1;
  return { at, label: at >= 0 ? `Bước ${at + 1}` : "Cả bài" };
}

/** The server's refusal as one sentence: its own words, or the first field it refused. */
export function errorText(d: unknown): string {
  const detail = (d as { detail?: unknown } | null)?.detail;
  if (typeof detail === "string") return detail.charAt(0).toUpperCase() + detail.slice(1);
  if (Array.isArray(detail) && detail.length) {
    const msg = String((detail[0] as { msg?: unknown })?.msg ?? "").replace(/^Value error, /, "");
    return msg || "Dữ liệu không hợp lệ.";
  }
  return "Không lưu được.";
}

/** Model audio is recorded for the two kinds the student hears first. */
export const takesAudio = (k: Kind): boolean => k === "read_aloud" || k === "repeat";
