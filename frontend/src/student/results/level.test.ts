import type { Level } from "../types";
import { levelNext, levelView } from "./level";

const base: Level = { status: "ok", score: 3.43, band: "B1", count: 4, needed: 3, max: 4, days: 30, near_boundary: false };

describe("levelView (D119)", () => {
  it("states one band and what it is the mean of", () => {
    expect(levelView(base)).toEqual({ value: "B1", note: "Trung bình 4 bài gần nhất · 3,43 / 6" });
  });

  it("states no band before there are enough responses, and says how many are missing", () => {
    const few: Level = { ...base, status: "chua_du", score: null, band: null, count: 1 };
    expect(levelView(few)).toEqual({ value: "—", note: "Cần thêm 2 đề có điểm trong 30 ngày" });
  });

  it("never asks for zero more responses", () => {
    // Three scored responses of which one is too old or flagged: the server says "chua_du" with count 2.
    const none: Level = { ...base, status: "chua_du", score: null, band: null, count: 3 };
    expect(levelView(none).note).toBe("Cần thêm 1 đề có điểm trong 30 ngày");
  });

  it("says why several results still make no level (SCRUM-187)", () => {
    const few: Level = { ...base, status: "chua_du", score: null, band: null, count: 1 };
    expect(levelView({ ...few, repeats: 4 }).note).toBe("Cần thêm 2 đề có điểm trong 30 ngày · làm lại một đề chỉ tính một lần");
    expect(levelView({ ...few, waiting: 2 }).note).toBe("Cần thêm 2 đề có điểm trong 30 ngày · 2 bài đang chờ giảng viên");
    expect(levelView({ ...few, repeats: 1, waiting: 1 }).note).toBe(
      "Cần thêm 2 đề có điểm trong 30 ngày · làm lại một đề chỉ tính một lần · 1 bài đang chờ giảng viên",
    );
    expect(levelView({ ...few, repeats: 0, waiting: 0 }).note).toBe("Cần thêm 2 đề có điểm trong 30 ngày");
  });

  it("does not show a band the server did not state", () => {
    expect(levelView({ ...base, band: null }).value).toBe("—");
  });
});

describe("levelNext (D124)", () => {
  const few: Level = { ...base, status: "chua_du", score: null, band: null, count: 2 };

  it("asks for nothing once there is a level", () => {
    expect(levelNext(base)).toBeNull();
  });

  it("leads to the task the server names", () => {
    expect(levelNext({ ...few, next_task: { task_id: "B1-P3-2", title: "Đề B1", band: "B1" } })).toEqual({ done: 2, needed: 3, href: "/?task=B1-P3-2" });
  });

  it("leads to the task list when the server names no task", () => {
    expect(levelNext({ ...few, count: 0, next_task: null })).toEqual({ done: 0, needed: 3, href: "/" });
  });

  it("never shows more tasks done than a level needs", () => {
    expect(levelNext({ ...few, count: 3 })?.done).toBe(3);
    expect(levelNext({ ...few, count: 5 })?.done).toBe(3);
  });
});
