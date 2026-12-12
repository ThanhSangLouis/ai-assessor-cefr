// SCRUM-212: the days a student's list is filtered to. "Tuần này" starts on Monday,
// "Tháng này" on the 1st, both end today; days are Vietnamese, as the server counts
// them (api/period.py). static/list_filter.js holds the same rules for credits.js.
import { addDays, rangeProblem, today, type Range } from "./range";

export type Period = "all" | "day" | "week" | "month" | "custom";

export const PERIODS: { kind: Period; label: string }[] = [
  { kind: "all", label: "Tất cả" },
  { kind: "day", label: "Hôm nay" },
  { kind: "week", label: "Tuần này" },
  { kind: "month", label: "Tháng này" },
  { kind: "custom", label: "Tuỳ chọn" },
];

/** A range with either end left open: {} is every day. */
export type DayRange = Partial<Range>;

/** The days `kind` covers on the day `now` falls in (Vietnam). */
export function periodRange(kind: Period, custom: Range, now: Date = new Date()): DayRange {
  const to = today(now);
  if (kind === "day") return { from: to, to };
  if (kind === "week") {
    const sinceMonday = (new Date(`${to}T00:00:00Z`).getUTCDay() + 6) % 7;
    return { from: addDays(to, -sinceMonday), to };
  }
  if (kind === "month") return { from: `${to.slice(0, 8)}01`, to };
  if (kind === "custom") return { ...custom };
  return {};
}

/** Why `kind` cannot be asked for (a custom range only); null when it can. */
export const periodProblem = (kind: Period, custom: Range): string | null => (kind === "custom" ? rangeProblem(custom) : null);

/** The Vietnamese day of a stored UTC stamp, "YYYY-MM-DD"; "" if unreadable. */
export function dayOf(iso: string): string {
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? "" : today(d);
}

/** Whether a stamp falls in the range, both ends counted. */
export function inRange(iso: string, r: DayRange): boolean {
  const day = dayOf(iso);
  if (!day) return !r.from && !r.to;
  return (!r.from || day >= r.from) && (!r.to || day <= r.to);
}

/** The query of one page of a list over `r`; an open end is left out ("" is dropped by api.get). */
export function pageQuery(r: DayRange, page: number, size: number): Record<string, string> {
  return { offset: String(page * size), limit: String(size), from: r.from ?? "", to: r.to ?? "" };
}
