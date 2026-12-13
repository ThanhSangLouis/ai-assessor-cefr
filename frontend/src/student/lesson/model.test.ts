import { describe, expect, it } from "vitest";
import { THEMES } from "../path/model";
import {
  completeHere,
  gapSegments,
  goalRow,
  goalComment,
  feedbackTitle,
  attemptTip,
  practiceTip,
  speakingFeedback,
  hintSegments,
  keepWords,
  limitOf,
  meterText,
  missedWords,
  resumeRound,
  reviewLine,
  stateOf,
  wordTitle,
  worldOf,
} from "./model";
import type { AttemptResult, Meter, Step, Word } from "./types";

const step = (over: Partial<Step> = {}): Step => ({
  step_id: "s1",
  kind: "read_aloud",
  kind_name: "Đọc",
  stage: "warm",
  stage_name: "Khởi động",
  display_title: "Tiêu đề",
  min_seconds: 5,
  max_seconds: 30,
  ...over,
});

describe("hintSegments", () => {
  it("marks each hint word, whole and in any case, and nothing else", () => {
    expect(hintSegments("I went to the market yesterday.", ["went", "MARKET"])).toEqual([
      { text: "I ", hint: false },
      { text: "went", hint: true },
      { text: " to the ", hint: false },
      { text: "market", hint: true },
      { text: " yesterday.", hint: false },
    ]);
  });

  it("does not mark a word inside another word", () => {
    expect(hintSegments("cats and category", ["cat"])).toEqual([
      { text: "cats and category", hint: false },
    ]);
  });

  it("returns the whole text when there are no hint words", () => {
    expect(hintSegments("plain", undefined)).toEqual([{ text: "plain", hint: false }]);
    expect(hintSegments("plain", [" "])).toEqual([{ text: "plain", hint: false }]);
  });
});

describe("gapSegments", () => {
  it("numbers the blanks in order", () => {
    expect(gapSegments("She ___ to school ___ day.")).toEqual([
      { text: "She " },
      { text: "(1)", blank: 1 },
      { text: " to school " },
      { text: "(2)", blank: 2 },
      { text: " day." },
    ]);
  });
});

describe("limitOf and resumeRound", () => {
  it("gives a step its own maximum, and a free step the limit of its round", () => {
    expect(limitOf(step({ max_seconds: 30 }), 1)).toBe(30);
    const free = step({ kind: "free", round_limits: [60, 40, 20] });
    expect(limitOf(free, 2)).toBe(40);
    expect(limitOf(free, 9)).toBe(20);
    expect(limitOf(step({ kind: "free", max_seconds: undefined }), 1)).toBe(60);
  });

  it("resumes a free step on the round after its last one", () => {
    const free = step({ kind: "free", round_limits: [60, 40, 20] });
    expect(resumeRound(free, { round: 1 } as AttemptResult)).toBe(2);
    expect(resumeRound(free, { round: 3 } as AttemptResult)).toBe(1);
    expect(resumeRound(free, undefined)).toBe(1);
    expect(resumeRound(step(), { round: 1 } as AttemptResult)).toBe(1);
  });
});

describe("stateOf and completeHere", () => {
  it("reads a step as passed, tried or to do", () => {
    const passed = new Set(["a"]);
    const results = { b: { measured: true } as AttemptResult };
    expect(stateOf("a", passed, results)).toBe("passed");
    expect(stateOf("b", passed, results)).toBe("tried");
    expect(stateOf("c", passed, results)).toBe("todo");
  });

  it("completes a lesson at the pass ratio once every free step is spoken", () => {
    const steps = [step({ step_id: "s1" }), step({ step_id: "s2", kind: "free" })];
    const passed = new Set(["s1"]);
    const spoke = { s2: { measured: true, speaking_s: 12 } as AttemptResult };
    expect(completeHere(steps, passed, spoke, 0.5)).toBe(true);
    expect(completeHere(steps, passed, spoke, 1)).toBe(false);
    expect(completeHere(steps, passed, {}, 0.5)).toBe(false);
  });
});

describe("missedWords", () => {
  it("brings back the unheard words and the wrong gaps of the reviewed kinds", () => {
    const steps = [
      step({ step_id: "s1" }),
      step({ step_id: "g1", kind: "gap" }),
      step({ step_id: "r1", kind: "repeat" }),
    ];
    const results = {
      s1: { missing: ["cat", "dog"] } as AttemptResult,
      g1: {
        gaps: [
          { index: 0, status: "missing", expected: "ran" },
          { index: 1, status: "correct", expected: "sat" },
        ],
      } as AttemptResult,
      r1: { missing: ["never"] } as AttemptResult,
    };
    expect(missedWords(steps, results, false)).toEqual(["cat", "dog", "ran"]);
  });

  it("brings back nothing in a teacher's preview, and at most six words a step", () => {
    const steps = [step({ step_id: "s1" })];
    const many = { s1: { missing: ["a", "b", "c", "d", "e", "f", "g", "h"] } as AttemptResult };
    expect(missedWords(steps, many, true)).toEqual([]);
    expect(missedWords(steps, many, false)).toEqual(["a", "b", "c", "d", "e", "f"]);
  });
});

describe("keepWords", () => {
  it("keeps the hint words and keywords, without repeats, at most six", () => {
    expect(keepWords(step({ hint_words: ["a", "b"], keywords: ["b", "c"] }))).toEqual({
      words: ["a", "b", "c"],
      fromMarkers: false,
    });
  });

  it("falls back to the markers when a step has no words", () => {
    expect(keepWords(step({ markers: [["however", "but"]] }))).toEqual({
      words: ["however / but"],
      fromMarkers: true,
    });
    expect(keepWords(step())).toEqual({ words: [], fromMarkers: true });
  });
});

describe("wordTitle", () => {
  it("says what the machine heard, and the pattern it shows", () => {
    const missed: Word = { text: "cat", status: "missed", said: "cut" };
    expect(wordTitle(missed)).toBe("Chưa nhận ra từ này. Nghe giống «cut»");
    const unsure: Word = { text: "walked", status: "unsure", pattern: "ed_ending" };
    expect(wordTitle(unsure)).toBe("Chưa nghe rõ · Đuôi -ed");
  });

  it("uses the teacher's mark when there is one", () => {
    const word: Word = { text: "cat", status: "missed", teacher: "heard" };
    expect(wordTitle(word)).toBe("Đã nhận ra");
  });
});

describe("reviewLine", () => {
  const dmy = () => "20/12/2026";
  it("says what happens next to a review item", () => {
    expect(reviewLine({ passed: false }, dmy)).toBe("chưa nghe rõ, bạn sẽ ôn lại vào ngày mai.");
    expect(reviewLine({ passed: true, done: true }, dmy)).toBe("đã ôn đủ ba lần, không cần ôn nữa.");
    expect(reviewLine({ passed: true, due: "2026-12-20" }, dmy)).toBe("đã nhớ, lần ôn tới vào ngày 20/12/2026.");
  });
});

describe("meterText", () => {
  const base: Meter = { metering: true, minute_runs: 0, left_today: 3, daily_cap: 5 };

  it("says nothing when the deployment does not meter", () => {
    expect(meterText(null)).toBeNull();
    expect(meterText({ metering: false })).toBeNull();
  });

  it("tells a free learner what is left today, and when the day's limit is reached", () => {
    expect(meterText(base)).toBe("Luyện trong lộ trình miễn phí · hôm nay còn 3/5 lần ghi âm.");
    expect(meterText({ ...base, left_today: 0 })).toBe("Hôm nay bạn đã ghi âm đủ 5 lần, mai học tiếp nhé.");
    expect(meterText({ ...base, free_locked: true })).toBe(
      "Xác minh email ở trang Tài khoản để học lộ trình miễn phí.",
    );
  });

  it("names the price once the free recordings of the day are gone", () => {
    const paid: Meter = {
      ...base,
      minute_runs: 100,
      free_per_day: 5,
      free_left_today: 0,
      runs_left: 10,
    };
    expect(meterText(paid)).toBe("Đã hết lần ghi âm miễn phí hôm nay: 100 lượt mỗi phút nói, bạn còn 10 lượt.");
  });
});

describe("worldOf", () => {
  it("gives a band its scene and its companion's line; an unknown band is the first world", () => {
    const b2 = worldOf("B2");
    expect(b2.band).toBe("B2");
    expect(b2.world).toBe(THEMES.B2?.world);
    expect(b2.name).toBe(THEMES.B2?.title);
    expect(worldOf("ZZ").band).toBe("A1");
  });
});

describe("lesson feedback", () => {
  it("uses the round limit rather than the minimum passing time", () => {
    expect(goalRow({ key: "time_used", value: 40.6, target: 22 }, 55).score).toBe("41/55 giây");
  });

  it("keeps zero detected words distinct from missing data", () => {
    const signal = { key: "mission_use_words", target: 4, text: "Dùng 4 từ" };
    expect(goalRow({ ...signal, value: 0 }).score).toBe("0/4 từ");
    expect(goalRow(signal)).toEqual({ label: signal.text, score: "" });
  });

  it("preserves counts above target and converts coverage ratios to percentages", () => {
    expect(goalRow({ key: "mission_unique_words", value: 81, target: 55 }).score).toBe("81/55 từ");
    expect(goalRow({ key: "coverage", value: 0.84, target: 0.7, unit: "%" }).score).toBe("84% / 70%");
  });
});

describe("speaking feedback", () => {
  const first = { passed: true, signals: [
    { key: "time_used", label: "Thời gian", value: 71.6, target: 30, met: true },
    { key: "pauses_per_min", value: 0 },
    { key: "mission_use_words", label: "Từ khóa", value: 6, target: 4, met: true },
  ] };

  it("uses measured strengths and suggests a shorter retelling", () => {
    const feedback = speakingFeedback(first, 1, 55);
    expect(feedback.title).toContain("cả 2 mục tiêu");
    expect(feedback.points[0]?.text).toContain("Không có khoảng ngừng");
    expect(feedback.points[1]?.text).toContain("vượt yêu cầu 4 từ");
    expect(feedback.advice).toContain("55 giây");
  });

  it("prioritizes a missed goal and compares measured speech, not round limits", () => {
    const result = { signals: [
      { key: "time_used", label: "Thời gian", value: 52, target: 30, met: true },
      { key: "mission_use_words", label: "Từ khóa", value: 1, target: 4, met: false },
    ] };
    const feedback = speakingFeedback(result, 2, 40, first);
    expect(feedback.points[0]?.met).toBe(false);
    expect(feedback.advice).toContain("thêm 3 từ");
    expect(feedback.comparison).toContain("20 giây");
    expect(speakingFeedback(result, 2).comparison).toBeUndefined();
    expect(feedback.points[1]?.text).not.toContain("Không có khoảng ngừng");
  });
});

describe("guided lesson feedback", () => {
  it("explains coverage without confusing the goal with the score", () => {
    expect(goalComment({ key: "coverage", value: 0.9, target: 0.75, met: true })).toContain("90%");
    expect(goalComment({ key: "coverage", value: 0.6, target: 0.75, met: false })).toContain("Cần đạt 75%");
    expect(practiceTip("Đạt. Máy chưa nghe ra «some»: đọc lại câu có từ này, rõ từng từ.")).toContain("“some”");
  });

  it("keeps a missing frame distinct from a short answer", () => {
    expect(goalComment({ key: "starter", met: false })).toContain("mở đầu");
    expect(goalComment({ key: "words_after", value: 2, target: 5, met: false })).toContain("cần ít nhất 5");
  });
});

describe("actionable feedback", () => {
  it("explains a short recording without mistaking the round limit for the goal", () => {
    const result = { measured: true, passed: false, signals: [
      { key: "bank", label: "Từ", value: 4, target: 4, met: true },
      { key: "time_used", label: "Thời gian", value: 25, target: 30, met: false },
    ] };
    expect(feedbackTitle(result)).toContain("nói thêm");
    expect(goalComment(result.signals[0]!)).toContain("đủ 4");
    expect(goalComment(result.signals[1]!)).toContain("25 giây, cần ít nhất 30 giây");
    expect(speakingFeedback(result, 1, 55).advice).toContain("For example");
  });

  it("does not treat a shorter recording as evidence of improvement", () => {
    const result = { changes: ["Tốc độ tăng, tốt hơn lượt đầu"] };
    expect(speakingFeedback(result, 2).comparison).toBe("Tốc độ tăng");
  });

  it("preserves a pass while pointing to the missing blank in a saved attempt", () => {
    const result = { measured: true, passed: true, tip: "Bạn chọn đúng từ cho các chỗ trống.",
      gaps: [{ index: 1, status: "missing" as const }] };
    expect(feedbackTitle(result)).toContain("đạt yêu cầu");
    expect(attemptTip(result)).toContain("chỗ trống 2");
    expect(feedbackTitle({ measured: false })).toContain("Chưa thể đánh giá");
  });
});

it("shows a single actionable duration when a separate speaking mission is present", () => {
  const signals = [
    { key: "time_used", label: "Lượt", value: 4, target: 15, met: false },
    { key: "mission_speak_seconds", label: "Bài", value: 4, target: 20, met: false },
  ];
  const feedback = speakingFeedback({ measured: true, passed: false, signals }, 1);
  expect(feedback.points).toHaveLength(1);
  expect(feedback.points[0]?.text).toContain("20 giây");
  expect(goalComment({key: "mission_max_pause", met: true, value: 0})).not.toContain("0 giây");
});
