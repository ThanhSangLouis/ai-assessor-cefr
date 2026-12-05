// Where each admin tab lives (D115, SCRUM-165). /admin is the overview; the others
// are /admin/<tab>, served by pages.py (ADMIN_TABS). The old #hash links
// (/admin#config; #erase, #coach and #ops, the names before) still land on their
// tab, then the address is rewritten.
import type { TabKey } from "./nav";

/** In the order the tab bar shows them. */
export const TAB_KEYS: readonly TabKey[] = ["overview", "accounts", "orders", "ai", "models", "config", "erasure"];

const LEGACY_HASH: Record<string, TabKey> = {
  ...Object.fromEntries(TAB_KEYS.map((k) => [`#${k}`, k])),
  "#erase": "erasure",
  "#coach": "ai",
  "#ops": "overview",
};

export const pathOf = (key: TabKey): string => (key === "overview" ? "/admin" : `/admin/${key}`);

/** The tab an address opens, and whether that address is an old #hash link to rewrite. */
export function tabFromLocation(pathname: string, hash: string): { tab: TabKey; legacy: boolean } {
  const segment = pathname.replace(/\/+$/, "").split("/")[2] ?? "";
  const fromPath = TAB_KEYS.find((k) => k !== "overview" && k === segment);
  if (fromPath) return { tab: fromPath, legacy: false };
  const fromHash = LEGACY_HASH[hash];
  return fromHash ? { tab: fromHash, legacy: true } : { tab: "overview", legacy: false };
}
