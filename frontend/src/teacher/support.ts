// Small helpers the three teacher screens share: how an error reaches the teacher.
import { ApiError } from "../api/client";
import { notify } from "../lib/shell";

/** A sentence starts with a capital, whatever case the server wrote it in. */
export const sentence = (text: string): string => (text ? text.charAt(0).toUpperCase() + text.slice(1) : text);

/**
 * A failed call says why in a toast, as the page scripts did (the old common.js apiJson).
 * `sticky` keeps it until read; a 401 has already sent the browser to the login page.
 */
export function say(error: unknown, sticky = false): void {
  if (error instanceof ApiError && error.status === 401) return;
  const message = error instanceof Error ? error.message : "Thao tác không thành công.";
  notify(sentence(message), "error", sticky);
}

/** "a, b;c" -> ["a", "b", "c"]. */
export const splitList = (raw: string): string[] =>
  raw
    .split(/[,;\s]+/)
    .map((x) => x.trim())
    .filter(Boolean);

/** What a panel says when its data did not load: the server's own sentence, else a plain one. */
export function loadError(error: unknown, what: string): string {
  if (error instanceof ApiError) {
    if (error.fromServer) return sentence(error.message);
    if (error.status === 403) return `Tài khoản này không có quyền xem ${what}.`;
  }
  return `Không tải được ${what}.`;
}
