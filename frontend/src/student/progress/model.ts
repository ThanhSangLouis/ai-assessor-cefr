// The processing screen's rules, without drawing (progress.js): the clock, which step
// a status puts in progress, and when the wait is too long. Tested in model.test.ts.

/** The four steps of the pipeline, in order. The server reports status, not the step. */
export const STEPS = ["badge", "qc", "asr", "cham"] as const;

/** Wait at most this long, then stop and say so plainly (NFR-01: 120 s recordings take up to 60 s at P90). */
export const TIMEOUT_MS = 5 * 60 * 1000;
export const POLL_MS = 2000;
/** While the live stream is up it says when the response is done; poll now and then in case an event went missing. */
export const LIVE_POLL_MS = 10_000;

/** mm:ss, as the elapsed clock shows it. */
export function mmss(ms: number): string {
  const s = Math.floor(ms / 1000);
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
}

export interface Phase {
  /** Index into STEPS; STEPS.length means every step is done. */
  step: number;
  cls: "active" | "failed" | "done";
}

/** Which step a status puts in progress. Anything else is a finished response (the report says how it went). */
export function phaseOf(status: string | undefined, timedOut: boolean): Phase | null {
  if (timedOut) return { step: 2, cls: "failed" };
  if (status === "QUEUED") return { step: 0, cls: "active" };
  if (status === "RUNNING") return { step: 2, cls: "active" };
  if (status !== undefined) return { step: STEPS.length, cls: "done" };
  return null;
}

/** The bar's fill: the finished step, plus half of the one running, so it moves at every stage. */
export function barValue(phase: Phase | null): { done: number; percent: number } {
  if (!phase) return { done: 0, percent: 0 };
  const done = phase.cls === "active" ? phase.step + 0.5 : phase.step;
  return { done, percent: Math.min(100, (done / STEPS.length) * 100) };
}
