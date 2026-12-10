// What the review queue decides without a browser: how long a response has waited, which
// rows a filter keeps, and where the week sheet puts a block. Pure, so vitest reads them.
import type { QueueRow } from "../types";

export const DAY_MS = 86_400_000;
export const FIRST_HOUR = 6;
export const HOURS = 18; // 06:00 to 24:00
export const LATE_DAYS = 3;

/** How long a response has waited, the number a queue is judged by. */
export function waited(iso: string, now: number = Date.now()): string {
  const ms = now - new Date(iso).getTime();
  if (!Number.isFinite(ms)) return "";
  const hours = Math.floor(ms / 3_600_000);
  if (hours < 1) return "vừa nộp";
  if (hours < 24) return `chờ ${hours} giờ`;
  return `chờ ${Math.floor(hours / 24)} ngày`;
}

export interface Filters {
  reason: string;
  /** "" keeps every row, "free" only those nobody holds. */
  lock: "" | "free";
}

export type Reasons = Record<string, string[]>;

export function visibleRows(rows: readonly QueueRow[], reasons: Reasons, f: Filters): QueueRow[] {
  return rows.filter((r) => {
    if (f.reason && !(reasons[r.response_id] ?? []).includes(f.reason)) return false;
    if (f.lock === "free" && r.locked_by) return false;
    return true;
  });
}

/** The oldest response nobody holds: the queue is ordered oldest first. */
export const nextFree = (rows: readonly QueueRow[]): QueueRow | undefined => rows.find((r) => !r.locked_by);

export const startOfDay = (ms: number): number => {
  const d = new Date(ms);
  d.setHours(0, 0, 0, 0);
  return d.getTime();
};

/** A block's height from the length of its recording, kept between 40 and 150 px. */
export const blockHeight = (durationS: number | null | undefined): number => Math.min(Math.max(40, 16 + (durationS || 30) * 1.1), 150);

/** m:ss, the whole second rounded first so 59.6 s reads 1:00, not 0:60. */
export function clock(durationS: number | null | undefined): string {
  const secs = durationS ? Math.round(durationS) : 0;
  return secs ? `${Math.floor(secs / 60)}:${String(secs % 60).padStart(2, "0")}` : "";
}

export interface Column {
  /** The day's midnight in ms; undefined for the "Cũ hơn" column. */
  day?: number;
  older: boolean;
  items: QueueRow[];
}

/** The last seven days as columns, plus one for what arrived before them when there is any. */
export function weekColumns(rows: readonly QueueRow[], now: number = Date.now()): Column[] {
  const today = startOfDay(now);
  const days = Array.from({ length: 7 }, (_, i) => today - (6 - i) * DAY_MS);
  const older = rows.filter((r) => new Date(r.created_at).getTime() < (days[0] ?? 0));
  const cols: Column[] = days.map((day) => ({
    day,
    older: false,
    items: rows.filter((r) => startOfDay(new Date(r.created_at).getTime()) === day),
  }));
  return older.length ? [{ older: true, items: older }, ...cols] : cols;
}

export interface Placed {
  row: QueueRow;
  top: number;
  height: number;
}

/** Blocks are placed by arrival time and pushed down when they would overlap. */
export function placeColumn(col: Column, sheetH: number): { placed: Placed[]; bottom: number } {
  const items = col.items.slice().sort((a, b) => new Date(a.created_at).getTime() - new Date(b.created_at).getTime());
  let floor = 4;
  const placed = items.map((row) => {
    const at = new Date(row.created_at);
    const height = blockHeight(row.duration_s);
    const want = col.older ? floor : ((at.getHours() + at.getMinutes() / 60 - FIRST_HOUR) / HOURS) * sheetH;
    const top = Math.max(Math.round(want), floor);
    floor = top + height + 4;
    return { row, top, height };
  });
  return { placed, bottom: floor + 4 };
}
