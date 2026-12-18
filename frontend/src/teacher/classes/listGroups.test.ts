import { describe, expect, it } from "vitest";
import { splitByArchived } from "./listGroups";
import type { ClassRow } from "../types";

const row = (id: string, archived?: boolean): ClassRow => ({ class_id: id, name: id, members: 0, archived });

describe("splitByArchived", () => {
  it("puts archived classes apart and keeps the API's order in each group", () => {
    const groups = splitByArchived([row("a"), row("b", true), row("c", false), row("d", true)]);
    expect(groups.active.map((c) => c.class_id)).toEqual(["a", "c"]);
    expect(groups.archived.map((c) => c.class_id)).toEqual(["b", "d"]);
  });

  it("reads a class with no archived flag as active", () => {
    expect(splitByArchived([row("a")])).toEqual({ active: [row("a")], archived: [] });
  });

  it("is two empty groups for no classes", () => {
    expect(splitByArchived([])).toEqual({ active: [], archived: [] });
  });
});
