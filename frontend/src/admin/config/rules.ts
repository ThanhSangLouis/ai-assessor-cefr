// What the config tab refuses before it asks the server (SCRUM-182): every field of the
// thresholds (FR-08) and of the prices (D078, D094, D106, D114), with the sentence the
// field shows. The server judges the same rules again; these exist so the administrator
// reads which field is wrong and why, not an HTTP status.

/** A field name and the sentence under it. A form with no entry may be saved. */
export type Errors = Record<string, string>;

export interface Range {
  min: number;
  max: number;
}

/** The number typed in a field; null when the field is empty or does not hold a number. */
export function typed(text: string): number | null {
  const t = text.trim();
  if (!t) return null;
  const n = Number(t);
  return Number.isFinite(n) ? n : null;
}

const vi = (n: number) => n.toLocaleString("vi-VN");

/** The sentence for one number, "" when it may stand. */
function numberError(text: string, { min, max }: Range, whole: boolean): string {
  const n = typed(text);
  if (n === null) return "Chưa nhập số.";
  if (whole && !Number.isInteger(n)) return "Phải là số nguyên.";
  if (n < min || n > max) return `Từ ${vi(min)} đến ${vi(max)}.`;
  return "";
}

// ---------------------------------------------------------------- thresholds (FR-08)

/** [the lower key, the higher key, what the higher field says when it is below the lower]. */
const ORDER: [low: string, high: string, lowSays: string, highSays: string][] = [
  ["min_duration_s", "review_duration_s", "Không được lớn hơn ngưỡng chuyển duyệt.", "Không được nhỏ hơn ngưỡng từ chối."],
  ["review_duration_s", "max_duration_s", "Không được lớn hơn ngưỡng quá dài.", "Không được nhỏ hơn ngưỡng quá ngắn."],
  ["review_clipping_ratio", "max_clipping_ratio", "Không được lớn hơn ngưỡng từ chối.", "Không được nhỏ hơn ngưỡng chuyển duyệt."],
  ["review_silence_ratio", "max_silence_ratio", "Không được lớn hơn ngưỡng từ chối.", "Không được nhỏ hơn ngưỡng chuyển duyệt."],
  ["min_snr_db", "review_snr_db", "Không được lớn hơn ngưỡng chuyển duyệt.", "Không được nhỏ hơn ngưỡng từ chối."],
];

/**
 * Every threshold has a number inside its range, and the two levels of one measure keep
 * their order: a REVIEW level past the REJECT level silently turns the middle outcome off.
 * `edited` names the fields the administrator changed; an order error lands on those, or on
 * both fields when neither was (which a saved version never is).
 */
export function checkThresholds(values: Record<string, string>, fields: Record<string, Range>, edited: ReadonlySet<string> = new Set()): Errors {
  const errors: Errors = {};
  for (const [key, range] of Object.entries(fields)) {
    const says = numberError(values[key] ?? "", range, false);
    if (says) errors[key] = says;
  }
  for (const [low, high, lowSays, highSays] of ORDER) {
    if (errors[low] || errors[high] || !(low in fields) || !(high in fields)) continue;
    if (typed(values[low]!)! <= typed(values[high]!)!) continue;
    const both = !edited.has(low) && !edited.has(high);
    if (both || edited.has(low)) errors[low] = lowSays;
    if (both || edited.has(high)) errors[high] ??= highSays;
  }
  return errors;
}

// ---------------------------------------------------------------- prices (D078, D106, D114)

/** The ranges the server holds (metering_api.PricesIn, PackIn, PlanIn). */
export const PRICE_RANGES: Record<string, Range> = {
  first_minute_runs: { min: 0, max: 100 },
  extra_minute_runs: { min: 0, max: 100 },
  upgrade_runs: { min: 0, max: 100 },
  passage_runs: { min: 0, max: 100 },
  lesson_minute_runs: { min: 0, max: 100 },
  lesson_free_per_day: { min: 0, max: 1000 },
  lesson_daily_cap: { min: 1, max: 1000 },
  free_runs: { min: 0, max: 1000 },
  idpoint_per_run: { min: 0, max: 10_000_000 },
};
export const RUNS: Range = { min: 1, max: 10_000 };
export const PRICE_VND: Range = { min: 1, max: 100_000_000 };
export const DAYS: Range = { min: 1, max: 366 };
export const MAX_PACKS = 10;
export const NAME_LENGTH = 30;

export interface PriceDraft {
  numbers: Record<string, string>;
  packs: { id: number; runs: string; price: string }[];
  plans: { tier: string; name: string; runs: string; price: string; days: string }[];
}

/** The prices in force that say whether a field decides anything. */
type Saved = { first_minute_runs: number; extra_minute_runs: number; lesson_minute_runs: number };

/** The prices that decide nothing now, which the form leaves out. One already in force is shown, since it charges. */
export function idlePrices(saved: Saved): Set<string> {
  // The NetID channel is not connected and no screen shows IDPoint; the saved rate is kept.
  const idle = new Set<string>(["idpoint_per_run"]);
  if (!saved.extra_minute_runs) idle.add("extra_minute_runs");
  // D107: the run a recording was scored for already pays for its rewrite.
  if (saved.first_minute_runs > 0) idle.add("upgrade_runs");
  // D106: the learning path is free, so neither its price nor a free count is asked for.
  if (!saved.lesson_minute_runs) idle.add("lesson_minute_runs").add("lesson_free_per_day");
  return idle;
}

/** What is checked and saved: an idle free count stays as saved, inside the day's ceiling, so a field nobody sees never blocks the form. */
export function effectiveNumbers<K extends string>(numbers: Record<K, string>, saved: Saved & { lesson_free_per_day: number }): Record<K, string> {
  if (!idlePrices(saved).has("lesson_free_per_day")) return numbers;
  const cap = Math.max(0, Math.floor(Number((numbers as Record<string, string>).lesson_daily_cap) || 0));
  return { ...numbers, lesson_free_per_day: String(Math.min(saved.lesson_free_per_day, cap)) };
}

/** A pack row nobody typed in: left out of what is saved, never an error. */
export const blankPack = (p: { runs: string; price: string }) => !p.runs.trim() && !p.price.trim();

/**
 * Field names: a price by its key, `pack:<id>:runs|price`, `plan:<tier>:name|runs|price|days`,
 * and `packs` for the list as a whole.
 */
export function checkPrices(draft: PriceDraft): Errors {
  const errors: Errors = {};
  const put = (field: string, says: string) => {
    if (says) errors[field] = says;
  };

  for (const [key, range] of Object.entries(PRICE_RANGES)) put(key, numberError(draft.numbers[key] ?? "", range, true));
  // D094: the free recordings of a day are part of the day's ceiling.
  const free = typed(draft.numbers.lesson_free_per_day ?? "");
  const cap = typed(draft.numbers.lesson_daily_cap ?? "");
  if (!errors.lesson_free_per_day && !errors.lesson_daily_cap && free! > cap!) errors.lesson_free_per_day = "Không được nhiều hơn số tối đa mỗi ngày.";

  for (const p of draft.plans) {
    const name = p.name.trim();
    put(`plan:${p.tier}:name`, !name ? "Chưa nhập tên gói." : name.length > NAME_LENGTH ? `Tối đa ${NAME_LENGTH} ký tự.` : "");
    put(`plan:${p.tier}:runs`, numberError(p.runs, RUNS, true));
    put(`plan:${p.tier}:price`, numberError(p.price, PRICE_VND, true));
    put(`plan:${p.tier}:days`, numberError(p.days, DAYS, true));
  }

  const filled = draft.packs.filter((p) => !blankPack(p));
  if (!filled.length) errors.packs = "Cần ít nhất một gói lượt.";
  else if (filled.length > MAX_PACKS) errors.packs = `Tối đa ${MAX_PACKS} gói lượt.`;
  const seen = new Set<number>();
  for (const p of filled) {
    put(`pack:${p.id}:runs`, numberError(p.runs, RUNS, true));
    put(`pack:${p.id}:price`, numberError(p.price, PRICE_VND, true));
    const runs = typed(p.runs);
    if (runs === null || errors[`pack:${p.id}:runs`]) continue;
    // The server keeps one pack for a number of runs; the second would vanish unsaid.
    if (seen.has(runs)) errors[`pack:${p.id}:runs`] = "Trùng số lượt với gói khác.";
    seen.add(runs);
  }
  return errors;
}
