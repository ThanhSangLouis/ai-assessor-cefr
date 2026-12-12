import { describe, expect, it } from "vitest";
import { visibleTasks } from "./filter";
import type { TaskRow } from "../types";

const task = (id: string, band: string, text: string, active = true, keywords: string[] = []): TaskRow => ({
  task_id: id,
  band,
  prompt_text: text,
  prompt_version: 1,
  topic_keywords: keywords,
  active,
});

const rows = [
  task("1", "B1", "Bạn thích thành phố hay nông thôn?", true, ["city", "village"]),
  task("2", "B1", "Kể về kỳ nghỉ gần đây", false, ["travel"]),
  task("3", "B2", "Làm thêm khi đi học", true),
];

describe("visibleTasks", () => {
  it("keeps one band and the active prompts by default filter", () => {
    expect(visibleTasks(rows, "B1", "", "on").map((t) => t.task_id)).toEqual(["1"]);
    expect(visibleTasks(rows, "B1", "", "off").map((t) => t.task_id)).toEqual(["2"]);
    expect(visibleTasks(rows, "B1", "", "all").map((t) => t.task_id)).toEqual(["1", "2"]);
  });

  it("searches the wording and the keywords, ignoring case", () => {
    expect(visibleTasks(rows, "B1", "CITY", "all").map((t) => t.task_id)).toEqual(["1"]);
    expect(visibleTasks(rows, "B1", "kỳ nghỉ", "all").map((t) => t.task_id)).toEqual(["2"]);
  });
});
