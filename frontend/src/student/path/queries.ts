// Query keys of the roadmap. A plan change invalidates ["learn"], so the path, the
// next lesson and the bar all come again together.
export const BANDS_KEY = ["learn", "bands"] as const;
export const NUDGES_KEY = ["me", "nudges"] as const;
export const PHRASES_KEY = ["me", "phrases"] as const;

export const learnKey = (chosen: string | null) => ["learn", "path", chosen ?? ""] as const;
