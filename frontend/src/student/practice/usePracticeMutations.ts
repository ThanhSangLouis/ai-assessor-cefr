import { useMutation, useQueryClient } from "@tanstack/react-query";
import { api } from "../../api/client";
import type { DrillTake, PassageState, PassageTake, PassageText, PassageWord, Retell, RetellAttempt } from "../types";

export function useRetellRound(responseId: string) {
  const qc = useQueryClient();
  return useMutation({
    gcTime: 0,
    mutationFn: (body: FormData) =>
      api.postForm("/api/v1/learn/retell/{response_id}/rounds", body, { slots: { response_id: responseId } }) as Promise<RetellAttempt>,
    onSuccess: (d) => {
      if (d.result.measured !== false) {
        qc.setQueryData<Retell>(["learn", "retell", responseId], (old) =>
          old ? { ...old, done: [...(old.done ?? []), d] } : old,
        );
      }
    },
  });
}

export function useDrillTake(responseId: string) {
  return useMutation({
    gcTime: 0,
    mutationFn: (body: FormData) =>
      api.postForm("/api/v1/learn/drill/{response_id}/takes", body, { slots: { response_id: responseId } }) as Promise<DrillTake>,
  });
}

export const passageKey = ["learn", "passage"] as const;

export function usePassageMutations() {
  const qc = useQueryClient();
  const make = useMutation({
    mutationFn: (body: { source: "model" | "phrases"; fresh: boolean }) => api.post("/api/v1/learn/passage", body) as Promise<PassageText>,
    onSuccess: (_, body) => {
      if (body.source === "model") {
        qc.setQueryData<PassageState>(passageKey, (old) => (old ? { ...old, daily_left: Math.max(0, old.daily_left - 1) } : old));
      }
    },
  });
  const read = useMutation({
    gcTime: 0,
    mutationFn: ({ id, form }: { id: string; form: FormData }) =>
      api.postForm("/api/v1/learn/passage/{passage_id}/takes", form, { slots: { passage_id: id } }) as Promise<PassageTake>,
    onSuccess: (d) => {
      if (!d.measured) return;
      // Each word's run of clear takes, as the server now counts it.
      qc.setQueryData<PassageState>(passageKey, (old) =>
        old
          ? {
              ...old,
              words: old.words.map((kept): PassageWord => {
                const w = d.words.find((x) => x.word === kept.word);
                return w?.drill ? { ...kept, ...w.drill } : kept;
              }),
            }
          : old,
      );
    },
  });

  return { make, read };
}
