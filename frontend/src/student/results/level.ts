// D119: the learner's current level. One response's band is an estimate of that
// recording; the level is the server's mean of the recent ones, and it is stated
// only from three responses on. This file only words what the server answered.
import type { Level } from "../types";

const comma = (v: number) => v.toFixed(2).replace(".", ",");

export interface LevelView {
  /** The band, or a dash while there is none to state. */
  value: string;
  note: string;
}

export function levelView(level: Level): LevelView {
  if (level.status === "ok" && level.band && level.score != null) {
    return { value: level.band, note: `Trung bình ${level.count} bài gần nhất · ${comma(level.score)} / 6` };
  }
  // SCRUM-187: what counts is a task, not a response (a task answered again is
  // one measurement), and a score waiting for a teacher does not count yet. A
  // learner with five results and no level is told which of the two it is.
  const missing = Math.max(1, level.needed - level.count);
  const why = [
    level.repeats ? "làm lại một đề chỉ tính một lần" : "",
    level.waiting ? `${level.waiting} bài đang chờ giảng viên` : "",
  ].filter(Boolean);
  return { value: "—", note: [`Cần thêm ${missing} đề có điểm trong ${level.days} ngày`, ...why].join(" · ") };
}

export interface LevelNext {
  /** Tasks counted so far, never more than `needed`. */
  done: number;
  needed: number;
  /** The task to answer next, or the task list when the server names none. */
  href: string;
}

// D124: while there is no level, the screen shows how far the learner is and
// leads to the task that adds a measurement. With a level there is nothing to ask for.
export function levelNext(level: Level): LevelNext | null {
  if (level.status === "ok") return null;
  const href = level.next_task ? `/?task=${encodeURIComponent(level.next_task.task_id)}` : "/";
  return { done: Math.min(level.count, level.needed), needed: level.needed, href };
}
