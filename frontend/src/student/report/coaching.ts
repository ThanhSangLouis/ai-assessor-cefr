import type { PathView } from "../path/types";
import type { ReportData, Transcript, VocabularyProfile } from "./types";

// Preserve the scoring profile. Only quote examples found in this recording.
export function verifiedWords(v: VocabularyProfile, transcript?: Transcript | null) {
  const source = transcript?.text || transcript?.words?.map(w => w.text).join(" ") || "";
  const normalize = (text: string) => text.toLowerCase().replace(/’/g, "'").replace(/[^a-z'-]+/g, " ").trim();
  const tokens = " " + normalize(source) + " ";
  return Object.fromEntries(Object.entries(v.words).map(([band, words]) =>
    [band, words.filter(word => normalize(word) && tokens.includes(" " + normalize(word) + " "))]));
}

export function practiceLesson(path: PathView | null | undefined, band?: string | null, skill?: string) {
  if (!band || !skill) return;
  const matches = path?.units.flatMap(unit => unit.lessons.filter(lesson =>
    (lesson.band ?? unit.band) === band && (lesson.criterion ?? unit.criterion) === skill &&
    ["started", "new", "completed"].includes(lesson.status ?? "")
  )) ?? [];
  return matches.find(l => l.status !== "completed") ?? matches[0];
}

export function speakingNotes(data: ReportData) {
  const a = data.assessment;
  if (a?.overall_score == null || data.status !== "COMPLETED") return [];
  const words = data.speech_recognition?.words ?? [];
  const notes: { text: string; at?: number }[] = [];
  const links = new Map<string, number>();
  for (const w of words) {
    const word = w.text.toLowerCase().replace(/[^a-z]/g, "");
    if (!w.is_uncertain && /^(because|however|although|therefore|finally|firstly|moreover|instead)$/.test(word)) {
      if (!links.has(word)) links.set(word, w.start_s);
    }
  }
  if (links.size) {
    const examples = [...links.keys()].slice(0, 3).map(w => `“${w}”`).join(", ");
    notes.push({ text: `Bạn đã dùng từ nối ${examples}.`, at: [...links.values()][0] });
  }
  const vocab = a.vocabulary;
  const levelWords = a.overall_band && vocab && verifiedWords(vocab, data.speech_recognition)[a.overall_band];
  if (levelWords?.length) {
    const examples = levelWords.slice(0, 3).map(w => `“${w}”`).join(", ");
    notes.push({ text: `Bài nói có từ vựng ở mức ${a.overall_band}, như ${examples}.` });
  }
  return notes;
}

export function repeatedExample(data: ReportData) {
  const counts = new Map<string, number>();
  for (const w of data.speech_recognition?.words ?? []) {
    const word = w.text.toLowerCase().replace(/[^a-z]/g, "");
    if (!w.is_uncertain && /^(good|bad|nice|very|really|great|interesting|important|thing|things)$/.test(word))
      counts.set(word, (counts.get(word) ?? 0) + 1);
  }
  const hit = [...counts].sort((a, b) => b[1] - a[1])[0];
  if (!hit || hit[1] < 3) return;
  return `“${hit[0]}” xuất hiện ${hit[1]} lần trong bản chép lời. Thử diễn đạt lại một câu có từ này sao cho cụ thể hơn.`;
}

/** A practice suggestion is not a diagnosis when no weak criterion was scored. */
export function nextExercise(data: ReportData) {
  const repeated = repeatedExample(data);
  if (repeated) return repeated;
  const words = data.speech_recognition?.words ?? [];
  const known = words.filter(w => !w.is_uncertain).map(w => w.text.toLowerCase().replace(/[^a-z]/g, ""));
  const text = known.join(" ");
  if (known.includes("first") && known.includes("finally"))
    return "Thử kể lại theo ba mốc “First”, “Then”, “Finally”, mỗi mốc một câu.";
  if (known.includes("because") && !text.includes("for example"))
    return "Sau câu có “because”, thêm một ví dụ với “For example, …”.";
  if (known.includes("however"))
    return "Thử nói hai ý trái ngược, ngắt nhẹ trước “however”.";
  if (known.includes("prefer") || text.includes("i think"))
    return "Nêu một lý do cho lựa chọn của bạn bằng “because …”.";
  if (known.includes("yesterday") || text.includes("last week"))
    return "Kể lại sự việc theo thứ tự, rồi kết thúc bằng cảm nhận của bạn.";
  return "Chọn một ý chính, rồi thêm một ví dụ từ trải nghiệm của bạn.";
}
