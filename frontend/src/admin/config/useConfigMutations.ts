// The writes of the config tab (CODING_CONVENTION_RULES 3.4): each a useMutation; each
// save makes a new version on the server, which the cache then holds.
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { api, type BodyOf } from "../../api/client";
import { keys } from "../queries";

/** FR-08: only the thresholds that changed are sent, so the audit line names them. */
export function useSaveThresholds() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (changes: Record<string, number>) => api.post("/api/v1/admin/config", changes),
    onSuccess: () => qc.invalidateQueries({ queryKey: keys.config }),
  });
}

/** D078, D114: the prices, plans and packs; the answer is the version now in force. */
export function useSavePrices() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (body: BodyOf<"/api/v1/admin/prices", "put">) => api.put("/api/v1/admin/prices", body),
    onSuccess: (fresh) => qc.setQueryData(keys.prices, fresh),
  });
}
