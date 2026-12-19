// SCRUM-229: the class list in two groups. A class is ended by archiving it (D108), never
// deleted, so the classes a teacher or an administrator no longer runs sit apart from the ones
// they do, each in the order the API gives (newest first).
import type { ClassRow } from "../types";

export interface ClassGroups {
  active: ClassRow[];
  archived: ClassRow[];
}

export function splitByArchived(rows: readonly ClassRow[]): ClassGroups {
  const active: ClassRow[] = [];
  const archived: ClassRow[] = [];
  for (const row of rows) (row.archived ? archived : active).push(row);
  return { active, archived };
}
