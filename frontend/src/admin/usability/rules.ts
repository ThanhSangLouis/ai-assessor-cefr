// What the participants' list keeps under its search and filter, and what a task is called
// at the head of its column. Kept apart from the component so it is tested on its own.
import type { UsabilitySession } from "../../api/types";
import { fold } from "../../teacher/people";

export const PAGE_SIZE = 10;

const TASK_NAMES: Record<string, string> = { S1: "Tạo tài khoản", S2: "Vào lớp", S7: "Học bài", S3: "Nộp bài nói" };
export const taskName = (key: string): string => TASK_NAMES[key] ?? key;

/** Everything one person wrote, at a task or on the form; "" when they wrote nothing. */
export const noteOf = (s: UsabilitySession): string => [...s.steps.map((x) => x.note), s.sus?.hardest, s.sus?.fix_first].filter(Boolean).join(" · ");

const NOTE_LENGTH = 80;
/** A long comment cut after a whole word; a short one as it is. */
export function shorten(text: string): string {
  if (text.length <= NOTE_LENGTH) return text;
  const space = text.lastIndexOf(" ", NOTE_LENGTH);
  return `${text.slice(0, space > 0 ? space : NOTE_LENGTH)}…`;
}

/** `round` is a round's number, or "" for every round; a name is found without its accents. */
export function visibleSessions(sessions: UsabilitySession[], query: string, round: string): UsabilitySession[] {
  const q = fold(query.trim());
  return sessions.filter((s) => (!round || String(s.round) === round) && (!q || [s.name, s.email].some((x) => fold(x ?? "").includes(q))));
}
