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
  const missing = Math.max(1, level.needed - level.count);
  return { value: "—", note: `Cần thêm ${missing} bài có điểm trong ${level.days} ngày` };
}
