import { describe, expect, it } from "vitest";
import type { AssignedTask } from "../types";
import { assignmentHref, todoFirst } from "./ClassPage";

const row = (id: string, more: Partial<AssignedTask> = {}): AssignedTask => ({
  assignment_id: id,
  task_id: `B1 ${id}`,
  prompt_text: "",
  band: "B1",
  due_on: "2026-12-29",
  overdue: false,
  open: true,
  state: "todo",
  response_id: null,
  ...more,
});

describe("the assignments of a class", () => {
  it("puts what is still to do first and keeps the order of days", () => {
    const rows = [row("a", { state: "reviewed" }), row("b"), row("c", { state: "submitted" }), row("d")];
    expect(todoFirst(rows).map((a) => a.assignment_id)).toEqual(["b", "d", "a", "c"]);
  });

  it("opens the submission page with the prompt chosen, or the report once answered", () => {
    expect(assignmentHref(row("a"))).toBe("/?task=B1%20a");
    expect(assignmentHref(row("a", { state: "submitted", response_id: "r1" }))).toBe("/responses/r1");
  });

  it("leads nowhere when the prompt can no longer be answered", () => {
    expect(assignmentHref(row("a", { open: false }))).toBeNull();
  });
});
