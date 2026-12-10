import { describe, expect, it } from "vitest";
import type { QueueRow } from "../types";
import { blockHeight, clock, nextFree, placeColumn, visibleRows, waited, weekColumns } from "./rules";

const row = (id: string, created_at: string, extra: Partial<QueueRow> = {}): QueueRow => ({
  response_id: id,
  task_id: "T",
  status: "REVIEW_REQUIRED",
  created_at,
  ...extra,
});

describe("how long a response waited", () => {
  const now = new Date("2026-12-08T12:00:00").getTime();
  it("says just now, hours, then days", () => {
    expect(waited("2026-12-08T11:40:00", now)).toBe("vừa nộp");
    expect(waited("2026-12-08T07:00:00", now)).toBe("chờ 5 giờ");
    expect(waited("2026-12-05T12:00:00", now)).toBe("chờ 3 ngày");
    expect(waited("không phải giờ", now)).toBe("");
  });
});

describe("the filters", () => {
  const rows = [row("a", "2026-12-01T10:00:00"), row("b", "2026-12-02T10:00:00", { locked_by: "GV Lan" })];
  const reasons = { a: ["LOW_CONFIDENCE"], b: ["LOW_VOLUME"] };
  it("keeps a reason, and only the rows nobody holds", () => {
    expect(visibleRows(rows, reasons, { reason: "LOW_VOLUME", lock: "" }).map((r) => r.response_id)).toEqual(["b"]);
    expect(visibleRows(rows, reasons, { reason: "", lock: "free" }).map((r) => r.response_id)).toEqual(["a"]);
    expect(visibleRows(rows, reasons, { reason: "", lock: "" })).toHaveLength(2);
  });
  it("points the next button at the oldest free response", () => {
    expect(nextFree(rows)?.response_id).toBe("a");
    expect(nextFree(rows.slice(1))).toBeUndefined();
  });
});

describe("the week sheet", () => {
  const now = new Date("2026-12-08T12:00:00").getTime();
  it("has seven days, and an older column only when something is older", () => {
    expect(weekColumns([row("a", "2026-12-07T10:00:00")], now)).toHaveLength(7);
    const cols = weekColumns([row("a", "2026-11-01T10:00:00"), row("b", "2026-12-08T09:00:00")], now);
    expect(cols).toHaveLength(8);
    expect(cols[0]?.older && cols[0].items[0]?.response_id).toBe("a");
    expect(cols[7]?.items[0]?.response_id).toBe("b");
  });
  it("pushes a block down instead of drawing it over the one above", () => {
    const col = { older: false, day: 0, items: [row("a", "2026-12-08T09:00:00"), row("b", "2026-12-08T09:05:00")] };
    const { placed } = placeColumn(col, 468);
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
