// The report's rules and words, with no drawing in them: what a measurement means, how a
// result is worded, which numbers go on which card. Everything here is checked by
// model.test.ts. The screens only place what this file answers.
//
// HONESTY NOTE (kept from the old report.js, which this replaces). The scorer is trained on
// ONE overall label per response, so there is one estimate, not five per-aspect
// judgements, and `coverage` is the share of measurements that could be computed, not a
// confidence. Nothing here prints a per-aspect score, and "Đầy đủ dữ liệu" says what the
// share is.
import type { Band } from "../types";
import type { Assessment, BandPosition, Limits, RecognisedWord, ReportData, WindowScore } from "./types";

export const CRITERION_NAMES: Record<string, string> = {
  fluency: "Độ trôi chảy",
  coherence: "Độ mạch lạc",
  range: "Phạm vi ngôn ngữ",
  accuracy: "Độ chính xác",
  phonology: "Phát âm",
};

/** What the pipeline actually measures for each aspect (mirrors CRITERION_FEATURES in scoring/scorer.py). */
export const ASPECT_MEASURES: Record<string, string> = {
  range: "Số từ khác nhau, độ đa dạng từ vựng, độ dài trung bình của từ.",
  accuracy: "Mức độ máy nghe rõ từng từ.",
  fluency: "Tốc độ nói, số lần và độ dài các quãng ngừng.",
  coherence:
    "Số kiểu từ nối khác nhau trong bản chép lời. Mức đủ dữ liệu tính theo tổng số từ, " +
    "độ dài các đoạn nói liền mạch và tổng thời lượng.",
  phonology: "Mức độ máy nghe rõ và tỷ lệ im lặng trong bản ghi.",
};

/** Aspects whose measurements are only an indirect proxy: said plainly, not left for the reader to assume. */
export const ASPECT_CAVEATS: Record<string, string> = {
  accuracy:
    "Đây là mức tự tin của bộ nhận dạng tiếng nói, không phải phép kiểm tra ngữ pháp. " +
    "Máy nghe không rõ có thể do phát âm, mà cũng có thể do micro hoặc tiếng ồn.",
  phonology:
    "Hệ thống không chấm phát âm theo âm vị. Chỉ số này suy ra từ việc máy nghe rõ đến đâu, " +
    "nên chịu ảnh hưởng của chất lượng bản ghi.",
  coherence: "Máy chỉ đếm từ nối, không biết từ nối có nối đúng ý hay cả bài có được sắp xếp rõ ràng không.",
};

export const EVIDENCE_KIND_NAMES: Record<string, string> = {
  pause: "ngừng dài",
  filler: "từ ngập ngừng",
  low_confidence_word: "từ máy nghe không rõ",
  lexical: "vốn từ",
  connector: "từ nối",
};

export const INDICATOR_NAMES: Record<string, string> = {
  log_uniq: "Số từ khác nhau (log)",
  ttr: "Tỉ lệ từ khác nhau",
  mean_word_len: "Độ dài từ trung bình",
  asr_conf_mean: "Độ rõ khi máy nghe",
  asr_conf_geo: "Độ rõ khi máy nghe (trung bình nhân)",
  words_per_sec: "Tốc độ nói",
  vad_articulation_rate: "Tốc độ phát âm",
  vad_mean_pause: "Độ dài khoảng ngừng",
  vad_pause_per_min: "Số lần ngừng mỗi phút",
  vad_long_pause_ratio: "Tỉ lệ ngừng dài",
  n_words: "Số từ",
  vad_mean_seg_len: "Độ dài đoạn nói liền",
  total_dur: "Thời lượng",
  vad_silence_ratio: "Tỉ lệ im lặng",
};

/** The icon of each aspect's comment (the sprite's names). */
export const COMMENT_MARKS: Record<string, string> = {
  fluency: "clock",
  range: "book-open",
  coherence: "layers",
  accuracy: "headphones",
  phonology: "volume",
};

/** The place of a result inside its band, in words (D078). */
export const PLACE: Record<string, string> = { low: "Đầu band", mid: "Giữa band", high: "Cuối band" };

/** Heights of the six band blocks of the product's mark (D031, D059). */
export const BAND_HEIGHTS: Record<Band, number> = { A1: 34, A2: 46, B1: 58, B2: 70, C1: 82, C2: 94 };

export const VOCAB_BANDS: readonly string[] = ["B1", "B2", "C1", "C2"];
export const BASIC_BANDS: readonly string[] = ["A1", "A2"];
/** How many words of a band a row shows before the rest folds away. */
export const WORDS_SHOWN = 12;
/** Windows further apart than this say the single figure hides two different performances. */
export const SPREAD_DISAGREE = 0.8;

/** "m:ss" for a length in seconds. */
export function clock(seconds: number): string {
  const s = Math.floor(seconds);
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
}

/** "Đủ phép đo" / "Thiếu phép đo" / "Không đo được": the share of one aspect's measurements that could be computed. */
export function completeness(c: number | null | undefined): { percent: number | null; full: boolean } {
  if (c == null) return { percent: null, full: false };
  const percent = Math.round(c * 100);
  return { percent, full: percent >= 100 };
}

/** Where the result stands inside its band, in words, and how far the next one is. */
export function bandPlace(p: BandPosition): string {
  const where = PLACE[p.part] ?? "";
  return p.part === "high" && p.next ? `${where}, sắp lên ${p.next}` : where;
}

/** Where a measurement stands among the reference answers, read as "tốt hơn khoảng N%". */
export function standingPercent(percentile: number, higherIsBetter: boolean): number {
  const standing = higherIsBetter ? percentile : 1 - percentile;
  return Math.round(standing * 100);
}

/** The words of one band as a row of the words card, with the rest folded away. */
export interface VocabRow {
  band: string;
  count: number;
  /** The first dozen, A to Z. */
  shown: string[];
  /** The rest the result holds, folded behind the toggle. */
  folded: string[];
  /** Words of the band the result does not list: counted, not shown. */
  unlisted: number;
  /** The toggle's label: every word not shown. */
  more: string;
}

/** The bands that have words, A to Z in each row; a band the answer does not use is left out. */
export function vocabRows(
  bands: readonly string[],
  counts: Record<string, number> | undefined,
  words: Record<string, string[]> | undefined,
): VocabRow[] {
  return bands
    .filter((b) => Number(counts?.[b] ?? 0) > 0)
    .map((b) => {
      const listed = [...(words?.[b] ?? [])].sort((x, y) => x.localeCompare(y, "en"));
      const folded = listed.slice(WORDS_SHOWN);
      const unlisted = Math.max(Number(counts?.[b] ?? 0) - listed.length, 0);
      return {
        band: b,
        count: Number(counts?.[b] ?? 0),
        shown: listed.slice(0, WORDS_SHOWN),
        folded,
        unlisted,
        more: `và ${folded.length + unlisted} từ khác`,
      };
    });
}

/** How the vocabulary band reads in the result card. */
export function vocabBandName(band: Band): string {
  return band === "A2" ? "A1–A2" : band === "C1" ? "C1 trở lên" : band;
}

/** The recording in four numbers, read off the recording and the transcript (D100). */
export interface RecordingFacts {
  seconds: number | null;
  words: number;
  unclear: number;
  perMinute: number | null;
}

export function recordingFacts(d: ReportData): RecordingFacts {
  const seconds = d.audio_quality?.duration_ms ? d.audio_quality.duration_ms / 1000 : null;
  const words: RecognisedWord[] = d.speech_recognition?.words ?? [];
  const perMinute = seconds && words.length ? Math.round(words.length / (seconds / 60)) : null;
  return { seconds, words: words.length, unclear: words.filter((w) => w.is_uncertain).length, perMinute };
}

/** The window strip: each window's share of the recording's length (the windows tile it). */
export function windowTotal(ws: WindowScore[]): number {
  return ws[ws.length - 1]?.end_s ?? 0;
}

export function windowWidth(w: WindowScore, total: number, count: number): number {
  return total ? ((w.end_s - w.start_s) / total) * 100 : 100 / count;
}

/** The notice for windows whose scores disagree (SPREAD_DISAGREE), or false when they agree. */
export function spreadIsWide(spread: number | null | undefined): boolean {
  return spread != null && spread >= SPREAD_DISAGREE;
}

/** The reason an answer was not scored, in words a learner can act on (FR-09, FR-28). */
export function reasonHint(code: string, limits: Limits): string | undefined {
  return HINTS(limits)[code];
}

/** A report whose result has no assessment yet reads as an empty one. */
export const EMPTY_ASSESSMENT: Assessment = { overall_score: null, overall_band: null };

/** Said where a recording is not English: the notice is the same for a learner and for staff. */
export const NOT_ENGLISH =
  "Bản ghi có vẻ không phải tiếng Anh nên hệ thống không chấm. Giảng viên sẽ nghe lại.";

export function HINTS(limits: Limits): Record<string, string> {
  return {
    AUDIO_TOO_SHORT:
      `Bài nói ngắn hơn ${limits.minSeconds} giây. Hãy nói dài hơn, ` + "khoảng 30 giây trở lên để chấm ổn định.",
    AUDIO_TOO_LONG: `Bài nói dài hơn ${limits.maxSeconds} giây. Hãy rút gọn lại.`,
    AUDIO_TOO_LARGE:
      `File vượt quá ${limits.maxMib} MiB, hoặc giải mã ra quá lớn ` +
      "(tần số mẫu quá cao hay quá nhiều kênh). Hãy ghi âm ngay trên trang, " +
      "hoặc xuất lại bản ghi tối đa 48 kHz.",
    WRONG_SAMPLE_RATE: "File không ở tần số 16 kHz. Hãy xuất lại đúng định dạng.",
    HIGH_SILENCE_RATIO: "Bản ghi có quá nhiều khoảng lặng. Hãy thu ở nơi yên tĩnh và nói liên tục hơn.",
    CLIPPING_DETECTED: "Âm thu quá to nên bị méo. Hãy để micro xa miệng hơn hoặc giảm mức thu.",
    LOW_SNR: "Tiếng ồn nền lấn át giọng nói. Hãy thu ở nơi yên tĩnh hơn.",
    ASR_FAILED: "Hệ thống không nhận dạng được bản ghi này.",
    ASR_EMPTY_TRANSCRIPT: "Không nghe được lời nói nào trong bản ghi.",
    PROCESSING_INTERRUPTED: "Quá trình xử lý bị gián đoạn. Hãy nộp lại bài.",
    LANGUAGE_NOT_ENGLISH: NOT_ENGLISH,
  };
}

/**
 * The word being spoken at `t`, given the words' start times in order. A word runs until the
 * next one starts, and the search starts from `from` (the last word found: a seek may go either
 * way, so it walks both directions). -1 before the first word.
 */
export function wordAt(starts: number[], t: number, from: number): number {
  let i = from < 0 ? 0 : from;
  while (i + 1 < starts.length && (starts[i + 1] ?? Infinity) <= t) i += 1;
  while (i > 0 && (starts[i] ?? Infinity) > t) i -= 1;
  return (starts[i] ?? Infinity) > t ? -1 : i;
}

/** The learner's own list says which task this answer was for (the "Nói lại đề này" link). */
export function taskOf(list: { response_id: string; task_id?: string | null }[] | undefined, responseId: string): string | null {
  return list?.find((r) => r.response_id === responseId)?.task_id ?? null;
}

/** Where "say it again" goes: the submit page on this task. */
export function againHref(taskId: string | null): string {
  return taskId ? `/?task=${encodeURIComponent(taskId)}` : "/";
}

/** The band blocks of the mark, the estimated band taking the accent. */
export function podiumItems(band: Band | null | undefined): { label: Band; h: number; cls: string }[] {
  return (Object.keys(BAND_HEIGHTS) as Band[]).map((b) => ({
    label: b,
    h: BAND_HEIGHTS[b],
    cls: b === band ? "is-band" : "is-dim",
  }));
}
