import { describe, expect, it } from "vitest";
import { barValue, mmss, phaseOf, STEPS, TIMEOUT_MS } from "./model";

describe("mmss", () => {
  it("writes the elapsed time as minutes and two-digit seconds", () => {
    expect(mmss(0)).toBe("0:00");
    expect(mmss(7_900)).toBe("0:07");
    expect(mmss(125_000)).toBe("2:05");
  });
});

describe("phaseOf", () => {
  it("puts the first step in progress while the response waits in the queue", () => {
    expect(phaseOf("QUEUED", false)).toEqual({ step: 0, cls: "active" });
  });

  it("puts the recognition and scoring step in progress while it runs", () => {
    expect(phaseOf("RUNNING", false)).toEqual({ step: 2, cls: "active" });
  });

  it("marks every step done for any other status, which the report then explains", () => {
    expect(phaseOf("DONE", false)).toEqual({ step: STEPS.length, cls: "done" });
    expect(phaseOf("FAILED", false)).toEqual({ step: STEPS.length, cls: "done" });
  });

  it("marks the step failed once the wait is too long", () => {
    expect(phaseOf("RUNNING", true)).toEqual({ step: 2, cls: "failed" });
  });

  it("shows no step before the first answer", () => {
    expect(phaseOf(undefined, false)).toBeNull();
  });
});

describe("barValue", () => {
  it("fills half of a running step before it is finished", () => {
    expect(barValue({ step: 0, cls: "active" })).toEqual({ done: 0.5, percent: 12.5 });
    expect(barValue({ step: 2, cls: "active" })).toEqual({ done: 2.5, percent: 62.5 });
  });

  it("fills whole steps when they are done", () => {
    expect(barValue({ step: 4, cls: "done" })).toEqual({ done: 4, percent: 100 });
  });

  it("is empty before the first answer", () => {
    expect(barValue(null)).toEqual({ done: 0, percent: 0 });
  });

  it("keeps the timeout at five minutes", () => {
    expect(TIMEOUT_MS).toBe(300_000);
  });
});
