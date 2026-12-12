// The reads and writes of the one-response review screen (FR-29..31): the response and
// its history, the lock that keeps two teachers from overwriting each other, and the
// decision. A decision leaves the screen, so it reloads nothing but the queue.
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api } from "../../api/client";
import type { HistoryRow, QueueRow, ReviewResponse } from "../types";
import type { Decision } from "./rules";

const reviewKey = (id: string) => ["teach", "review", id] as const;

export const useReview = (responseId: string) =>
  useQuery({
    queryKey: reviewKey(responseId),
    queryFn: () => api.get("/api/v1/responses/{response_id}", { slots: { response_id: responseId } }) as Promise<ReviewResponse>,
  });

/** FR-31: every change to the result, before and after, with its reason. */
export const useHistory = (responseId: string, enabled: boolean) =>
  useQuery({
    queryKey: [...reviewKey(responseId), "history"],
    enabled,
    queryFn: async () => {
      const rows = await api.get("/api/v1/responses/{response_id}/history", { slots: { response_id: responseId } });
      return Array.isArray(rows) ? (rows as HistoryRow[]) : [];
    },
  });

export function useReviewChanges(responseId: string) {
  const qc = useQueryClient();
  const slots = { response_id: responseId };
  const queueChanged = () => qc.invalidateQueries({ queryKey: ["teach", "queue"] });
  return {
    /** Claims the response for 15 minutes; a 409 says who holds it. */
    lock: useMutation({ mutationFn: () => api.post("/api/v1/review/{response_id}/lock", undefined, { slots }) }),
    decide: useMutation({
      mutationFn: (body: Decision) => api.post("/api/v1/review/{response_id}", body, { slots }),
      onSuccess: queueChanged,
    }),
    /** A response the machine could not score leaves the queue without a score (REJECTED). */
    close: useMutation({
      mutationFn: (reason: string) => api.post("/api/v1/review/{response_id}/close", { reason }, { slots }),
      onSuccess: queueChanged,
    }),
  };
}

/** The queue as it is now, for the response to open next (US-15); none when it does not answer. */
export async function freshQueue(classId: string): Promise<QueueRow[]> {
  try {
    const rows = await api.get("/api/v1/review/queue", { query: classId ? { class_id: classId } : {} });
    return Array.isArray(rows) ? (rows as QueueRow[]) : [];
  } catch {
    return [];
  }
}
