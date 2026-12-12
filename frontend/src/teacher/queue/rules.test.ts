import { describe, expect, it } from "vitest";
import type { QueueRow } from "../types";
import {
  blockHeight,
  byReason,
  clock,
  daysOf,
  inRange,
  isoDay,
  nextFree,
  outside,
  placeDay,
  rangeLabel,
  rangeOf,
  reasonsSeen,
  startOfDay,
  stepAnchor,
  waited,
} from "./rules";

const row = (id: string, created_at: string, extra: Partial<QueueRow> = {}): QueueRow => ({
  response_id: id,
  task_id: "T",
  status: "REVIEW_REQUIRED",
  created_at,
  ...extra,
});
const at = (iso: string) => new Date(iso).getTime();
const none = { from: "", to: "" };

describe("how long a response waited", () => {
  const now = new Date("2026-12-08T12:00:00").getTime();
  it("says just now, hours, then days", () => {
    expect(waited("2026-12-08T11:40:00", now)).toBe("vừa nộp");
    expect(waited("2026-12-08T07:00:00", now)).toBe("chờ 5 giờ");
    expect(waited("2026-12-05T12:00:00", now)).toBe("chờ 3 ngày");
    expect(waited("không phải giờ", now)).toBe("");
  });
});

describe("the reason filter", () => {
  const rows = [row("a", "2026-12-01T10:00:00", { reasons: ["LOW_CONFIDENCE"] }), row("b", "2026-12-02T10:00:00", { reasons: ["LOW_VOLUME"], locked_by: "GV Lan" })];
  it("keeps one reason, or every row", () => {
    expect(byReason(rows, "LOW_VOLUME").map((r) => r.response_id)).toEqual(["b"]);
    expect(byReason(rows, "")).toHaveLength(2);
  });
  it("lists only the reasons the waiting responses carry", () => {
    expect(reasonsSeen(rows)).toEqual(["LOW_CONFIDENCE", "LOW_VOLUME"]);
    expect(reasonsSeen([row("c", "2026-12-01T10:00:00")])).toEqual([]);
  });
  it("points the next button at the oldest free response", () => {
    expect(nextFree(rows)?.response_id).toBe("a");
    expect(nextFree(rows.slice(1))).toBeUndefined();
  });
});

describe("which days are on screen", () => {
  const today = startOfDay(at("2026-12-08T12:00:00"));
  it("is a day, the seven days up to the anchor, or the whole month", () => {
    expect(daysOf(rangeOf("day", today, none))).toEqual([today]);
    const week = daysOf(rangeOf("week", today, none));
    expect(week).toHaveLength(7);
    expect(week[6]).toBe(today);
    expect(daysOf(rangeOf("month", today, none))).toHaveLength(31);
  });
  it("reads a custom range in either order and falls back to the anchor", () => {
    const [a, b] = rangeOf("custom", today, { from: "2026-12-05", to: "2026-12-02" });
    expect(isoDay(a)).toBe("2026-12-02");
    expect(isoDay(b)).toBe("2026-12-05");
    expect(rangeOf("custom", today, none)).toEqual([today, today]);
  });
  it("steps a day, a week or a month, and keeps a response by the day it arrived", () => {
    expect(isoDay(stepAnchor("day", today, -1))).toBe("2026-12-07");
    expect(isoDay(stepAnchor("week", today, 1))).toBe("2026-12-15");
    expect(isoDay(stepAnchor("month", today, 1))).toBe("2027-01-01");
    const span = rangeOf("day", today, none);
    expect(inRange(row("a", "2026-12-08T23:59:00"), span)).toBe(true);
    expect(inRange(row("b", "2026-12-07T23:59:00"), span)).toBe(false);
  });
  it("names the range, and says what it hides with the way to the oldest", () => {
    expect(rangeLabel("day", rangeOf("day", today, none), at("2026-12-08T12:00:00"))).toBe("Hôm nay, T3 8/12/2026");
    expect(rangeLabel("month", rangeOf("month", today, none))).toBe("Tháng 12/2026");
    const rows = [row("old", "2026-11-01T10:00:00"), row("new", "2026-12-08T09:00:00")];
    const hidden = outside(rows, rangeOf("week", today, none));
    expect(hidden?.count).toBe(1);
    expect(isoDay(hidden?.oldestDay ?? 0)).toBe("2026-11-01");
    expect(outside([rows[1] as QueueRow], rangeOf("week", today, none))).toBeNull();
  });
});

describe("the calendar", () => {
  it("pushes a block down instead of drawing it over the one above", () => {
    const { placed } = placeDay([row("a", "2026-12-08T09:00:00"), row("b", "2026-12-08T09:05:00")], 468);
    const [first, second] = placed;
    expect(second?.top).toBeGreaterThanOrEqual((first?.top ?? 0) + (first?.height ?? 0) + 4);
  });
  it("sizes a block by the recording and writes its length", () => {
    expect(blockHeight(null)).toBe(49);
    expect(blockHeight(1000)).toBe(150);
    expect(clock(59.6)).toBe("1:00");
    expect(clock(null)).toBe("");
  });
});
