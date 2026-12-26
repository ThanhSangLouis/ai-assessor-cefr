import { expect, test } from "vitest";
import { slashed } from "./Ipa";

test("a line may break between words, never before a stress mark inside one", () => {
  expect(slashed("ɑːn ˈbæləns")).toBe("/ɑːn ˈbæləns/");
  expect(slashed("ˌnevərðəˈles")).toBe("/\u2060ˌnevərðə\u2060ˈles/");
});
