import { describe, expect, it } from "vitest";
import { fold, suggestions, takeEmails, type Person } from "./people";

const people: Person[] = [
  { id: "GV-1", email: "dang.an@truong.edu.vn", name: "Đặng An" },
  { id: "GV-2", email: "binh@truong.edu.vn", name: "Trần Bình" },
];

describe("who the box suggests", () => {
  it("finds a name without its accents, by name or by email", () => {
    expect(fold("Đặng")).toBe("dang");
    expect(suggestions(people, [], "dang").map((p) => p.id)).toEqual(["GV-1"]);
    expect(suggestions(people, [], "binh@").map((p) => p.id)).toEqual(["GV-2"]);
  });
  it("leaves out who is already picked, and lists everyone for an empty box", () => {
    expect(suggestions(people, [{ email: "BINH@truong.edu.vn" }], "").map((p) => p.id)).toEqual(["GV-1"]);
  });
});

describe("emails typed or pasted", () => {
  it("makes a tag of each full email and keeps the rest in the box", () => {
    const { tags, rest } = takeEmails("an@x.vn, binh@truong.edu.vn chua-xong", people, true);
    expect(tags.map((t) => t.email)).toEqual(["an@x.vn", "binh@truong.edu.vn"]);
    expect(tags[1]?.name).toBe("Trần Bình");
    expect(rest).toBe("chua-xong");
  });
  it("takes only known accounts when a free email is not allowed", () => {
    const { tags, rest } = takeEmails("la@x.vn binh@truong.edu.vn", people, false);
    expect(tags.map((t) => t.id)).toEqual(["GV-2"]);
    expect(rest).toBe("la@x.vn");
  });
});
