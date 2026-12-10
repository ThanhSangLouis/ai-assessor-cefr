import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { api } from "../../api/client";
import type { RangeValue } from "../../ui/RangeFilter";
import type { Activity, CohortStats } from "../types";

export const useCohortStats = () =>
  useQuery({ queryKey: ["teach", "stats"], queryFn: () => api.get("/api/v1/review/stats") as Promise<CohortStats> });

/** The chart's rows for a range; the last picture stays while the next one loads. */
export const useActivity = (r: RangeValue) =>
  useQuery({
    queryKey: ["teach", "activity", r.granularity, r.from, r.to],
    queryFn: () =>
      api.get("/api/v1/review/activity", {
        query: { granularity: r.granularity, from: r.from, to: r.to },
      }) as Promise<Activity>,
    placeholderData: keepPreviousData,
  });

export const useClassPronunciation = () =>
  useQuery({ queryKey: ["teach", "pronunciation"], queryFn: () => api.get("/api/v1/teach/pronunciation") });
