import { useQuery, useQueries, useQueryClient } from "@tanstack/react-query";
import { useEffect } from "react";
import { api } from "../../api/client";
import type { QueueRow } from "../types";
import type { Reasons } from "./rules";

const queueKey = ["teach", "queue"] as const;
// The flag reasons come from each response's own endpoint, so a long backlog is capped:
// a short list, never hundreds of requests at once.
export const MAX_REASONS = 60;

export const useQueue = () =>
  useQuery({ queryKey: queueKey, queryFn: () => api.get("/api/v1/review/queue", { query: { limit: "200" } }) as Promise<QueueRow[]> });

/** The prompt's title and band by task, which make a row readable at a glance (D078). */
export const useTaskNames = () =>
  useQuery({
    queryKey: ["teach", "queue-tasks"],
    queryFn: async () => {
      const list = (await api.get("/api/v1/tasks")) as { task_id: string; title: string; band: string }[];
      return Object.fromEntries((list ?? []).map((t) => [t.task_id, t]));
    },
    staleTime: 5 * 60_000,
  });

/** Flag reasons of the first rows; a row not fetched yet is absent, one that failed has none. */
export function useReasons(rows: readonly QueueRow[]): Reasons {
  const results = useQueries({
    queries: rows.slice(0, MAX_REASONS).map((r) => ({
      queryKey: ["teach", "reasons", r.response_id],
      queryFn: async () => {
        try {
          const d = (await api.get("/api/v1/responses/{response_id}", { slots: { response_id: r.response_id } })) as { reasons?: string[] };
          return Array.isArray(d.reasons) ? d.reasons : [];
        } catch {
          return [];
        }
      },
      staleTime: 60_000,
    })),
  });
  const out: Reasons = {};
  rows.slice(0, MAX_REASONS).forEach((r, i) => {
    const got = results[i]?.data;
    if (got) out[r.response_id] = got;
  });
  return out;
}

/**
 * D086: a response flagged, locked, decided or closed by anyone changes this queue.
 * Several changes in a row (a teacher saving and moving on) make one refresh.
 */
export function useLiveRefresh(): void {
  const client = useQueryClient();
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout> | undefined;
    const onChange = () => {
      clearTimeout(timer);
      timer = setTimeout(() => void client.invalidateQueries({ queryKey: queueKey }), 800);
    };
    document.addEventListener("live:queue.changed", onChange);
    return () => {
      clearTimeout(timer);
      document.removeEventListener("live:queue.changed", onChange);
    };
  }, [client]);
}

export const useRefresh = () => {
  const client = useQueryClient();
  return () => client.invalidateQueries({ queryKey: queueKey });
};
