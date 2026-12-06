// The AI-rewrite history's filter (day / week / month / custom) and its sums, kept
// apart from the components so they are tested on their own (history.test.ts).
// Days are the provider's (YYYY-MM-DD), the calendar its quota counts by.
import type { CoachDay } from "../../api/types";

export type Period = "day" | "week" | "month" | "custom";
export type Bucket = "day" | "week" | "month";

export const PERIOD_NAMES: Record<Period, string> = { day: "Ngày", week: "Tuần", month: "Tháng", custom: "Tùy chọn" };
// What the server reads at most in one request (coach_api.MAX_HISTORY_DAYS).
export const MAX_DAYS = 400;

const iso = (d: Date) => d.toISOString().slice(0, 10);
const at = (day: string) => new Date(`${day}T00:00:00Z`);
const plus = (day: string, n: number) => iso(new Date(at(day).getTime() + n * 86_400_000));
export const spanDays = (start: string, end: string) => Math.round((at(end).getTime() - at(start).getTime()) / 86_400_000) + 1;
/** The Monday of the week `day` falls in. */
const monday = (day: string) => plus(day, -((at(day).getUTCDay() + 6) % 7));

export interface Range {
  start: string;
  end: string;
  bucket: Bucket;
}

/**
 * The days a period covers, ending today: 14 days by day, 12 weeks by week
 * (Monday first), 12 months by month. A custom range keeps its own days and picks
 * the bucket that keeps the chart readable: days up to two months, then weeks, then months.
 */
export function rangeFor(period: Period, today: string, custom?: { start: string; end: string }): Range {
  if (period === "week") return { start: plus(monday(today), -7 * 11), end: today, bucket: "week" };
  if (period === "month") {
    const t = at(today);
    const first = iso(new Date(Date.UTC(t.getUTCFullYear(), t.getUTCMonth() - 11, 1)));
    return { start: first, end: today, bucket: "month" };
  }
  if (period === "custom" && custom) {
    const n = spanDays(custom.start, custom.end);
    return { ...custom, bucket: n <= 62 ? "day" : n <= 200 ? "week" : "month" };
  }
  return { start: plus(today, -13), end: today, bucket: "day" };
}

/** Why a custom range cannot be read, in words; null when it can. */
export function customProblem(start: string, end: string, today: string): string | null {
  if (!start || !end) return "Chọn đủ ngày bắt đầu và ngày kết thúc.";
  if (start > end) return "Ngày bắt đầu phải trước ngày kết thúc.";
  if (start > today) return "Khoảng đã chọn chưa tới.";
  if (spanDays(start, end) > MAX_DAYS) return `Chọn tối đa ${MAX_DAYS} ngày.`;
  return null;
}

export const written = (d: CoachDay) => (d.upgrades ?? 0) + (d.drafts ?? 0) + (d.passages ?? 0);

export interface Row {
  key: string;
  label: string;
  /** The row's last day, for "today" marks. */
  last: string;
  days: number;
  requests: number;
  written: number;
  failed: number;
  refused: number;
  /** Days in the row on which the shared cap turned someone away. */
  capDays: number;
  /** What the paid key spent, in dollars; the free key's calls cost nothing. */
  cost: number;
}

const dm = (day: string) => `${day.slice(8, 10)}/${day.slice(5, 7)}`;

function keyOf(day: string, bucket: Bucket): [string, string] {
  if (bucket === "week") {
    const m = monday(day);
    return [m, `Tuần ${dm(m)}`];
  }
  if (bucket === "month") return [day.slice(0, 7), `${day.slice(5, 7)}/${day.slice(0, 4)}`];
  return [day, dm(day)];
}

/** The days summed into one row per day, week or month, oldest first. */
export function bucketize(days: CoachDay[], bucket: Bucket): Row[] {
  const rows = new Map<string, Row>();
  for (const d of days) {
    const [key, label] = keyOf(d.day, bucket);
    const r = rows.get(key) ?? { key, label, last: d.day, days: 0, requests: 0, written: 0, failed: 0, refused: 0, capDays: 0, cost: 0 };
    r.last = d.day;
    r.days += 1;
    r.requests += d.requests;
    r.written += written(d);
    r.failed += d.failed;
    r.refused += d.refused_global + d.refused_user;
    r.capDays += d.refused_global > 0 ? 1 : 0;
    // SCRUM-182: the money really owed, what the paid key spent. `cost_usd` also prices the
    // free key's calls and already holds this part, so adding both counted it twice.
    r.cost += d.paid_cost_usd ?? 0;
    rows.set(key, r);
  }
  return [...rows.values()];
}

/** Every row added up: the figures of the whole range the filter picked. */
export function total(rows: Row[]): Omit<Row, "key" | "label" | "last"> {
  return rows.reduce(
    (t, r) => ({
      days: t.days + r.days,
      requests: t.requests + r.requests,
      written: t.written + r.written,
      failed: t.failed + r.failed,
      refused: t.refused + r.refused,
      capDays: t.capDays + r.capDays,
      cost: t.cost + r.cost,
    }),
    { days: 0, requests: 0, written: 0, failed: 0, refused: 0, capDays: 0, cost: 0 },
  );
}

/**
 * The value lines of a chart of request counts whose bars reach `max`: a whole,
 * round step (1, 2 or 5 times a power of ten) giving at most six lines, so every
 * line reads as a round number (0 · 100 · 200 …), never half an odd top like 550.
 */
export function axisTicks(max: number): number[] {
  const want = Math.max(max, 1) / 5;
  const power = 10 ** Math.max(0, Math.floor(Math.log10(want)));
  const step = [1, 2, 5, 10].map((m) => m * power).find((x) => x >= want) ?? 10 * power;
  const top = Math.ceil(max / step) * step || step;
  return Array.from({ length: Math.round(top / step) + 1 }, (_, i) => i * step);
}
