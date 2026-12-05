// Where each admin tab lives (D115): /admin/<tab>, served by pages.py (ADMIN_TABS).
// /admin itself opens the accounts tab. The old #hash links (/admin#config, and
// #erase and #coach, the names before) still land on their tab, then the address is
// rewritten.
import type { TabKey } from "./nav";

export const TAB_KEYS: readonly TabKey[] = ["accounts", "models", "config", "orders", "erasure", "ai", "ops"];

const LEGACY_HASH: Record<string, TabKey> = {
  ...Object.fromEntries(TAB_KEYS.map((k) => [`#${k}`, k])),
  "#erase": "erasure",
  "#coach": "ai",
};

export const pathOf = (key: TabKey): string => `/admin/${key}`;

/** The tab an address opens, and whether that address is an old #hash link to rewrite. */
export function tabFromLocation(pathname: string, hash: string): { tab: TabKey; legacy: boolean } {
  const segment = pathname.replace(/\/+$/, "").split("/")[2] ?? "";
  const fromPath = TAB_KEYS.find((k) => k === segment);
  if (fromPath) return { tab: fromPath, legacy: false };
  const fromHash = LEGACY_HASH[hash];
  return fromHash ? { tab: fromHash, legacy: true } : { tab: "accounts", legacy: false };
}
