import type { TaskRow } from "../types";

export type StateFilter = "on" | "off" | "all";

/** The prompts of one band that match the search (wording or keywords) and the state. */
export function visibleTasks(tasks: TaskRow[], band: string, search: string, state: StateFilter): TaskRow[] {
  const q = search.trim().toLowerCase();
  return tasks.filter(
    (t) =>
      t.band === band &&
      (state === "all" || (state === "on") === t.active) &&
      (!q || t.prompt_text.toLowerCase().includes(q) || (t.topic_keywords ?? []).join(" ").toLowerCase().includes(q)),
  );
}
