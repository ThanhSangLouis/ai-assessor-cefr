import { useMutation, useQueryClient } from "@tanstack/react-query";
import { api } from "../../api/client";
import type { AttemptPayload, Mode } from "./types";

export function useLessonAttempt(mode: Mode, lessonId: string) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: ({ step, round, audio, name }: Attempt) => sendAttempt(mode, lessonId, step, round, audio, name),
    retry: false,
    gcTime: 0,
    onSettled: () => {
      if (mode !== "preview") void client.invalidateQueries({ queryKey: ["me", "credits", "lesson"] });
    },
  });
}

interface Attempt {
  step: { step_id: string; kind: string; review_id?: string };
  round: number;
  audio: Blob;
  name: string;
}

/** Sends one recording of a step: a lesson's attempt, a review's, or a teacher's preview (not saved). */
function sendAttempt(
  mode: Mode,
  lessonId: string,
  step: Attempt["step"],
  round: number,
  audio: Blob,
  name: string,
): Promise<AttemptPayload> {
  const body = new FormData();
  body.append("audio", audio, name);
  if (mode === "review") {
    body.append("review_id", step.review_id ?? "");
    return api.postForm("/api/v1/learn/review/attempts", body) as Promise<AttemptPayload>;
  }
  if (mode === "preview") {
    body.append("lesson_id", lessonId);
    body.append("step_id", step.step_id);
    if (step.kind === "free") body.append("round", String(round));
    return api.postForm("/api/v1/teach/preview", body) as Promise<AttemptPayload>;
  }
  if (step.kind === "free") body.append("round", String(round));
  return api.postForm(
    "/api/v1/learn/lessons/{lesson_id}/steps/{step_id}/attempts",
    body,
    { slots: { lesson_id: lessonId, step_id: step.step_id } },
  ) as Promise<AttemptPayload>;
}
