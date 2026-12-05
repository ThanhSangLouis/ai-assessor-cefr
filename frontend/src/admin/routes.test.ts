import { pathOf, tabFromLocation } from "./routes";

describe("tabFromLocation", () => {
  it("reads the tab from /admin/<tab>", () => {
    expect(tabFromLocation("/admin/config", "")).toEqual({ tab: "config", legacy: false });
    expect(tabFromLocation("/admin/accounts/", "")).toEqual({ tab: "accounts", legacy: false });
  });
  it("opens the overview on /admin and on an unknown tab", () => {
    expect(tabFromLocation("/admin", "")).toEqual({ tab: "overview", legacy: false });
    expect(tabFromLocation("/admin/nope", "")).toEqual({ tab: "overview", legacy: false });
  });
  it("still honours the old #hash links, #erase, #coach and #ops included", () => {
    expect(tabFromLocation("/admin", "#config")).toEqual({ tab: "config", legacy: true });
    expect(tabFromLocation("/admin", "#erase")).toEqual({ tab: "accounts", legacy: true });
    expect(tabFromLocation("/admin", "#coach")).toEqual({ tab: "ai", legacy: true });
    expect(tabFromLocation("/admin", "#ops")).toEqual({ tab: "overview", legacy: true });
  });
  it("sends the old erasure tab to Accounts, where erasing now lives", () => {
    expect(tabFromLocation("/admin/erasure", "")).toEqual({ tab: "accounts", legacy: true });
  });
  it("prefers the path over a stray hash", () => {
    expect(tabFromLocation("/admin/models", "#config").tab).toBe("models");
  });
});

it("builds the path of a tab, the overview at /admin itself", () => {
  expect(pathOf("config")).toBe("/admin/config");
  expect(pathOf("overview")).toBe("/admin");
});
