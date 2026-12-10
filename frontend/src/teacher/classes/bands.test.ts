import { describe, expect, it } from "vitest";
import { groupsOf } from "./bands";
import type { Member } from "../types";

const member = (id: string, from?: string, to?: string): Member => ({
  account_id: id,
  name: id,
  bands: from && to ? { band_from: from, band_to: to } : null,
});

describe("groupsOf", () => {
  it("groups by target band, in band order, from the lowest starting band", () => {
    const groups = groupsOf([member("a", "B1", "B2"), member("b", "A2", "B2"), member("c", "A1", "A2"), member("d")]);
    expect(groups.map((g) => g.target)).toEqual(["A2", "B2"]);
    expect(groups[1]).toMatchObject({ from: "A2" });
    expect(groups[1]?.people.map((p) => p.account_id)).toEqual(["a", "b"]);
  });

  it("is empty when nobody chose a band", () => {
    expect(groupsOf([member("a")])).toEqual([]);
  });
});
