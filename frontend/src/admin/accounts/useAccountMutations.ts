// The writes of the accounts tab (CODING_CONVENTION_RULES 3.4): each a useMutation that
// the component starts from an event handler; on success the cached list and the
// account's own sheet are invalidated, so every view repaints from the server.
import { useMutation, useQueryClient, type QueryClient } from "@tanstack/react-query";
import { api } from "../../api/client";
import type { Role } from "../../api/types";
import { keys } from "../queries";

const refreshAccount = (qc: QueryClient, accountId?: string) =>
  Promise.all([
    qc.invalidateQueries({ queryKey: keys.accounts }),
    accountId ? qc.invalidateQueries({ queryKey: keys.account(accountId) }) : Promise.resolve(),
  ]);

export function useCreateAccounts() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (body: { role: Role; emails: string[] }) => api.post("/api/v1/admin/accounts", body),
    onSuccess: () => refreshAccount(qc),
  });
}

export function useSaveContact(accountId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (body: { full_name?: string; email?: string }) =>
      api.patch("/api/v1/admin/accounts/{account_id}/contact", body, { slots: { account_id: accountId } }),
    onSuccess: () => refreshAccount(qc, accountId),
  });
}

export function useChangeRole(accountId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (role: Role) => api.post("/api/v1/admin/accounts/{account_id}/role", { role }, { slots: { account_id: accountId } }),
    onSuccess: () => refreshAccount(qc, accountId),
  });
}

/** D049: runs credited by hand, once per reference; the wallet is the learner's, nothing cached here. */
export function useGrantRuns() {
  return useMutation({
    mutationFn: (body: { email: string; runs: number; reference: string }) => api.post("/api/v1/admin/credits/grant", body),
  });
}

export function useDeleteAccount(accountId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (confirm: string) => api.post("/api/v1/admin/accounts/{account_id}/delete", { confirm }, { slots: { account_id: accountId } }),
    onSuccess: () => {
      qc.removeQueries({ queryKey: keys.account(accountId) });
      return refreshAccount(qc);
    },
  });
}

export type BulkKind = "disable" | "enable" | "role";

/**
 * Many accounts at once. The server has no batch endpoint: each account goes
 * through the same single call a row makes, one after another, so the audit log
 * names every one. Resolves with how many went through and the errors of the rest.
 */
export function useBulkAccounts() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ kind, ids, role }: { kind: BulkKind; ids: string[]; role?: Role }) => {
      let ok = 0;
      const failed: string[] = [];
      for (const id of ids) {
        const slots = { slots: { account_id: id } };
        try {
          if (kind === "role") await api.post("/api/v1/admin/accounts/{account_id}/role", { role: role! }, slots);
          else if (kind === "disable") await api.post("/api/v1/admin/accounts/{account_id}/disable", undefined, slots);
          else await api.post("/api/v1/admin/accounts/{account_id}/enable", undefined, slots);
          ok += 1;
        } catch (e) {
          failed.push(e instanceof Error ? e.message : "lỗi");
        }
      }
      return { ok, failed };
    },
    onSettled: () => refreshAccount(qc),
  });
}
