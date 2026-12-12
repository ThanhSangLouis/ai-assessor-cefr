import { keepPreviousData, useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect } from "react";
import { api } from "../../api/client";
import type { QueueRow } from "../types";

const queueKey = ["teach", "queue"] as const;
/** The page asks for the oldest PAGE responses; the server says how many wait in all. */
export const PAGE = 200;

export interface Queue {
  rows: QueueRow[];
  /** Responses waiting, of which `rows` are the oldest. */
  total: number;
}

/** SCRUM-182: one class at a time. The rows carry their flag reasons. */
/** `ready`: the class list has answered, so the class in the address is known to be one this account reads. */
export const useQueue = (classId: string, ready: boolean) =>
  useQuery({
    queryKey: [...queueKey, classId],
    enabled: ready,
    queryFn: async (): Promise<Queue> => {
      const query: Record<string, string> = { limit: String(PAGE) };
      if (classId) query.class_id = classId;
      const { data, total } = await api.getCounted("/api/v1/review/queue", { query });
      const rows = Array.isArray(data) ? (data as QueueRow[]) : [];
      return { rows, total: Math.max(total, rows.length) };
    },
    placeholderData: keepPreviousData,
  });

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
