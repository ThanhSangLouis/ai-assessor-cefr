import { useMutation, useQueryClient } from "@tanstack/react-query";
import { api } from "../../api/client";
import { coachKey, replayKey } from "./queries";
import type { Coach, Replay, Upgrade } from "./types";

/** The learner's answer rewritten one band higher, made once and kept (D069). */
export function useUpgrade(responseId: string) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: () =>
      api.post("/api/v1/responses/{response_id}/upgrade", undefined, {
        slots: { response_id: responseId },
      }) as Promise<Upgrade>,
    onSuccess: (upgrade) => {
      client.setQueryData<Coach>(coachKey(responseId), (old) => (old ? { ...old, upgrade, can_upgrade: false } : old));
    },
  });
}

/** Keep consecutive changes to the same listening note in the order the learner made them. */
export function useSaveReplay(responseId: string, momentId: string) {
  const client = useQueryClient();
  return useMutation({
    scope: { id: `replay:${responseId}:${momentId}` },
    mutationFn: (body: { choice: string; intended: string }) =>
      api.post("/api/v1/responses/{response_id}/replay/{moment_id}", body, {
        slots: { response_id: responseId, moment_id: momentId },
      }),
    onSuccess: (_, answer) => {
      client.setQueryData<Replay>(replayKey(responseId), (old) =>
        old && { ...old, moments: old.moments.map((m) => m.moment_id === momentId ? { ...m, ...answer } : m) },
      );
    },
  });
}
