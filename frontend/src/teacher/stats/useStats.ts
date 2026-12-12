import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { api } from "../../api/client";
import type { RangeValue } from "../../ui/RangeFilter";
import type { Activity, CohortStats } from "../types";

const withClass = (classId: string, rest: Record<string, string> = {}): Record<string, string> => (classId ? { ...rest, class_id: classId } : rest);

/** SCRUM-182: one class at a time; "" adds up every class the account reads. `ready`: the class list has answered. */
export const useCohortStats = (classId: string, ready: boolean) =>
  useQuery({
    queryKey: ["teach", "stats", classId],
    enabled: ready,
    queryFn: () => api.get("/api/v1/review/stats", { query: withClass(classId) }) as Promise<CohortStats>,
  });

/** The chart's rows for a range; the last picture stays while the next one loads. */
export const useActivity = (r: RangeValue, classId: string, ready: boolean) =>
  useQuery({
    queryKey: ["teach", "activity", classId, r.granularity, r.from, r.to],
    enabled: ready,
    queryFn: () =>
      api.get("/api/v1/review/activity", {
        query: withClass(classId, { granularity: r.granularity, from: r.from, to: r.to }),
      }) as Promise<Activity>,
    placeholderData: keepPreviousData,
  });
