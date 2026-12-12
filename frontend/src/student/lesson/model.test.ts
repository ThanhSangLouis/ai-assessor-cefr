import { describe, expect, it } from "vitest";
import { THEMES } from "../path/model";
import {
  completeHere,
  gapSegments,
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
    expect(wordTitle(missed)).toBe("Máy chưa nghe ra; máy nghe thành «cut»");
    const unsure: Word = { text: "walked", status: "unsure", pattern: "ed_ending" };
    expect(wordTitle(unsure)).toBe("Máy nghe ra nhưng chưa chắc · Đuôi -ed");
  });

  it("uses the teacher's mark when there is one", () => {
    const word: Word = { text: "cat", status: "missed", teacher: "heard" };
    expect(wordTitle(word)).toBe("Máy nghe ra");
  });
});

describe("reviewLine", () => {
  const dmy = () => "20/12/2026";
  it("says what happens next to a review item", () => {
    expect(reviewLine({ passed: false }, dmy)).toBe("máy chưa nghe ra, sẽ quay lại vào ngày mai.");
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
