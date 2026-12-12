// The reads and writes of the prompt bank (D076): every prompt by band, and the three
// things a teacher does to one: add it, change its wording, turn it on or off. A new
// wording is a new version on the server, so earlier reports keep the words their
// learner saw.
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api } from "../../api/client";
import type { Band } from "../catalog";
import type { TaskRow } from "../types";

const tasksKey = ["teach", "tasks"] as const;

export const useTasks = () =>
  useQuery({
    queryKey: tasksKey,
    queryFn: () => api.get("/api/v1/teach/tasks") as Promise<TaskRow[]>,
    // A prompt with no band is a retired one the bank no longer lists.
    select: (rows) => rows.filter((t) => t.band),
  });

export interface TaskForm {
  band: Band;
  prompt_text: string;
  topic_keywords: string;
}

export function useTaskMutations() {
  const qc = useQueryClient();
  const reload = () => qc.invalidateQueries({ queryKey: tasksKey });
  return {
    save: useMutation({
      mutationFn: ({ taskId, body }: { taskId: string | null; body: TaskForm }) =>
        taskId ? api.patch("/api/v1/teach/tasks/{task_id}", body, { slots: { task_id: taskId } }) : api.post("/api/v1/teach/tasks", body),
      onSuccess: reload,
    }),
    toggle: useMutation({
      mutationFn: ({ taskId, active }: { taskId: string; active: boolean }) =>
        api.patch("/api/v1/teach/tasks/{task_id}", { active }, { slots: { task_id: taskId } }),
      onSuccess: reload,
    }),
  };
}
