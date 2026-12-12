import { describe, expect, it } from "vitest";
import { ApiError } from "../../api/client";
import { costRuleParts, dayMonth, ledgerView, num, orderErrorText, planLabel, totalOf, vnd, when } from "./model";
import type { Credits, LedgerEntry } from "./types";

const base: Credits = {
  metering: true,
  free_runs_left: 2,
  free_runs_per_cycle: 5,
  free_runs_renew_on: "2026-12-20T00:00:00+07:00",
  free_locked: false,
  wallet_runs: 3,
  plan: null,
  history: [],
};

describe("numbers and money", () => {
  it("writes runs with vi-VN separators and at most three decimals", () => {
    expect(num(1234.5)).toBe("1.234,5");
    expect(num(7)).toBe("7");
  });

  it("writes money as whole dong with a space and đ", () => {
    expect(vnd(49000)).toMatch(/^49.000 đ$/);
  });
});

describe("plan names", () => {
  it("does not repeat the word Gói the administrator already typed", () => {
    expect(planLabel("Gói Plus")).toBe("Gói Plus");
    expect(planLabel("gói pro")).toBe("gói pro");
    expect(planLabel("Plus")).toBe("Gói Plus");
  });
});

describe("balance", () => {
  it("adds free runs, the wallet and the running plan", () => {
    expect(totalOf(base)).toBe(5);
    expect(
      totalOf({ ...base, plan: { current: { tier: "plus", name: "Plus", runs: 40, used: 10, left: 30, ends_at: "2026-12-30T00:00:00+07:00" } } }),
    ).toBe(35);
  });
});

describe("cost rule", () => {
  it("always says what an assessment costs and that a refused run is given back", () => {
    const parts = costRuleParts(base);
    expect(parts[0]).toBe("1 lượt / bài nói");
    expect(parts).toContain("Bài lỗi được trả lượt");
  });

  it("adds only the parts the server sent", () => {
    const parts = costRuleParts({
      ...base,
      one_minute: { assessment: 2 },
      prices: { extra_minute_runs: 1, passage_runs: 0 },
      lesson: { minute_runs: 0, free_left_today: 0, free_per_day: 3 },
    });
    expect(parts[0]).toBe("2 lượt / bài nói");
    expect(parts.some((p) => p.startsWith("bài dài hơn 1 phút"))).toBe(true);
    expect(parts.some((p) => p.startsWith("đoạn đọc AI thêm"))).toBe(false);
    expect(parts).toContain("luyện trong lộ trình miễn phí");
  });
});

describe("ledger rows", () => {
  const entry = (over: Partial<LedgerEntry>): LedgerEntry => ({
    action: "assessment",
    state: "charged",
    created_at: "2026-12-10T10:00:00+07:00",
    charged_runs: 1,
    held_runs: 1,
    ...over,
  });

  it("shows a returned run as a plus", () => {
    const v = ledgerView(entry({ state: "released" }));
    expect(v.kind).toBe("back");
    expect(v.sign).toBe("+");
    expect(v.note).toBe("Đã trả lại");
  });

  it("shows a run the review covered as free", () => {
    const v = ledgerView(entry({ covered_by_run: true }));
    expect(v.kind).toBe("zero");
    expect(v.amount).toBe("0");
    expect(v.note).toBe("Đã gồm trong lượt chấm");
  });

  it("shows a held run as held, with the held amount", () => {
    const v = ledgerView(entry({ state: "held", held_runs: 2 }));
    expect(v.kind).toBe("held");
    expect(v.amount).toBe("2");
    expect(v.sign).toBe("−");
  });

  it("names the action and falls back to its key when unknown", () => {
    expect(ledgerView(entry({ action: "practice" })).title).toBe("Bài luyện tập");
    expect(ledgerView(entry({ action: "new_thing" })).title).toBe("new_thing");
    expect(ledgerView(entry({ action: "new_thing" })).icon).toBe("star");
  });
});

describe("dates", () => {
  it("reads a day in Vietnam time as day/month", () => {
    expect(dayMonth("2026-12-02T12:00:00+07:00")).toBe("02/12");
  });

  it("says today and yesterday when the day is one of those", () => {
    const now = new Date("2026-12-10T12:00:00+07:00").getTime();
    expect(when("2026-12-10T09:57:00+07:00", now)).toMatch(/^Hôm nay, /);
    expect(when("2026-12-09T21:16:00+07:00", now)).toMatch(/^Hôm qua, /);
    expect(when("2026-12-02T09:57:00+07:00", now)).toMatch(/^02\/12, /);
  });

  it("draws a dash for a missing time", () => {
    expect(when(null)).toBe("—");
  });
});

describe("refused orders", () => {
  it("says what a conflict, a rate limit, a dead gateway and a lost network mean", () => {
    expect(orderErrorText(new ApiError(409, "x"))).toMatch(/Mỗi chu kỳ một gói/);
    expect(orderErrorText(new ApiError(429, "x"))).toMatch(/nhiều đơn/);
    expect(orderErrorText(new ApiError(503, "x"))).toMatch(/Cổng thanh toán/);
    expect(orderErrorText(new ApiError(0, "x"))).toMatch(/Không kết nối/);
  });

  it("keeps the server's own sentence when it gave one", () => {
    expect(orderErrorText(new ApiError(400, "Gói này đã ngừng bán.", true))).toBe("Gói này đã ngừng bán.");
  });

  it("falls back to a neutral sentence for anything else", () => {
    expect(orderErrorText(new Error("boom"))).toBe("Thao tác không thành công. Thử lại sau.");
  });
});
