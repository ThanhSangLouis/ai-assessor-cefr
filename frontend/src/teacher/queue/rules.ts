// What the review queue decides without a browser: how long a response has waited, which
// days are on screen, which rows a filter keeps, and where the calendar puts a block.
// Pure, so vitest reads them. Days are local midnights in ms.
import type { QueueRow } from "../types";

export const DAY_MS = 86_400_000;
export const FIRST_HOUR = 6;
export const HOURS = 18; // 06:00 to 24:00
export const LATE_DAYS = 3;
export const WEEKDAYS = ["CN", "T2", "T3", "T4", "T5", "T6", "T7"];

export type Period = "day" | "week" | "month" | "custom";
export const PERIODS: { value: Period; label: string }[] = [
  { value: "day", label: "Ngày" },
  { value: "week", label: "Tuần" },
  { value: "month", label: "Tháng" },
  { value: "custom", label: "Tùy chọn" },
];
const PERIOD_UNIT: Record<string, string> = { day: "ngày", week: "tuần", month: "tháng" };
/** What the arrows move by, in words: "Lùi một tuần". */
export const periodUnit = (p: Period): string => PERIOD_UNIT[p] ?? "khoảng";

/** How long a response has waited, the number a queue is judged by. */
export function waited(iso: string, now: number = Date.now()): string {
  const ms = now - new Date(iso).getTime();
  if (!Number.isFinite(ms)) return "";
  const hours = Math.floor(ms / 3_600_000);
  if (hours < 1) return "vừa nộp";
  if (hours < 24) return `chờ ${hours} giờ`;
  return `chờ ${Math.floor(hours / 24)} ngày`;
}

export type Span = readonly [first: number, last: number];

export const startOfDay = (ms: number): number => {
  const d = new Date(ms);
  d.setHours(0, 0, 0, 0);
  return d.getTime();
};

const shift = (ms: number, days: number): number => {
  const d = new Date(ms);
  return new Date(d.getFullYear(), d.getMonth(), d.getDate() + days).getTime();
};

/** A date input's value, in local time (toISOString would shift the day). */
export function isoDay(ms: number): string {
  const d = new Date(ms);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

export const dayMonth = (ms: number): string => {
  const d = new Date(ms);
  return `${d.getDate()}/${d.getMonth() + 1}`;
};

const parseDay = (v: string): number | null => {
  const t = v ? new Date(`${v}T00:00`).getTime() : NaN;
  return Number.isFinite(t) ? t : null;
};

export interface Custom {
  from: string;
  to: string;
}

/** The days on screen, first and last, both at midnight. `anchor` is the last day of a day or a week, any day of the month. */
export function rangeOf(period: Period, anchor: number, custom: Custom): Span {
  if (period === "day") return [anchor, anchor];
  if (period === "month") {
    const d = new Date(anchor);
    return [new Date(d.getFullYear(), d.getMonth(), 1).getTime(), new Date(d.getFullYear(), d.getMonth() + 1, 0).getTime()];
  }
  if (period === "custom") {
    const a = parseDay(custom.from) ?? anchor;
    const b = parseDay(custom.to) ?? anchor;
    return a <= b ? [a, b] : [b, a];
  }
  return [shift(anchor, -6), anchor];
}

export function daysOf([first, last]: Span): number[] {
  const out: number[] = [];
  for (let d = first; d <= last; d = shift(d, 1)) out.push(d);
  return out;
}

export const inRange = (r: QueueRow, [first, last]: Span): boolean => {
  const at = startOfDay(new Date(r.created_at).getTime());
  return at >= first && at <= last;
};

export function rangeLabel(period: Period, [first, last]: Span, now: number = Date.now()): string {
  if (period === "day") return `${first === startOfDay(now) ? "Hôm nay, " : ""}${WEEKDAYS[new Date(first).getDay()]} ${dayMonth(first)}/${new Date(first).getFullYear()}`;
  if (period === "month") return `Tháng ${new Date(first).getMonth() + 1}/${new Date(first).getFullYear()}`;
  return `${dayMonth(first)} – ${dayMonth(last)}/${new Date(last).getFullYear()}`;
}

/** The arrows: a day, a week or a month at a time. */
export function stepAnchor(period: Period, anchor: number, direction: 1 | -1): number {
  if (period === "month") {
    const d = new Date(anchor);
    return new Date(d.getFullYear(), d.getMonth() + direction, 1).getTime();
  }
  return shift(anchor, direction * (period === "week" ? 7 : 1));
}

export type Reasons = Record<string, string[]>;

/** The rows a reason keeps ("" keeps every row). */
export function byReason(rows: readonly QueueRow[], reason: string): QueueRow[] {
  return rows.filter((r) => !reason || (r.reasons ?? []).includes(reason));
}

export function compareQueueKeys(a: string, b: string): number {
  if (a === b) return 0;
  return a < b ? -1 : 1;
}

/** The reasons on screen, sorted: the filter lists only what the waiting responses carry. */
export const reasonsSeen = (rows: readonly QueueRow[]): string[] => Array.from(new Set(rows.flatMap((r) => r.reasons ?? []))).sort(compareQueueKeys);

/** The oldest response nobody holds: the queue is ordered oldest first. */
export const nextFree = (rows: readonly QueueRow[]): QueueRow | undefined => rows.find((r) => !r.locked_by);

/** The waiting responses outside the days on screen, and the oldest of them: nothing waits unseen. */
export function outside(rows: readonly QueueRow[], span: Span): { count: number; oldestDay: number } | null {
  const hidden = rows.filter((r) => !inRange(r, span));
  if (!hidden.length) return null;
  const oldest = Math.min(...hidden.map((r) => new Date(r.created_at).getTime()));
  return { count: hidden.length, oldestDay: startOfDay(oldest) };
}

/** A block's height from the length of its recording, kept between 40 and 150 px. */
export const blockHeight = (durationS: number | null | undefined): number => Math.min(Math.max(40, 16 + (durationS || 30) * 1.1), 150);

/** m:ss, the whole second rounded first so 59.6 s reads 1:00, not 0:60. */
export function clock(durationS: number | null | undefined): string {
  const secs = durationS ? Math.round(durationS) : 0;
  return secs ? `${Math.floor(secs / 60)}:${String(secs % 60).padStart(2, "0")}` : "";
}

export interface Placed {
  row: QueueRow;
  top: number;
  height: number;
}

/** One day's blocks, placed by arrival time and pushed down when they would overlap. */
export function placeDay(items: readonly QueueRow[], sheetH: number): { placed: Placed[]; bottom: number } {
  const sorted = items.slice().sort((a, b) => new Date(a.created_at).getTime() - new Date(b.created_at).getTime());
  let floor = 4;
  const placed = sorted.map((row) => {
    const at = new Date(row.created_at);
    const height = blockHeight(row.duration_s);
    const want = ((at.getHours() + at.getMinutes() / 60 - FIRST_HOUR) / HOURS) * sheetH;
    const top = Math.max(Math.round(want), floor);
    floor = top + height + 4;
    return { row, top, height };
  });
  return { placed, bottom: floor + 4 };
}

export const rowsOfDay = (rows: readonly QueueRow[], day: number): QueueRow[] => rows.filter((r) => startOfDay(new Date(r.created_at).getTime()) === day);
