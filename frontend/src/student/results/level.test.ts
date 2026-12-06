import type { Level } from "../types";
import { levelView } from "./level";

const base: Level = { status: "ok", score: 3.43, band: "B1", count: 4, needed: 3, max: 4, days: 30, near_boundary: false };

describe("levelView (D119)", () => {
  it("states one band and what it is the mean of", () => {
    expect(levelView(base)).toEqual({ value: "B1", note: "Trung bình 4 bài gần nhất · 3,43 / 6" });
  });

  it("states no band before there are enough responses, and says how many are missing", () => {
    const few: Level = { ...base, status: "chua_du", score: null, band: null, count: 1 };
    expect(levelView(few)).toEqual({ value: "—", note: "Cần thêm 2 bài có điểm trong 30 ngày" });
  });

  it("never asks for zero more responses", () => {
    // Three scored responses of which one is too old or flagged: the server says "chua_du" with count 2.
    const none: Level = { ...base, status: "chua_du", score: null, band: null, count: 3 };
    expect(levelView(none).note).toBe("Cần thêm 1 bài có điểm trong 30 ngày");
  });

  it("does not show a band the server did not state", () => {
    expect(levelView({ ...base, band: null }).value).toBe("—");
  });
});
