// The admin page's server data, one query key each. TanStack Query keeps one copy
// per key: the accounts list loads once and serves the Accounts tab, the Data
// tab's email suggestions alike.
import { useQuery } from "@tanstack/react-query";
import { api } from "../api/client";
import type { Account } from "../api/types";

/** What the order list is narrowed to; `days` 0 is every day, `page` counts from 1. */
export interface OrderFilter {
  q: string;
  days: number;
  page: number;
}
/** The first page of every order: what the Orders page opens on and the overview reads. */
export const ALL_ORDERS: OrderFilter = { q: "", days: 0, page: 1 };
export const ORDER_PAGE_SIZE = 20;

export const keys = {
  me: ["me"] as const,
  accounts: ["admin", "accounts"] as const,
  account: (id: string) => ["admin", "account", id] as const,
  models: ["admin", "models"] as const,
  config: ["admin", "config"] as const,
  prices: ["admin", "prices"] as const,
  orders: (f: OrderFilter) => ["admin", "orders", f.q, f.days, f.page] as const,
  orderEvents: (id: string) => ["admin", "order-events", id] as const,
  coach: ["admin", "coach"] as const,
  stats: ["stats"] as const,
  usability: (round: string) => ["admin", "usability", round] as const,
};

export const useMe = () => useQuery({ queryKey: keys.me, queryFn: () => api.get("/api/v1/me") });

/**
 * Whether this deployment counts runs (AICEFR_METERING). Off, the server refuses a
 * grant with 409, so the screen does not offer one.
 */
export const useMetering = (): boolean =>
  useQuery({ queryKey: keys.prices, queryFn: () => api.get("/api/v1/admin/prices") }).data?.metering ?? false;

export const useAccounts = () =>
  useQuery({ queryKey: keys.accounts, queryFn: () => api.get("/api/v1/admin/accounts") });

export const useOrders = (f: OrderFilter) =>
  useQuery({
    queryKey: keys.orders(f),
    queryFn: () =>
      api.get("/api/v1/admin/credit-orders", {
        query: { q: f.q, days: f.days ? String(f.days) : "", page: String(f.page), page_size: String(ORDER_PAGE_SIZE) },
      }),
    // The page on screen stays while the next one loads.
    placeholderData: (prev) => prev,
  });

/** How a person is named to the administrator: the full name, else the email (D071). */
export const nameOf = (a: Pick<Account, "full_name" | "email">): string => a.full_name || a.email;
