// The page shell around a React screen is still base.html: header, staff rail and
// the toast region come from common.js, which also raises toasts for live events.
// A React screen sends its toasts to the same region so the two never stack apart.

type Tone = "ok" | "error" | "info";

declare global {
  interface Window {
    toast?: (message: string, kind?: Tone, options?: { sticky?: boolean }) => void;
  }
}

export function notify(message: string, tone: Tone = "info", sticky = false): void {
  if (window.toast) window.toast(message, tone, { sticky });
  else if (tone === "error") console.error(message);
}

/** The icon sprite's URL, versioned by base.html on <body data-icons>. */
export function spriteUrl(): string {
  return document.body?.dataset.icons || "/static/icons.svg";
}
