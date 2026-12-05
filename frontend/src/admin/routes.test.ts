import { pathOf, tabFromLocation } from "./routes";

describe("tabFromLocation", () => {
  it("reads the tab from /admin/<tab>", () => {
    expect(tabFromLocation("/admin/config", "")).toEqual({ tab: "config", legacy: false });
    expect(tabFromLocation("/admin/ops/", "")).toEqual({ tab: "ops", legacy: false });
  });
  it("opens accounts on /admin and on an unknown tab", () => {
    expect(tabFromLocation("/admin", "")).toEqual({ tab: "accounts", legacy: false });
    expect(tabFromLocation("/admin/nope", "")).toEqual({ tab: "accounts", legacy: false });
  });
  it("still honours the old #hash links, #erase and #coach included", () => {
    expect(tabFromLocation("/admin", "#config")).toEqual({ tab: "config", legacy: true });
    expect(tabFromLocation("/admin", "#erase")).toEqual({ tab: "erasure", legacy: true });
    expect(tabFromLocation("/admin", "#coach")).toEqual({ tab: "ai", legacy: true });
  });
  it("prefers the path over a stray hash", () => {
    expect(tabFromLocation("/admin/models", "#config").tab).toBe("models");
  });
});

it("builds the path of a tab", () => {
  expect(pathOf("erasure")).toBe("/admin/erasure");
});
