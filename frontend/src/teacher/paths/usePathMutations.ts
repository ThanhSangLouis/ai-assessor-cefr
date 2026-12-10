// The reads and writes of the path screen (D025, M16): paths with their units and
// lessons, and what a teacher does to them. Every write reloads the list, so the screen
// always says which path, unit and lesson students can see.
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api } from "../../api/client";
import type { DraftOffer, LessonBody, LessonDraft, PathBody, PathRow, Proposal, UnitBody, Goal } from "../types";

export const pathsKey = ["teach", "paths"] as const;
const draftKey = ["teach", "lesson-draft"] as const;

export const usePaths = () => useQuery({ queryKey: pathsKey, queryFn: () => api.get("/api/v1/teach/paths") as Promise<PathRow[]> });

/** Whether the language model can write a first draft, and how many the teacher has left today (D107). */
export const useDraftOffer = (enabled: boolean) =>
  useQuery({
    queryKey: draftKey,
    enabled,
    staleTime: 0,
    retry: false,
    // An answer that is not "yes" means no draft: the form is simply written by hand.
    queryFn: () => (api.get("/api/v1/teach/lessons/draft") as Promise<DraftOffer>).catch(() => ({ available: false }) as DraftOffer),
  });

export function usePathChanges() {
  const qc = useQueryClient();
  const reload = () => qc.invalidateQueries({ queryKey: pathsKey });
  return {
    createPath: useMutation({ mutationFn: (body: PathBody) => api.post("/api/v1/teach/paths", body), onSuccess: reload }),
    editPath: useMutation({
      mutationFn: ({ pathId, body }: { pathId: string; body: Partial<PathBody> & { status?: string } }) =>
        api.patch("/api/v1/teach/paths/{path_id}", body, { slots: { path_id: pathId } }),
      onSuccess: reload,
    }),
    importPath: useMutation({
      mutationFn: (body: Record<string, unknown>) => api.post("/api/v1/teach/paths/import", body as never),
      onSuccess: reload,
    }),
    addUnit: useMutation({
      mutationFn: ({ pathId, body }: { pathId: string; body: UnitBody }) =>
        api.post("/api/v1/teach/paths/{path_id}/units", body as never, { slots: { path_id: pathId } }),
      onSuccess: reload,
    }),
    editUnit: useMutation({
      mutationFn: ({ unitId, body }: { unitId: string; body: UnitBody }) =>
        api.patch("/api/v1/teach/units/{unit_id}", body as never, { slots: { unit_id: unitId } }),
      onSuccess: reload,
    }),
    deleteUnit: useMutation({
      mutationFn: (unitId: string) => api.delete("/api/v1/teach/units/{unit_id}", { slots: { unit_id: unitId } }),
      onSuccess: reload,
    }),
    moveUnit: useMutation({
      mutationFn: ({ unitId, direction }: { unitId: string; direction: -1 | 1 }) =>
        api.post("/api/v1/teach/units/{unit_id}/move", { direction }, { slots: { unit_id: unitId } }),
      onSuccess: reload,
    }),
    moveLesson: useMutation({
      mutationFn: ({ lessonId, direction }: { lessonId: string; direction: -1 | 1 }) =>
        api.post("/api/v1/teach/lessons/{lesson_id}/move", { direction }, { slots: { lesson_id: lessonId } }),
      onSuccess: reload,
    }),
    archiveLesson: useMutation({
      mutationFn: (lessonId: string) => api.delete("/api/v1/teach/lessons/{lesson_id}", { slots: { lesson_id: lessonId } }),
      onSuccess: reload,
    }),
  };
}

/** A lesson is written whole by the form, or from a few fields by the class's missed words (insights). */
export function useAddLesson() {
  return useMutation({
    mutationFn: ({ unitId, body }: { unitId: string; body: Partial<LessonBody> & Pick<LessonBody, "title"> }) =>
      api.post("/api/v1/teach/units/{unit_id}/lessons", body as never, { slots: { unit_id: unitId } }) as Promise<{ lesson_id: string }>,
  });
}

export function useWriteDraft() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (body: { band: string; criterion: string | null; topic: string }) =>
      api.post("/api/v1/teach/lessons/draft", body as never) as Promise<LessonDraft>,
    // The daily count went down by one.
    onSuccess: () => qc.invalidateQueries({ queryKey: draftKey }),
  });
}

export function useCompose() {
  const qc = useQueryClient();
  return {
    propose: useMutation({ mutationFn: (goal: Goal) => api.post("/api/v1/teach/paths/compose", goal as never) as Promise<Proposal> }),
    save: useMutation({
      mutationFn: ({ planId, title, lessonIds }: { planId: string; title: string; lessonIds: string[] }) =>
        api.post(
          "/api/v1/teach/paths/compose/{plan_id}/save",
          { title, description: "", lesson_ids: lessonIds },
          { slots: { plan_id: planId } },
        ) as Promise<{ lessons: number }>,
      onSuccess: () => qc.invalidateQueries({ queryKey: pathsKey }),
    }),
  };
}
