// The page shell around a React screen is still base.html: header, staff rail and
// the toast region come from common.js, which also raises toasts for live events.
// A React screen sends its toasts to the same region so the two never stack apart.

type Tone = "ok" | "error" | "info" | "warn";

declare global {
  interface Window {
    // Returns a function that dismisses the toast (a "working on it" note).
    toast?: (message: string, kind?: Tone, options?: { sticky?: boolean }) => void | (() => void);
  }
}

export function notify(message: string, tone: Tone = "info", sticky = false): () => void {
  const dismiss = window.toast?.(message, tone, { sticky });
  if (!window.toast && tone === "error") console.error(message);
  return typeof dismiss === "function" ? dismiss : () => {};
}

/** The icon sprite's URL, versioned by base.html on <body data-icons>. */
export function spriteUrl(): string {
  return document.body?.dataset.icons || "/static/icons.svg";
}
