// D138: a prompt set to a class, as its teacher reads it: who has not answered first, each
// answer opening on the review screen, and the day moved in place.
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { ClassAssignment, Member } from "../types";
import { AssignedRow } from "./ClassAsks";

afterEach(cleanup);

const member = (id: string): Member => ({ account_id: id, name: `Bạn ${id}` }) as Member;
const task: ClassAssignment = {
  assignment_id: "bg-1",
  task_id: "P3",
  prompt_text: "Kể về một chuyến đi",
  band: "B1",
  due_on: "2999-01-05",
  overdue: false,
  open: true,
  submitted: 1,
  reviewed: 0,
  answers: [{ account_id: "a", response_id: "r-1", created_at: "2026-12-26T03:00:00+00:00", reviewed: false }],
};
const draw = (onMoveDue = vi.fn().mockResolvedValue(true)) => {
  render(<AssignedRow a={task} members={[member("a"), member("b")]} classId="lop-1" busy={false} onMoveDue={onMoveDue} onRemove={() => {}} />);
  return onMoveDue;
};

describe("AssignedRow", () => {
  it("names who has not answered first and opens each answer", () => {
    draw();
    const rows = [...document.querySelectorAll(".assign-who li")].map((li) => li.textContent);
    expect(rows[0]).toBe("Bạn bChưa nộp");
    expect(rows[1]).toContain("Đã nộp");
    expect(screen.getByRole("link", { name: "Bạn a" }).getAttribute("href")).toBe("/teach/review/r-1?roster=lop-1");
  });

  it("moves the day and closes the form once it is saved", async () => {
    const moved = draw();
    fireEvent.click(screen.getByRole("button", { name: "Đổi hạn" }));
    fireEvent.change(screen.getByLabelText("Hạn mới"), { target: { value: "2999-02-01" } });
    fireEvent.click(screen.getByRole("button", { name: "Lưu" }));
    await waitFor(() => expect(screen.queryByLabelText("Hạn mới")).toBeNull());
    expect(moved).toHaveBeenCalledWith("2999-02-01");
  });
});
