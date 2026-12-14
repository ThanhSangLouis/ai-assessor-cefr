import { describe, expect, it } from "vitest";
import { nextExercise, practiceLesson, repeatedExample, speakingNotes } from "./coaching";
import type { ReportData } from "./types";

const answer: ReportData = {
  status: "COMPLETED",
  assessment: { overall_score: 3.2, overall_band: "B1" },
  audio_quality: null,
  speech_recognition: { text: "Because good good good", engine: "", model_version: "",
    words: ["Because", "good", "good", "good"].map((text, i) => ({ text, start_s: i, end_s: i + 1 })) },
};

describe("student report", () => {
  it("only praises words present in the transcript", () => {
    const vocabulary = { total_words: 4, counts: { B1: 3 }, words: { B1: ["good", "career", "cause"] }, band: "B1" as const, needed: 3 };
    const notes = JSON.stringify(speakingNotes({ ...answer, assessment: { ...answer.assessment!, vocabulary } }));
    expect(notes).toContain("good");
    expect(notes).not.toContain("career");
    expect(notes).not.toContain("“cause”");
  });
  it("uses actual examples, including at the start of the recording", () => {
    expect(speakingNotes(answer)[0]?.at).toBe(0);
    expect(repeatedExample(answer)).toContain("“good” xuất hiện 3 lần");
  });
  it("omits unreliable or missing examples", () => {
    expect(speakingNotes({ ...answer, status: "REVIEW_REQUIRED" })).toEqual([]);
    expect(speakingNotes({ ...answer, assessment: null })).toEqual([]);
    const uncertain = { ...answer, speech_recognition: { ...answer.speech_recognition!,
      words: answer.speech_recognition!.words!.map(w => ({ ...w, is_uncertain: true })) } };
    expect(speakingNotes(uncertain)).toEqual([]);
    expect(repeatedExample(uncertain)).toBeUndefined();
  });
  it("suggests an example in context when no weakness was scored", () => {
    const data = { ...answer, speech_recognition: { ...answer.speech_recognition!,
      words: answer.speech_recognition!.words!.slice(0, 2) } };
    expect(nextExercise(data)).toContain("For example");
    expect(nextExercise(data)).toContain("because");
  });
  it("gives a sequencing exercise for a story even with a reason", () => {
    const words = ["First", "because", "finally"].map((text, i) => ({ text, start_s: i, end_s: i + 1 }));
    expect(nextExercise({ ...answer, speech_recognition: { ...answer.speech_recognition!, words } })).toContain("Then");
    expect(nextExercise({ ...answer, speech_recognition: null })).not.toContain("because");
  });
  it("only recommends a matching, accessible lesson", () => {
    const path = { path_id: "p", title: "", lessons_completed: 1, lessons_total: 3,
      units: [{ criterion: "fluency", band: "B1", lessons: ["locked", "completed", "new"].map(status =>
        ({ status, title: "", lesson_id: status })) }] };
    expect(practiceLesson(path, "B1", "fluency")?.lesson_id).toBe("new");
    expect(practiceLesson(path, "B2", "fluency")).toBeUndefined();
    expect(practiceLesson(path, "B1", "accuracy")).toBeUndefined();
  });
});
