import { describe, expect, it } from "vitest";
import {
  againHref,
  bandPlace,
  clock,
  completeness,
  podiumItems,
  reasonHint,
  recordingFacts,
  spreadIsWide,
  standingPercent,
  taskOf,
  vocabRows,
  wordAt,
  windowWidth,
  WORDS_SHOWN,
} from "./model";
import type { Limits, ReportData } from "./types";

const LIMITS: Limits = { minSeconds: 20, maxSeconds: 300, maxMib: 25 };

describe("clock", () => {
  it("writes a length as m:ss, dropping the fraction", () => {
    expect(clock(0)).toBe("0:00");
    expect(clock(59.9)).toBe("0:59");
    expect(clock(65)).toBe("1:05");
    expect(clock(600)).toBe("10:00");
  });
});

describe("completeness", () => {
  it("is unknown when the aspect could not be measured", () => {
    expect(completeness(null)).toEqual({ percent: null, full: false });
    expect(completeness(undefined)).toEqual({ percent: null, full: false });
  });

  it("is full only when every measurement could be computed, rounding 99.9 up", () => {
    expect(completeness(0.999)).toEqual({ percent: 100, full: true });
    expect(completeness(0.5)).toEqual({ percent: 50, full: false });
  });
});

describe("bandPlace", () => {
  it("names where in the band the result stands, and the next band from the top", () => {
    expect(bandPlace({ part: "low", share: 0.1, band: "B1", next: "B2" })).toBe("Đầu band");
    expect(bandPlace({ part: "mid", share: 0.5, band: "B1", next: "B2" })).toBe("Giữa band");
    expect(bandPlace({ part: "high", share: 0.9, band: "B1", next: "B2" })).toBe("Cuối band, sắp lên B2");
    expect(bandPlace({ part: "high", share: 0.9, band: "C2", next: null })).toBe("Cuối band");
  });
});

describe("standingPercent", () => {
  it("reads a measurement where higher is better as it stands, and a lower one from the other end", () => {
    expect(standingPercent(0.2, true)).toBe(20);
    expect(standingPercent(0.2, false)).toBe(80);
  });
});

describe("vocabRows", () => {
  const letters = Array.from({ length: 14 }, (_, i) => String.fromCharCode(97 + i).repeat(3)).reverse();

  it("lists a dozen words A to Z and folds the rest behind a count", () => {
    const [row] = vocabRows(["A1"], { A1: 30 }, { A1: letters });
    expect(row).toBeDefined();
    expect(row?.shown).toEqual(letters.slice().sort().slice(0, WORDS_SHOWN));
    expect(row?.folded).toEqual(letters.slice().sort().slice(WORDS_SHOWN));
    expect(row?.unlisted).toBe(30 - 14);
    expect(row?.more).toBe("và 18 từ khác");
  });

  it("counts the words a band holds no list of, without showing them", () => {
    const [row] = vocabRows(["A2"], { A2: 6 }, { A2: ["useful"] });
    expect(row?.shown).toEqual(["useful"]);
    expect(row?.folded).toEqual([]);
    expect(row?.unlisted).toBe(5);
  });

  it("leaves out a band the answer does not use", () => {
    expect(vocabRows(["B1", "B2"], { B1: 2, B2: 0 }, {}).map((r) => r.band)).toEqual(["B1"]);
  });
});

describe("wordAt", () => {
  const starts = [0, 1, 2];

  it("finds the word being spoken, running until the next one starts", () => {
    expect(wordAt(starts, 1.5, 0)).toBe(1);
    expect(wordAt(starts, 2, 0)).toBe(2);
    expect(wordAt(starts, 99, 0)).toBe(2);
  });

  it("is -1 before the first word, and walks back when a seek goes backwards", () => {
    expect(wordAt(starts, -1, 0)).toBe(-1);
    expect(wordAt(starts, 0.5, 2)).toBe(0);
    expect(wordAt([], 3, 0)).toBe(-1);
  });
});

describe("windowWidth", () => {
  it("is each window's share of the recording, and an equal share when the length is unknown", () => {
    const w = { index: 0, start_s: 0, end_s: 30, overall_score: null, band: null };
    expect(windowWidth(w, 60, 2)).toBe(50);
    expect(windowWidth(w, 0, 4)).toBe(25);
  });
});

describe("spreadIsWide", () => {
  it("warns from 0.8 points between the highest and the lowest window", () => {
    expect(spreadIsWide(0.8)).toBe(true);
    expect(spreadIsWide(0.79)).toBe(false);
    expect(spreadIsWide(null)).toBe(false);
  });
});

describe("reasonHint", () => {
  it("quotes the limit that was actually applied", () => {
    expect(reasonHint("AUDIO_TOO_SHORT", LIMITS)).toContain("20 giây");
    expect(reasonHint("AUDIO_TOO_LARGE", LIMITS)).toContain("25 MiB");
  });

  it("is absent for a reason it does not write out, so the caller can fall back to its name", () => {
    expect(reasonHint("SCORE_NEAR_BOUNDARY", LIMITS)).toBeUndefined();
  });
});

describe("againHref and taskOf", () => {
  it("sends 'say it again' to the submit page on the same task, or to the page when there is none", () => {
    expect(againHref(null)).toBe("/");
    expect(againHref("bài 1")).toBe("/?task=b%C3%A0i%201");
  });

  it("finds the task of this answer in the learner's own list", () => {
    const list = [
      { response_id: "r1", task_id: "t1" },
      { response_id: "r2", task_id: "t2" },
    ];
    expect(taskOf(list, "r2")).toBe("t2");
    expect(taskOf(list, "r9")).toBeNull();
    expect(taskOf(undefined, "r1")).toBeNull();
  });
});

describe("podiumItems", () => {
  it("draws all six bands and accents only the estimated one", () => {
    const items = podiumItems("B1");
    expect(items.map((i) => i.label)).toEqual(["A1", "A2", "B1", "B2", "C1", "C2"]);
    expect(items.filter((i) => i.cls === "is-band").map((i) => i.label)).toEqual(["B1"]);
  });
});

describe("recordingFacts", () => {
  it("reads the length, the words, the unclear ones and the speed off the recording", () => {
    const data = {
      status: "COMPLETED",
      assessment: null,
      audio_quality: { duration_ms: 60_000, sample_rate_hz: 16000, silence_ratio: 0, clipping_ratio: 0, snr_db: null, qc_status: "ok" },
      speech_recognition: {
        text: "x",
        engine: "e",
        model_version: "m",
        words: [
          { text: "a", start_s: 0, end_s: 1, is_uncertain: true },
          { text: "b", start_s: 1, end_s: 2, is_uncertain: false },
        ],
      },
    } as ReportData;
    expect(recordingFacts(data)).toEqual({ seconds: 60, words: 2, unclear: 1, perMinute: 2 });
  });
});
