// The lesson's reads. The lesson, the review and the teacher's preview are three
// sources of one player: each is loaded by its own query, and the same steps are then drawn.
import { useQuery } from "@tanstack/react-query";
import { api } from "../../api/client";
import type { LessonData, Meter, Mode, ReviewData } from "./types";

export const useLesson = (lessonId: string, mode: Mode) =>
  useQuery({
    queryKey: ["learn", "lesson", lessonId, mode],
    queryFn: () =>
      (mode === "preview"
        ? api.get("/api/v1/teach/lessons/{lesson_id}/preview", { slots: { lesson_id: lessonId } })
        : api.get("/api/v1/learn/lessons/{lesson_id}", { slots: { lesson_id: lessonId } })) as Promise<LessonData>,
    enabled: mode !== "review",
    retry: false,
  });

/** Today's review: the words that came back due, from every lesson (D092). */
export const useReview = () =>
  useQuery({
    queryKey: ["learn", "review"],
    queryFn: () => api.get("/api/v1/learn/review") as Promise<ReviewData>,
    enabled: true,
    retry: false,
  });

/** The cost line of a recording on a metered deployment (D094). Not asked for a teacher's preview. */
export const useMeter = (enabled: boolean) =>
  useQuery({
    queryKey: ["me", "credits", "lesson"],
    queryFn: () => api.get("/api/v1/me/credits/lesson") as Promise<Meter>,
    enabled,
    retry: false,
  });
