import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api } from "../../api/client";
import type { AttemptDetail, Insights, WordState } from "../types";

export const useInsights = (pathId: string) =>
  useQuery({
    queryKey: ["teach", "insights", pathId],
    queryFn: () => api.get("/api/v1/teach/insights", { query: { path_id: pathId } }) as Promise<Insights>,
  });

export const useAttempt = (id: string | null) =>
  useQuery({
    queryKey: ["teach", "attempt", id],
    enabled: id !== null,
    staleTime: 0,
    gcTime: 0,
    queryFn: () => api.get("/api/v1/teach/attempts/{attempt_id}", { slots: { attempt_id: id ?? "" } }) as Promise<AttemptDetail>,
  });

export interface OverrideBody {
  words: Record<string, WordState>;
  note: string;
  passed: boolean | null;
}

export function useOverride(id: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (body: OverrideBody) => api.post("/api/v1/teach/attempts/{attempt_id}/override", body as never, { slots: { attempt_id: id } }),
    onSuccess: () => {
      qc.removeQueries({ queryKey: ["teach", "attempt", id] });
      return qc.invalidateQueries({ queryKey: ["teach", "insights"] });
    },
  });
}
