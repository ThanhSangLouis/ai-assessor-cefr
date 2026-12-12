import { describe, expect, it } from "vitest";
import { foldUnits, parseFolds, setOpen, withFirstOpen } from "./folds";

describe("what a page remembers of its folds", () => {
  it("reads what was kept, and the defaults when nothing sensible was", () => {
    expect(parseFolds('{"paths":["p1"],"units":["u1"]}')).toEqual({ paths: ["p1"], units: ["u1"] });
    expect(parseFolds('{"units":["u1"]}')).toEqual({ paths: null, units: ["u1"] });
    expect(parseFolds("khong phai json")).toEqual({ paths: null, units: [] });
    expect(parseFolds(null)).toEqual({ paths: null, units: [] });
  });
  it("opens and closes one path or unit without touching the rest", () => {
    const opened = setOpen({ paths: ["p1"], units: [] }, "unit", "u1", true);
    expect(opened).toEqual({ paths: ["p1"], units: ["u1"] });
    expect(setOpen(opened, "path", "p1", false).paths).toEqual([]);
    expect(setOpen({ paths: null, units: [] }, "path", "p2", true).paths).toEqual(["p2"]);
  });
  it("opens every unit of a path, or closes them all when some are open", () => {
    expect(foldUnits({ paths: [], units: [] }, ["a", "b"]).units).toEqual(["a", "b"]);
    expect(foldUnits({ paths: [], units: ["a", "x"] }, ["a", "b"]).units).toEqual(["x"]);
  });
  it("opens the first path on a first visit only", () => {
    expect(withFirstOpen({ paths: null, units: [] }, "p1").paths).toEqual(["p1"]);
    expect(withFirstOpen({ paths: [], units: [] }, "p1").paths).toEqual([]);
  });
});
