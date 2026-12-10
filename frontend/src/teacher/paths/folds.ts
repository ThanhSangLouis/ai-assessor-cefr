// A path and a unit open and close; the page remembers which, so a teacher with several
// paths comes back to the one they were working on (SCRUM-182). Pure parts, so vitest reads them.

export interface Folds {
  /** null = never chosen: the first path opens. */
  paths: string[] | null;
  units: string[];
}

export const FOLD_KEY = "teach-paths-open";
export const NO_FOLDS: Folds = { paths: null, units: [] };

/** What a browser kept, or the defaults when nothing sensible was kept. */
export function parseFolds(raw: string | null): Folds {
  try {
    const kept = JSON.parse(raw || "null") as Partial<Folds> | null;
    if (kept && Array.isArray(kept.units)) return { paths: Array.isArray(kept.paths) ? kept.paths : null, units: kept.units };
  } catch {
    /* nothing kept: the defaults */
  }
  return NO_FOLDS;
}

/** `id` open or closed, the rest as they were. */
export function setOpen(folds: Folds, kind: "path" | "unit", id: string, on: boolean): Folds {
  const list = (kind === "path" ? (folds.paths ?? []) : folds.units).filter((x) => x !== id);
  if (on) list.push(id);
  return kind === "path" ? { ...folds, paths: list } : { ...folds, units: list };
}

/** Every unit of a path open, or every one closed when some are open already. */
export function foldUnits(folds: Folds, unitIds: readonly string[]): Folds {
  const closing = unitIds.some((u) => folds.units.includes(u));
  return { ...folds, units: folds.units.filter((x) => !unitIds.includes(x)).concat(closing ? [] : unitIds) };
}

/** First visit: the first path is open, the others are folded. */
export const withFirstOpen = (folds: Folds, firstPathId: string | undefined): Folds =>
  folds.paths === null && firstPathId ? { ...folds, paths: [firstPathId] } : folds;
