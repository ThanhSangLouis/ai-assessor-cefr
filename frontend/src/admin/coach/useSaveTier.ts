import { useMutation, useQueryClient } from "@tanstack/react-query";
import { api } from "../../api/client";
import { keys } from "../queries";

/**
 * D073: switch between the provider's free quota and a paid daily budget. On the
 * free tier `budget_usd` is the overflow budget (SCRUM-172); left out, it is kept.
 */
export function useSaveTier() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (body: { tier: "free"; budget_usd?: number } | { tier: "paid"; budget_usd: number }) => api.put("/api/v1/admin/coach/tier", body),
    onSuccess: () => qc.invalidateQueries({ queryKey: keys.coach }),
  });
}
