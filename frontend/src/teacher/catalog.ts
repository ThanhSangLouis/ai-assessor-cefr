// What the teacher screens name the same way the learner screens do (the old common.js
// window.ui): bands, topics, criteria and the stage of each kind of lesson step.
// Written once here so a screen never reads them off `window`.

export const BANDS = ["A1", "A2", "B1", "B2", "C1", "C2"] as const;
export type Band = (typeof BANDS)[number];

/** A band from a form field (a <select> of BANDS, or a link's query); anything else is none. */
export const asBand = (value: unknown): Band | null => BANDS.find((b) => b === value) ?? null;

/** topic -> [name, icon]; the names are lessons/model.py TOPIC_NAMES. */
export const TOPICS: Record<string, [string, string]> = {
  daily_life: ["Đời sống hằng ngày", "house"],
  education: ["Giáo dục", "cap"],
  travel: ["Du lịch", "plane"],
  career: ["Nghề nghiệp", "briefcase"],
  food: ["Ẩm thực", "bowl"],
  health: ["Sức khoẻ", "heart"],
  technology: ["Công nghệ", "chip"],
  environment: ["Môi trường", "leaf"],
  people: ["Con người", "users"],
  society: ["Xã hội", "news"],
};

/** The criterion a unit or a lesson practises, as a short name (the old common.js PRACTICE_NAMES). */
export const PRACTICE_NAMES: Record<string, string> = {
  fluency: "Độ trôi chảy",
  coherence: "Mạch lạc",
  range: "Vốn từ",
  accuracy: "Ngữ pháp",
  phonology: "Phát âm dễ nghe",
};

/** The criterion as the select lists it, with the English name beside it. */
export const CRITERIA: [string, string][] = [
  ["fluency", "Độ trôi chảy (Fluency)"],
  ["coherence", "Mạch lạc (Coherence)"],
  ["range", "Vốn từ (Range)"],
  ["accuracy", "Ngữ pháp (Accuracy)"],
  ["phonology", "Phát âm dễ nghe (Phonology)"],
];

/** The pronunciation sounds a composed path can aim at. */
export const PATTERNS: [string, string][] = [
  ["final_consonant", "Âm cuối"],
  ["ed_ending", "Đuôi -ed"],
  ["s_ending", "Đuôi -s, -es"],
  ["th_sound", "Âm th"],
  ["cluster", "Cụm phụ âm đầu"],
];

/** The stage (the colour of the mini ladder) of each kind of lesson step. */
export const STEP_STAGES: Record<string, string> = {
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

export const practiceName = (criterion: string | null | undefined): string => (criterion && PRACTICE_NAMES[criterion]) || "";

/** The topic class of a unit's card: its topic when it has a known one, else "none". */
export const topicOf = (u: { topic?: string | null }): string => (u.topic && TOPICS[u.topic] ? u.topic : "none");
