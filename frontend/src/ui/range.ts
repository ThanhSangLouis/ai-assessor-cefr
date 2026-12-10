// The time range a chart is drawn over: a preset of days back from today, or two dates
// picked by hand. Pure functions, so the rules (which days, how many) are tested without a
// browser. Days are the Vietnamese calendar's, as the server counts them (storage/activity.py).

export type Granularity = "day" | "week" | "month";

export const GRANULARITY_NAMES: Record<Granularity, string> = { day: "Ngày", week: "Tuần", month: "Tháng" };

/** The longest range the server draws (storage/activity.py MAX_DAYS). */
export const MAX_DAYS = 366;

export interface Range {
  /** First day, "YYYY-MM-DD". */
  from: string;
  /** Last day, inclusive. */
  to: string;
}

const ZONE = "Asia/Ho_Chi_Minh";

/** Today's date in Vietnam, "YYYY-MM-DD" (the "sv-SE" locale writes dates that way). */
export const today = (now: Date = new Date()): string => now.toLocaleDateString("sv-SE", { timeZone: ZONE });

const DAY_MS = 86_400_000;
const asUtc = (day: string): number => Date.parse(`${day}T00:00:00Z`);

/** `day` moved by `by` days (negative: back). */
export const addDays = (day: string, by: number): string => new Date(asUtc(day) + by * DAY_MS).toISOString().slice(0, 10);

/** The `days` days ending today, today included. */
export const lastDays = (days: number, now: Date = new Date()): Range => {
  const to = today(now);
  return { from: addDays(to, -(days - 1)), to };
};

/** Days in the range, both ends counted. */
export const spanDays = (r: Range): number => Math.round((asUtc(r.to) - asUtc(r.from)) / DAY_MS) + 1;

/** Why a hand-picked range cannot be drawn, in the sentence the teacher reads; null when it can. */
export function rangeProblem(r: Range): string | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(r.from) || !/^\d{4}-\d{2}-\d{2}$/.test(r.to)) return "Hãy chọn đủ ngày bắt đầu và ngày kết thúc.";
  if (r.from > r.to) return "Ngày bắt đầu phải trước hoặc bằng ngày kết thúc.";
  if (spanDays(r) > MAX_DAYS) return `Chọn tối đa ${MAX_DAYS} ngày một lần.`;
  return null;
}

export const PRESETS = [
  { days: 7, label: "7 ngày" },
  { days: 30, label: "30 ngày" },
  { days: 90, label: "90 ngày" },
] as const;
