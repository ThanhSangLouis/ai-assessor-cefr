import { describe, expect, it } from "vitest";
import type { ReviewResponse } from "../types";
import {
  backLink,
  bandNeedsScore,
  decisionBody,
  mmss,
  nextAfterSave,
  noResult,
  partialCoverage,
  takesDecision,
  timeline,
  windowWidths,
  withReason,
  wordAt,
} from "./rules";

const resp = (over: Partial<ReviewResponse>): ReviewResponse => ({ response_id: "r1", status: "COMPLETED", ...over });

describe("takesDecision", () => {
  it("takes a response waiting for a teacher", () => {
    expect(takesDecision(resp({ status: "REVIEW_REQUIRED" }))).toBe(true);
  });
  it("takes a finished response only the machine stands behind", () => {
    expect(takesDecision(resp({ assessment: { overall_score: 3 } }))).toBe(true);
    expect(takesDecision(resp({ assessment: { overall_score: 3, teacher_verified: true } }))).toBe(false);
    expect(takesDecision(resp({ assessment: { overall_score: null } }))).toBe(false);
    expect(takesDecision(resp({ status: "REJECTED", assessment: { overall_score: 3 } }))).toBe(false);
  });
});

describe("noResult", () => {
  it("reads no result from the score and the band, not from a missing object", () => {
    expect(noResult(null)).toBe(true);
    expect(noResult({})).toBe(true);
    expect(noResult({ overall_score: null, overall_band: null })).toBe(true);
    expect(noResult({ overall_score: null, overall_band: "B1" })).toBe(false);
    expect(noResult({ overall_score: 2.5 })).toBe(false);
  });
});

describe("backLink", () => {
  it("goes back to the roster, the class's queue or the queue", () => {
    expect(backLink("?roster=c 1&class=k")).toEqual({ href: "/teach/classes/c%201", label: "← Lớp" });
    expect(backLink("?class=k1")).toEqual({ href: "/teach/review?class=k1", label: "← Hàng đợi duyệt" });
    expect(backLink("")).toEqual({ href: "/teach/review", label: "← Hàng đợi duyệt" });
  });
});

describe("mmss", () => {
  it("writes seconds as m:ss", () => {
    expect(mmss(0)).toBe("0:00");
    expect(mmss(65.9)).toBe("1:05");
    expect(mmss(null)).toBe("0:00");
    expect(mmss(-3)).toBe("0:00");
  });
});

describe("windowWidths", () => {
  it("sizes each cut by its length", () => {
    const w = windowWidths([
      { index: 0, start_s: 0, end_s: 30 },
      { index: 1, start_s: 30, end_s: 40 },
    ]);
    expect(w[0]).toBeCloseTo(75);
    expect(w[1]).toBeCloseTo(25);
  });
  it("shares the strip evenly with no length", () => {
    expect(windowWidths([{ index: 0, start_s: 0, end_s: 0 }, { index: 1, start_s: 0, end_s: 0 }])).toEqual([50, 50]);
  });
});

describe("partialCoverage", () => {
  it("lists the criteria measured on part of the recording, the older name included", () => {
    expect(
      partialCoverage({
        criteria: [
          { criterion: "fluency", coverage: 1 },
          { criterion: "range", coverage: 0.456 },
          { criterion: "accuracy", confidence: 0.5 },
          { criterion: "phonology" },
        ],
      }),
    ).toEqual([
      { criterion: "range", percent: 46 },
      { criterion: "accuracy", percent: 50 },
    ]);
  });
});

describe("timeline", () => {
  const ev = [
    { criterion: "fluency", kind: "pause", start_s: 2, end_s: 3.6, note: "" },
    { criterion: "range", kind: "lexical", start_s: 8, note: "" },
    { criterion: "range", kind: "other", start_s: null, note: "" },
  ];
  it("draws a mark exactly as long as what it marks, against the player's length", () => {
    const t = timeline(ev, 10);
    expect(t.total).toBe(10);
    expect(t.marks).toHaveLength(2);
    expect(t.marks[0]).toMatchObject({ name: "Ngừng dài", left: "20.00%", width: "16.00%" });
    expect(t.marks[1]).toMatchObject({ name: "Vốn từ", left: "80.00%", width: "0.00%" });
  });
  it("ends at the last mark when the player does not know its length", () => {
    expect(timeline(ev, NaN).total).toBe(8);
  });
  it("draws nothing without a timed mark", () => {
    expect(timeline([], 10)).toEqual({ total: 0, marks: [] });
  });
});

describe("wordAt", () => {
  it("lights the last word started", () => {
    const starts = [0.5, 1, null, 2];
    expect(wordAt(starts, 0.1)).toBe(-1);
    expect(wordAt(starts, 1.2)).toBe(1);
    expect(wordAt(starts, 5)).toBe(3);
  });
});

describe("the decision", () => {
  it("asks for a score when only the band moves", () => {
    const a = { overall_score: 3, overall_band: "B1" };
    expect(bandNeedsScore(a, "B2", "")).toBe(true);
    expect(bandNeedsScore(a, "B2", "4")).toBe(false);
    expect(bandNeedsScore(a, "B1", "")).toBe(false);
    expect(bandNeedsScore({ overall_score: null }, "B2", "")).toBe(false);
  });
  it("adds a quick reason after what is written", () => {
    expect(withReason("  ", "A.")).toBe("A.");
    expect(withReason("Đã nghe. ", "A.")).toBe("Đã nghe. A.");
  });
  it("sends the reason alone when agreeing, the changes otherwise", () => {
    expect(decisionBody("ok ok", "4", "B2", true)).toEqual({ reason: "ok ok" });
    expect(decisionBody("ok ok", "4.25", "", false)).toEqual({ reason: "ok ok", new_score: 4.25 });
    expect(decisionBody("ok ok", "", "B2", false)).toEqual({ reason: "ok ok", new_band: "B2" });
  });
  it("opens the next response nobody holds, in the same class", () => {
    const q = [
      { response_id: "r1" },
      { response_id: "r2", locked_by: "gv2" },
      { response_id: "r3" },
    ];
    expect(nextAfterSave(q, "r1", "")).toBe("/teach/review/r3");
    expect(nextAfterSave(q, "r1", "k1")).toBe("/teach/review/r3?class=k1");
    expect(nextAfterSave([{ response_id: "r1" }], "r1", "")).toBe("/teach/review");
  });
});
