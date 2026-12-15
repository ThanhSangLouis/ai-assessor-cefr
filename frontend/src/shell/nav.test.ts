import { describe, expect, it } from "vitest";
import { isHere, navGroups, TABBAR } from "./nav";

const hrefs = (role: Parameters<typeof navGroups>[0], metered = false) =>
  navGroups(role, metered).flatMap((g) => g.items.map((i) => i.href));

describe("navGroups", () => {
  it("gives a student the wallet only where runs are counted (D107)", () => {
    expect(hrefs("student")).toEqual(["/practice", "/", "/my-progress", "/my-classes"]);
    expect(hrefs("student", true)).toContain("/credits");
  });

  it("gives staff no wallet, and an admin the admin areas before the teaching ones", () => {
    expect(hrefs("teacher", true)).not.toContain("/credits");
    const admin = navGroups("admin", true);
    expect(admin.map((g) => g.title)).toEqual(["Quản trị", "Giảng dạy"]);
    expect(admin[0]!.items.every((i) => i.adminTab)).toBe(true);
    expect(hrefs("admin")).toContain("/teach/review");
  });

  it("gives a visitor no sidebar", () => {
    expect(navGroups("guest", true)).toEqual([]);
  });
});

describe("isHere", () => {
  const item = (href: string, role: "student" | "admin" = "student") =>
    navGroups(role, true)
      .flatMap((g) => g.items)
      .find((i) => i.href === href)!;

  it("marks the item the server names, both pages of one item included (D068)", () => {
    const results = item("/my-progress");
    expect(isHere(results, "mine", "/my-responses")).toBe(true);
    expect(isHere(results, "progress", "/responses/x/progress")).toBe(true);
    expect(isHere(results, "practice", "/practice")).toBe(false);
  });

  it("marks an admin area by the address, only on the admin screen", () => {
    const orders = item("/admin/orders", "admin");
    expect(isHere(orders, "admin", "/admin/orders/")).toBe(true);
    expect(isHere(orders, "admin", "/admin")).toBe(false);
    expect(isHere(orders, "queue", "/admin/orders")).toBe(false);
  });

  it("puts the account in the phone's tab bar", () => {
    const account = TABBAR.find((i) => i.href === "/account")!;
    expect(isHere(account, "account", "/account")).toBe(true);
  });
});
