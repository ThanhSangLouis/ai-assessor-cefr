import { describe, expect, it } from "vitest";
import { inRange, pageQuery, periodProblem, periodRange } from "./period";

// Saturday 12 December 2026, 20:00 in Vietnam (13:00 UTC).
const NOW = new Date("2026-12-12T13:00:00Z");
const CUSTOM = { from: "2026-11-01", to: "2026-11-30" };

describe("the period of a student's list", () => {
  it("is every day by default", () => {
    expect(periodRange("all", CUSTOM, NOW)).toEqual({});
  });

  it("reads today, this week from Monday and this month from the 1st", () => {
    expect(periodRange("day", CUSTOM, NOW)).toEqual({ from: "2026-12-12", to: "2026-12-12" });
    expect(periodRange("week", CUSTOM, NOW)).toEqual({ from: "2026-12-07", to: "2026-12-12" });
    expect(periodRange("month", CUSTOM, NOW)).toEqual({ from: "2026-12-01", to: "2026-12-12" });
  });

  it("starts a week on the same Monday when today is Monday or Sunday", () => {
    expect(periodRange("week", CUSTOM, new Date("2026-12-07T01:00:00Z")).from).toBe("2026-12-07");
    expect(periodRange("week", CUSTOM, new Date("2026-12-13T10:00:00Z")).from).toBe("2026-12-07");
  });

  it("uses Vietnam's day, not UTC's, near midnight", () => {
    // 17:30 UTC on 30 November is already 1 December in Vietnam.
    expect(periodRange("month", CUSTOM, new Date("2026-11-30T17:30:00Z"))).toEqual({ from: "2026-12-01", to: "2026-12-01" });
  });

  it("takes a custom range as picked, and says why a bad one cannot be used", () => {
    expect(periodRange("custom", CUSTOM, NOW)).toEqual(CUSTOM);
    expect(periodProblem("custom", CUSTOM)).toBeNull();
    expect(periodProblem("custom", { from: "2026-12-02", to: "2026-12-01" })).toMatch(/trước hoặc bằng/);
    expect(periodProblem("custom", { from: "", to: "2026-12-01" })).toMatch(/đủ ngày/);
    expect(periodProblem("custom", { from: "2025-01-01", to: "2026-12-01" })).toMatch(/366/);
    expect(periodProblem("week", { from: "", to: "" })).toBeNull();
  });

  it("places a stored stamp on its Vietnamese day, both ends counted", () => {
    const day = { from: "2026-12-12", to: "2026-12-12" };
    expect(inRange("2026-12-11T16:59:59+00:00", day)).toBe(false);
    expect(inRange("2026-12-11T17:00:00+00:00", day)).toBe(true);
    expect(inRange("2026-12-12T16:59:59+00:00", day)).toBe(true);
    expect(inRange("2026-12-12T17:00:00+00:00", day)).toBe(false);
    expect(inRange("2026-12-12T17:00:00+00:00", {})).toBe(true);
  });

  it("asks for one page with only the ends that are set", () => {
    expect(pageQuery({}, 0, 10)).toEqual({ offset: "0", limit: "10", from: "", to: "" });
    expect(pageQuery({ from: "2026-12-01", to: "2026-12-12" }, 2, 10)).toEqual({ offset: "20", limit: "10", from: "2026-12-01", to: "2026-12-12" });
  });
});
