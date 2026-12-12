import { describe, expect, it } from "vitest";
import { addDays, lastDays, rangeProblem, spanDays, today } from "./range";

describe("the range of a chart", () => {
  it("reads today in Vietnam, not in UTC", () => {
    // 18:30 UTC on the 1st is already the 2nd at 01:30 in Vietnam.
    expect(today(new Date("2026-12-01T18:30:00Z"))).toBe("2026-12-02");
  });

  it("counts the days back from today, today included", () => {
    const now = new Date("2026-12-08T03:00:00Z");
    expect(lastDays(7, now)).toEqual({ from: "2026-12-02", to: "2026-12-08" });
    expect(spanDays(lastDays(30, now))).toBe(30);
  });

  it("moves across a month and a year end", () => {
    expect(addDays("2026-12-31", 1)).toBe("2027-01-01");
    expect(addDays("2026-03-01", -1)).toBe("2026-02-28");
  });

  it("refuses a range the server would refuse", () => {
    expect(rangeProblem({ from: "2026-12-08", to: "2026-12-01" })).toMatch(/trước hoặc bằng/);
    expect(rangeProblem({ from: "", to: "2026-12-01" })).toMatch(/đủ ngày/);
    expect(rangeProblem({ from: "2025-01-01", to: "2026-12-01" })).toMatch(/tối đa/);
    expect(rangeProblem({ from: "2026-12-01", to: "2026-12-08" })).toBeNull();
  });
});
