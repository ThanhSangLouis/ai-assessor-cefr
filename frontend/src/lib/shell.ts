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

const SPRITE = "/static/icons.svg";

/**
 * The icon sprite's URL, versioned by base.html on <body data-icons>. Only a path of
 * this site is taken (one leading "/", plain path and query characters): the value
 * is read from the page, so it never becomes a scheme or another host.
 */
export function spriteUrl(): string {
  const url = document.body?.dataset.icons ?? "";
  return /^\/(?!\/)[\w./-]*(\?[\w.=&-]*)?$/.test(url) ? url : SPRITE;
}
