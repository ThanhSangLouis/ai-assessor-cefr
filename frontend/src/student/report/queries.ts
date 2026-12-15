// The report's reads, one query key each.
// A failed optional read (the level, the learner's own list, the rewrite) hides its part of the
// page and never fails the report itself.
import { learnKey } from "../path/queries";
import type { LearnView } from "../path/types";
import { useQuery } from "@tanstack/react-query";
import { api } from "../../api/client";
import type { Level, ResultRow } from "../types";
import type { Coach, ReportData, Replay } from "./types";

export const useReport = (responseId: string) =>
  useQuery({
    queryKey: ["responses", responseId, "report"],
    queryFn: () =>
      api.get("/api/v1/responses/{response_id}", { slots: { response_id: responseId } }) as Promise<ReportData>,
  });

/** The learner's own results: which task this answer was for, for "Nói lại đề này". */
export const useOwnList = (enabled: boolean) =>
  useQuery({
    queryKey: ["me", "responses"],
    queryFn: () => api.get("/api/v1/me/responses") as Promise<ResultRow[]>,
    enabled,
    retry: false,
  });

/** The learner's level (D119), read under one answer's score. */
export const useLevel = (enabled: boolean) =>
  useQuery({
    queryKey: ["me", "level"],
    queryFn: () => api.get("/api/v1/me/level") as Promise<Level>,
    enabled,
    retry: false,
  });

export const coachKey = (responseId: string) => ["responses", responseId, "coach"] as const;

/** The targets in numbers and the rewrite (D069). */
export const useCoach = (responseId: string, enabled: boolean) =>
  useQuery({
    queryKey: coachKey(responseId),
    queryFn: () =>
      api.get("/api/v1/responses/{response_id}/coach", { slots: { response_id: responseId } }) as Promise<Coach>,
    enabled,
    retry: false,
  });

export const replayKey = (responseId: string) => ["responses", responseId, "replay"] as const;

/** Guided listening (D056): the moments of one's own recording. */
export const useReplay = (responseId: string, enabled: boolean) =>
  useQuery({
    queryKey: replayKey(responseId),
    queryFn: () =>
      api.get("/api/v1/responses/{response_id}/replay", { slots: { response_id: responseId } }) as Promise<Replay>,
    enabled,
    retry: false,
  });

export const usePracticePath = (enabled: boolean) =>
  useQuery({
    queryKey: learnKey(null),
    queryFn: () => api.get("/api/v1/learn") as Promise<LearnView>,
    enabled,
    retry: false,
  });
