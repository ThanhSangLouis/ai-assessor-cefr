import { useQuery } from "@tanstack/react-query";
import { pageQuery, type DayRange } from "../../ui/period";
import { api } from "../../api/client";
import type { CreditPacks, LedgerEntry, Order, WalletResponse } from "./types";

export const walletKey = ["me", "credits"] as const;
export const packsKey = ["me", "credit-packs"] as const;

export function useWallet() {
  return useQuery({
    queryKey: walletKey,
    queryFn: () => api.get("/api/v1/me/credits") as Promise<WalletResponse>,
  });
}

// Catalogue failures must leave a usable wallet and ledger.
export function useCreditPacks() {
  return useQuery({
    queryKey: packsKey,
    queryFn: () => api.get("/api/v1/me/credit-packs") as Promise<CreditPacks>,
  });
}

export const HISTORY_PAGE_SIZE = 10;
type HistoryTab = "ledger" | "orders";
interface HistoryPage<T> {
  items: T[];
  total: number;
}
const historyOptions = (tab: HistoryTab, range: DayRange, page: number, enabled: boolean) => ({
  queryKey: ["me", "billing-history", tab, range.from ?? "", range.to ?? "", page],
  enabled,
});

export function useBillingHistory(range: DayRange, pages: Record<HistoryTab, number>, active: HistoryTab, enabled: boolean) {
  const ledger = useQuery({
    ...historyOptions("ledger", range, pages.ledger, enabled && active === "ledger"),
    queryFn: () => api.get("/api/v1/me/credits/history", { query: pageQuery(range, pages.ledger, HISTORY_PAGE_SIZE) }) as Promise<HistoryPage<LedgerEntry>>,
  });
  const orders = useQuery({
    ...historyOptions("orders", range, pages.orders, enabled && active === "orders"),
    queryFn: () => api.get("/api/v1/me/credit-orders", { query: pageQuery(range, pages.orders, HISTORY_PAGE_SIZE) }) as Promise<HistoryPage<Order>>,
  });
  return { ledger, orders };
}
