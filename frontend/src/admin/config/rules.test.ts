import { describe, expect, it } from "vitest";
import { checkPrices, checkThresholds, effectiveNumbers, idlePrices, typed, type PriceDraft, type Range } from "./rules";

const FIELDS: Record<string, Range> = {
  min_duration_s: { min: 1, max: 600 },
  review_duration_s: { min: 1, max: 600 },
  max_duration_s: { min: 10, max: 3600 },
  review_clipping_ratio: { min: 0, max: 1 },
  max_clipping_ratio: { min: 0, max: 1 },
  review_silence_ratio: { min: 0, max: 1 },
  max_silence_ratio: { min: 0, max: 1 },
  min_snr_db: { min: -20, max: 60 },
  review_snr_db: { min: -20, max: 60 },
};
const IN_FORCE = {
  min_duration_s: "10",
  review_duration_s: "20",
  max_duration_s: "600",
  review_clipping_ratio: "0.01",
  max_clipping_ratio: "0.1",
  review_silence_ratio: "0.6",
  max_silence_ratio: "0.9",
  min_snr_db: "5",
  review_snr_db: "15",
};

const draft = (over: Partial<PriceDraft> = {}): PriceDraft => ({
  numbers: {
    first_minute_runs: "1",
    extra_minute_runs: "1",
    upgrade_runs: "1",
    passage_runs: "1",
    lesson_minute_runs: "0",
    lesson_free_per_day: "5",
    lesson_daily_cap: "30",
    free_runs: "3",
    idpoint_per_run: "2000",
  },
  packs: [{ id: 1, runs: "5", price: "10000" }],
  plans: [{ tier: "plus", name: "Plus", runs: "30", price: "49000", days: "30" }],
  ...over,
});

describe("typed", () => {
  it("reads a number and refuses an empty or broken field", () => {
    expect(typed(" 2.5 ")).toBe(2.5);
    expect(typed("-3")).toBe(-3);
    expect(typed("")).toBeNull();
    expect(typed("  ")).toBeNull();
    expect(typed("abc")).toBeNull();
  });
});

describe("checkThresholds", () => {
  it("passes the thresholds in force", () => {
    expect(checkThresholds(IN_FORCE, FIELDS)).toEqual({});
  });

  it("refuses an empty field rather than leaving it out of the save", () => {
    expect(checkThresholds({ ...IN_FORCE, min_snr_db: "" }, FIELDS)).toEqual({ min_snr_db: "Chưa nhập số." });
  });

  it("names the range of a field that leaves it", () => {
    const errors = checkThresholds({ ...IN_FORCE, max_silence_ratio: "5", min_duration_s: "0" }, FIELDS);
    expect(errors.max_silence_ratio).toBe("Từ 0 đến 1.");
    expect(errors.min_duration_s).toBe("Từ 1 đến 600.");
  });

  it("puts an order error on the field that was edited", () => {
    const review = checkThresholds({ ...IN_FORCE, review_duration_s: "5" }, FIELDS, new Set(["review_duration_s"]));
    expect(review).toEqual({ review_duration_s: "Không được nhỏ hơn ngưỡng từ chối." });
    const reject = checkThresholds({ ...IN_FORCE, min_duration_s: "25" }, FIELDS, new Set(["min_duration_s"]));
    expect(reject).toEqual({ min_duration_s: "Không được lớn hơn ngưỡng chuyển duyệt." });
  });

  it("checks the order of every measure", () => {
    const errors = checkThresholds(
      { ...IN_FORCE, max_duration_s: "15", review_clipping_ratio: "0.5", review_silence_ratio: "0.95", min_snr_db: "20" },
      FIELDS,
      new Set(["max_duration_s", "review_clipping_ratio", "review_silence_ratio", "min_snr_db"]),
    );
    expect(Object.keys(errors).sort()).toEqual(["max_duration_s", "min_snr_db", "review_clipping_ratio", "review_silence_ratio"]);
  });

  it("allows the two levels of a measure to be equal", () => {
    expect(checkThresholds({ ...IN_FORCE, review_snr_db: "5", review_duration_s: "10" }, FIELDS)).toEqual({});
  });
});

describe("checkPrices", () => {
  it("passes a whole, ordered price list", () => {
    expect(checkPrices(draft())).toEqual({});
  });

  it("refuses an empty price: the browser would read it as 0, a free run", () => {
    const d = draft();
    d.numbers.first_minute_runs = "";
    expect(checkPrices(d)).toEqual({ first_minute_runs: "Chưa nhập số." });
  });

  it("refuses a fraction, a negative price and a price past its ceiling", () => {
    const d = draft();
    d.numbers.upgrade_runs = "1.5";
    d.numbers.extra_minute_runs = "-1";
    d.numbers.free_runs = "1001";
    d.numbers.lesson_daily_cap = "0";
    const errors = checkPrices(d);
    expect(errors.upgrade_runs).toBe("Phải là số nguyên.");
    expect(errors.extra_minute_runs).toBe("Từ 0 đến 100.");
    expect(errors.free_runs).toBe("Từ 0 đến 1.000.");
    expect(errors.lesson_daily_cap).toBe("Từ 1 đến 1.000.");
  });

  it("keeps the free recordings of a day under the day's ceiling", () => {
    const d = draft();
    d.numbers.lesson_free_per_day = "31";
    expect(checkPrices(d)).toEqual({ lesson_free_per_day: "Không được nhiều hơn số tối đa mỗi ngày." });
  });

  it("leaves out the prices that decide nothing, and shows them once they do", () => {
    const all = ["idpoint_per_run", "extra_minute_runs", "upgrade_runs", "lesson_minute_runs", "lesson_free_per_day"];
    expect([...idlePrices({ first_minute_runs: 1, extra_minute_runs: 0, lesson_minute_runs: 0 })]).toEqual(all);
    expect([...idlePrices({ first_minute_runs: 0, extra_minute_runs: 1, lesson_minute_runs: 1 })]).toEqual(["idpoint_per_run"]);
  });

  it("never blocks the form on the free count nobody sees", () => {
    const saved = { first_minute_runs: 1, extra_minute_runs: 0, lesson_minute_runs: 0, lesson_free_per_day: 5 };
    const d = draft();
    d.numbers.lesson_daily_cap = "3";
    const numbers = effectiveNumbers(d.numbers, saved);
    expect(numbers.lesson_free_per_day).toBe("3");
    expect(checkPrices({ ...d, numbers })).toEqual({});
    d.numbers.lesson_daily_cap = "";
    expect(Object.keys(checkPrices({ ...d, numbers: effectiveNumbers(d.numbers, saved) }))).toEqual(["lesson_daily_cap"]);
    expect(effectiveNumbers(d.numbers, { ...saved, lesson_minute_runs: 1 })).toBe(d.numbers);
  });

  it("checks every field of a monthly plan", () => {
    const errors = checkPrices(draft({ plans: [{ tier: "plus", name: "  ", runs: "0", price: "", days: "400" }] }));
    expect(errors).toEqual({
      "plan:plus:name": "Chưa nhập tên gói.",
      "plan:plus:runs": "Từ 1 đến 10.000.",
      "plan:plus:price": "Chưa nhập số.",
      "plan:plus:days": "Từ 1 đến 366.",
    });
  });

  it("needs one pack, ignores a row nobody typed in and refuses a half-filled one", () => {
    expect(checkPrices(draft({ packs: [{ id: 1, runs: "", price: "" }] }))).toEqual({ packs: "Cần ít nhất một gói lượt." });
    const half = checkPrices(draft({ packs: [{ id: 1, runs: "5", price: "10000" }, { id: 2, runs: "", price: "" }, { id: 3, runs: "10", price: "" }] }));
    expect(half).toEqual({ "pack:3:price": "Chưa nhập số." });
  });

  it("refuses two packs of the same number of runs", () => {
    const errors = checkPrices(draft({ packs: [{ id: 1, runs: "5", price: "10000" }, { id: 2, runs: "5", price: "9000" }] }));
    expect(errors).toEqual({ "pack:2:runs": "Trùng số lượt với gói khác." });
  });

  it("refuses more packs than the server keeps", () => {
    const packs = Array.from({ length: 11 }, (_, i) => ({ id: i + 1, runs: String(i + 1), price: "1000" }));
    expect(checkPrices(draft({ packs })).packs).toBe("Tối đa 10 gói lượt.");
  });
});
