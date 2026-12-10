import { describe, expect, it } from "vitest";
import type { CoachDay } from "../../api/types";
import { axisTicks, bucketize, customProblem, rangeFor, total } from "./history";

const day = (d: string, over: Partial<CoachDay> = {}): CoachDay => ({
  day: d,
  requests: 0,
  failed: 0,
  refused_global: 0,
  refused_user: 0,
  accounts: 0,
  ...over,
});

describe("rangeFor", () => {
  const today = "2026-12-05"; // a Saturday
  it("covers 14 days by day", () => expect(rangeFor("day", today)).toEqual({ start: "2026-11-22", end: today, bucket: "day" }));
  it("covers 12 weeks from a Monday", () => expect(rangeFor("week", today)).toEqual({ start: "2026-09-14", end: today, bucket: "week" }));
  it("covers 12 months from the first", () => expect(rangeFor("month", today)).toEqual({ start: "2026-01-01", end: today, bucket: "month" }));
  it("picks a readable bucket for a custom range", () => {
    expect(rangeFor("custom", today, { start: "2026-11-01", end: "2026-11-30" }).bucket).toBe("day");
    expect(rangeFor("custom", today, { start: "2026-06-01", end: "2026-11-30" }).bucket).toBe("week");
    expect(rangeFor("custom", today, { start: "2026-01-01", end: "2026-11-30" }).bucket).toBe("month");
  });
});

describe("customProblem", () => {
  it("names what is wrong with a range", () => {
    expect(customProblem("", "2026-12-01", "2026-12-05")).toMatch(/đủ ngày/);
    expect(customProblem("2026-12-03", "2026-12-01", "2026-12-05")).toMatch(/trước/);
    expect(customProblem("2025-01-01", "2026-12-01", "2026-12-05")).toMatch(/400/);
    expect(customProblem("2026-11-01", "2026-12-01", "2026-12-05")).toBeNull();
  });
});

describe("bucketize and total", () => {
  const days = [
    day("2026-11-30", { requests: 3, upgrades: 2, failed: 1 }), // Monday
    // The server's shape: `cost_usd` prices every call, the free key's too; `paid_cost_usd`
    // is the part the paid key made, already inside `cost_usd`.
    day("2026-12-01", { requests: 5, upgrades: 4, refused_global: 2, refused_user: 1, cost_usd: 0.5 }),
    day("2026-12-07", { requests: 1, drafts: 1, cost_usd: 0.25, paid_cost_usd: 0.25 }), // next Monday
  ];
  it("sums each week into one row, Monday first", () => {
    const rows = bucketize(days, "week");
    expect(rows.map((r) => [r.key, r.label, r.requests, r.written, r.refused, r.capDays])).toEqual([
      ["2026-11-30", "Tuần 30/11", 8, 6, 3, 1],
      ["2026-12-07", "Tuần 07/12", 1, 1, 0, 0],
    ]);
  });
  it("counts as cost only what the paid key spent, once", () => {
    // SCRUM-182: the free key's calls cost nothing, and the paid part is not added twice.
    expect(bucketize(days, "day").map((r) => r.cost)).toEqual([0, 0, 0.25]);
  });
  it("sums months and the whole range alike", () => {
    expect(bucketize(days, "month").map((r) => [r.label, r.requests])).toEqual([
      ["11/2026", 3],
      ["12/2026", 6],
    ]);
    expect(total(bucketize(days, "day"))).toEqual({ days: 3, requests: 9, written: 7, failed: 1, refused: 3, capDays: 1, cost: 0.25 });
  });
});

describe("axisTicks", () => {
  it("gives round lines, the top just above the tallest bar", () => {
    expect(axisTicks(475)).toEqual([0, 100, 200, 300, 400, 500]);
    expect(axisTicks(1000)).toEqual([0, 200, 400, 600, 800, 1000]);
    expect(axisTicks(140)).toEqual([0, 50, 100, 150]);
    expect(axisTicks(12)).toEqual([0, 5, 10, 15]);
    expect(axisTicks(0)).toEqual([0, 1]);
  });
});
