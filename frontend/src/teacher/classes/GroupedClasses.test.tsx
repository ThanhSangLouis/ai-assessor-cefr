// SCRUM-229: the class list as a browser draws it, running classes first and the archived
// ones (D108) folded away under their count, each group paging on its own.
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { GroupedClasses } from "./ClassesApp";
import type { ClassRow } from "../types";

afterEach(cleanup);

const row = (id: string, archived = false): ClassRow => ({ class_id: id, name: `Lớp ${id}`, members: 2, archived });
const names = (el: HTMLElement) => [...el.querySelectorAll(".open-row-main > b")].map((b) => b.textContent);

describe("GroupedClasses", () => {
  it("lists the running classes first and folds the archived ones away", () => {
    render(<GroupedClasses rows={[row("a"), row("b", true), row("c")]} />);
    expect(screen.getByRole("heading", { name: /Đang hoạt động/ }).textContent).toContain("(2)");
    const archived = document.getElementById("archived-classes") as HTMLDetailsElement;
    expect(archived.open).toBe(false);
    expect(archived.querySelector("summary")?.textContent).toBe("Đã lưu trữ (1)");
    expect(names(archived)).toEqual(["Lớp b"]);
    const running = [...document.querySelectorAll("a.open-row")].filter((a) => !archived.contains(a));
    expect(running.map((a) => a.querySelector(".open-row-main > b")?.textContent)).toEqual(["Lớp a", "Lớp c"]);
  });

  it("draws no archived group when no class is archived", () => {
    render(<GroupedClasses rows={[row("a")]} />);
    expect(document.getElementById("archived-classes")).toBeNull();
    expect(document.getElementById("no-active")).toBeNull();
  });

  it("says so when every class is archived", () => {
    render(<GroupedClasses rows={[row("a", true)]} />);
    expect(document.getElementById("no-active")?.textContent).toContain("Không có lớp đang hoạt động");
    expect(names(document.getElementById("archived-classes")!)).toEqual(["Lớp a"]);
  });

  it("pages the running classes on their own, 25 a page", () => {
    const rows = [...Array.from({ length: 30 }, (_, i) => row(`r${i}`)), row("x", true)];
    render(<GroupedClasses rows={rows} />);
    const pager = screen.getByRole("navigation", { name: "Trang danh sách lớp" });
    expect(pager.textContent).toContain("1–25 trong 30");
    expect(screen.queryByRole("navigation", { name: "Trang danh sách lớp đã lưu trữ" })).toBeNull();
  });
});
