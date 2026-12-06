// Numbers, money and times the way a Vietnamese reader writes them.

const VN = new Intl.NumberFormat("vi-VN");

/** 12345 -> "12.345" */
export const int = (n: unknown): string => VN.format(Math.round(Number(n) || 0));

/** 120000 -> "120.000 VNĐ". The space does not break: the unit never drops to a line of its own. */
export const dong = (n: unknown): string => `${int(n)}\u00a0VNĐ`;

/**
 * Dong for one US dollar: 26.020, Vietcombank's selling rate of 24/10/2026, the rate the
 * price of a run was worked out with (docs/plan/CHUNG_MINH_GIA_MOT_LUOT.md). Only for
 * showing an estimated provider cost in dong; the provider bills in dollars.
 */
export const VND_PER_USD = 26020;

/** 1.68 (dollars) -> "43.714 VNĐ" */
export const usdAsDong = (n: unknown): string => dong((Number(n) || 0) * VND_PER_USD);

const pad = (n: number) => String(n).padStart(2, "0");

/** "06/10/2026 18:30", in the browser's own time zone (as the legacy screens did). */
export function localTime(iso: string | null | undefined): string {
  if (!iso) return "—";
  const t = new Date(iso);
  if (Number.isNaN(t.getTime())) return iso;
  return `${pad(t.getDate())}/${pad(t.getMonth() + 1)}/${t.getFullYear()} ${pad(t.getHours())}:${pad(t.getMinutes())}`;
}

/** "2026-12-05" -> "05/12" */
export const dayMonth = (day: string): string => `${day.slice(8, 10)}/${day.slice(5, 7)}`;

/** An instant in Vietnam's time, hours and minutes: provider quotas reset on their own clock. */
export const vnClock = (iso: string): string =>
  new Date(iso).toLocaleTimeString("vi-VN", { timeZone: "Asia/Ho_Chi_Minh", hour: "2-digit", minute: "2-digit", hour12: false });

const VN_SHORT = new Intl.DateTimeFormat("en-GB", {
  timeZone: "Asia/Ho_Chi_Minh",
  day: "2-digit",
  month: "2-digit",
  hour: "2-digit",
  minute: "2-digit",
  hour12: false,
});

/** "05/12 14:03" in Vietnam's time, for orders: the day first, as every other date on the screen. */
export const vnShort = (iso: string | null | undefined): string => {
  if (!iso) return "";
  const part = Object.fromEntries(VN_SHORT.formatToParts(new Date(iso)).map((x) => [x.type, x.value]));
  return `${part.day}/${part.month} ${part.hour}:${part.minute}`;
};

/** Rows as CSV text. The byte-order mark makes Excel read UTF-8, so Vietnamese survives. */
export function toCsv(rows: (string | number | null | undefined)[][]): string {
  const cell = (v: unknown) => `"${String(v ?? "").replace(/"/g, '""')}"`;
  return "﻿" + rows.map((r) => r.map(cell).join(",")).join("\r\n");
}

export function downloadText(name: string, text: string, type = "text/csv;charset=utf-8"): void {
  const url = URL.createObjectURL(new Blob([text], { type }));
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}
