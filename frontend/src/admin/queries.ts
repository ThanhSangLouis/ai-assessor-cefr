// The admin page's server data, one query key each. TanStack Query keeps one copy
// per key: the accounts list loads once and serves the Accounts tab, the Data
// tab's email suggestions and the audit log's names alike.
import { useQuery } from "@tanstack/react-query";
import { api } from "../api/client";
import type { Account } from "../api/types";

export const keys = {
  me: ["me"] as const,
  accounts: ["admin", "accounts"] as const,
  account: (id: string) => ["admin", "account", id] as const,
  models: ["admin", "models"] as const,
  config: ["admin", "config"] as const,
  google: ["admin", "google"] as const,
  prices: ["admin", "prices"] as const,
  orders: (status: string) => ["admin", "orders", status] as const,
  orderEvents: (id: string) => ["admin", "order-events", id] as const,
  coach: ["admin", "coach"] as const,
  health: ["health"] as const,
  stats: ["stats"] as const,
  audit: ["audit"] as const,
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

/** How a person is named to the administrator: the full name, else the email (D071). */
export const nameOf = (a: Pick<Account, "full_name" | "email">): string => a.full_name || a.email;
