import { describe, expect, it } from "vitest";
import { CAST } from "./mascots";
import {
  actionFor,
  bandLessons,
  buildParts,
  calendarWeek,
  chapters,
  dmy,
  findLesson,
  geometry,
  layout,
  minutes,
  orderOf,
  roadD,
  roadStars,
  shownSeconds,
  terrainTiles,
  trailHeight,
} from "./model";
import type { PathView, Plan } from "./types";

const path: PathView = {
  path_id: "p1",
  title: "Lộ trình",
  lessons_total: 3,
  lessons_completed: 1,
  units: [
    {
      band: "A1",
      topic: "food",
      lessons: [
        { lesson_id: "L1", title: "Một", steps: 4, status: "completed" },
        { lesson_id: "L2", title: "Hai", steps: 1, status: "started" },
      ],
    },
    { band: "A2", topic: null, lessons: [{ lesson_id: "L3", title: "Ba", status: "locked" }] },
  ],
};

describe("buildParts", () => {
  it("draws the path's lessons, one part per run of one band", () => {
    const parts = buildParts(path, null);
    expect(parts.map((p) => [p.band, p.lessons.length])).toEqual([
      ["A1", 2],
      ["A2", 1],
    ]);
    expect(parts[0]?.lessons[0]?.unit?.topic).toBe("food");
  });

  it("draws the plan's lessons with their state from the path when there is a plan", () => {
    const plan: Plan = {
      goal: { band_from: "A2", band_to: "A2" },
      lessons_completed: 0,
      lessons_total: 1,
      units: [{ band: "A2", lessons: [{ lesson_id: "L3", title: "Ba", status: "new" }] }],
    };
    const parts = buildParts(path, plan);
    expect(parts).toHaveLength(1);
    expect(parts[0]?.band).toBe("A2");
    expect(parts[0]?.lessons[0]?.status).toBe("new");
    expect(parts[0]?.lessons[0]?.title).toBe("Ba");
  });

  it("is empty without a path", () => {
    expect(buildParts(null, null)).toEqual([]);
  });
});

describe("lessons by id", () => {
  const parts = buildParts(path, null);

  it("finds a lesson and its order in its part", () => {
    expect(findLesson("L2", parts, path)?.title).toBe("Hai");
    expect(orderOf("L2", parts)).toBe(2);
    expect(orderOf("L3", parts)).toBe(1);
    expect(orderOf("NOPE", parts)).toBe(0);
  });

  it("collects a band's lessons across parts", () => {
    expect(bandLessons(parts, "A1").map((l) => l.lesson_id)).toEqual(["L1", "L2"]);
    expect(bandLessons(parts, "C2")).toEqual([]);
  });
});

describe("trail geometry", () => {
  const lessons = Array.from({ length: 13 }, (_, i) => ({ lesson_id: `L${i}` }));

  it("spaces the coins a row apart and leaves room for the next flag", () => {
    const g = geometry(false);
    const plain = layout(lessons, null, g);
    const withNext = layout(lessons, "L1", g);
    expect(plain[1]?.y).toBe(g.top + g.row);
    expect((withNext[1]?.y ?? 0) - (plain[1]?.y ?? 0)).toBe(g.flag);
  });

  it("adds a gap at each chapter, and a chapter sign per twelve lessons", () => {
    const g = geometry(false);
    const points = layout(lessons, null, g);
    const gap = (points[12]?.y ?? 0) - (points[11]?.y ?? 0);
    expect(gap).toBe(g.row + g.chapterGap);
    const signs = chapters(points);
    expect(signs.map((s) => [s.number, s.start, s.end])).toEqual([
      [1, 0, 12],
      [2, 12, 13],
    ]);
  });

  it("has no chapter signs for a short trail", () => {
    expect(chapters(layout(lessons.slice(0, 5), null, geometry(false)))).toEqual([]);
  });

  it("keeps the trail at least its minimum height", () => {
    const g = geometry(true);
    expect(trailHeight([], g)).toBe(0);
    expect(trailHeight(layout(lessons.slice(0, 1), null, g), g)).toBe(g.minHeight);
  });

  it("draws the road through every coin, and a star between each pair", () => {
    const points = layout(lessons.slice(0, 3), null, geometry(false));
    const d = roadD(points);
    expect(d.startsWith("M")).toBe(true);
    expect(d.split(" C")).toHaveLength(3);
    expect(roadStars(points)).toHaveLength(2);
    expect(roadD(points.slice(0, 1))).toBe("");
  });
});

describe("trail invariants, for every size and width", () => {
  const ids = (count: number) => Array.from({ length: count }, (_, i) => ({ lesson_id: `lesson-${i}` }));
  for (const mobile of [false, true]) {
    for (const count of [0, 1, 2, 5, 12, 13, 30, 100]) {
      it(`${count} lessons, ${mobile ? "mobile" : "desktop"}: ordered, spaced, finite and contained`, () => {
        const g = geometry(mobile);
        const points = layout(ids(count), "lesson-0", g);
        expect(points).toHaveLength(count);
        const height = trailHeight(points, g);
        if (!count) expect(height).toBe(0);
        points.forEach((point, i) => {
          expect(Number.isFinite(point.x) && Number.isFinite(point.y)).toBe(true);
          expect(Math.abs(point.x)).toBeLessThanOrEqual(g.swing[1]);
          expect(point.y).toBeLessThan(height);
          if (i) expect(point.y - (points[i - 1]?.y ?? 0)).toBeGreaterThanOrEqual(g.row);
        });
        const signs = chapters(points);
        expect(signs).toHaveLength(count > 12 ? Math.ceil(count / 12) : 0);
        expect(new Set(signs.map((s) => s.number)).size).toBe(signs.length);
      });
    }
  }

  it("does not change the lessons it is given", () => {
    const original = ids(30);
    const before = JSON.stringify(original);
    layout(original, "lesson-20", geometry(false));
    expect(JSON.stringify(original)).toBe(before);
  });

  it("covers every lesson count at any width, the first strip at the top and the last past the trail", () => {
    for (const width of [280, 360, 760, 1240]) {
      for (const ratio of [2 / 3, 3]) {
        for (const count of [1, 3, 5, 15, 50]) {
          const g = geometry(width <= 700);
          const h = trailHeight(layout(ids(count), "lesson-0", g), g);
          const tiles = terrainTiles(h, width, ratio);
          const first = tiles[0];
          const last = tiles[tiles.length - 1];
          expect(first?.top).toBe(0);
          expect(first?.height).toBe(width * ratio);
          expect((last?.top ?? 0) + (last?.height ?? 0)).toBeGreaterThanOrEqual(h);
        }
      }
    }
  });

  it("ignores invalid dimensions", () => {
    expect(terrainTiles(200, 0)).toEqual([]);
    expect(terrainTiles(Number.NaN, 390)).toEqual([]);
    expect(terrainTiles(200, Number.POSITIVE_INFINITY)).toEqual([]);
    expect(terrainTiles(200, 390, 0)).toEqual([]);
  });
});

describe("terrain strips", () => {
  it("fills a long section with overlapping strips", () => {
    const tiles = terrainTiles(1000, 200, 3);
    expect(tiles.map((t) => t.index)).toEqual([0, 1]);
    expect(tiles[0]?.height).toBe(600);
  });

  it("needs one strip for a short section and none for an empty one", () => {
    expect(terrainTiles(100, 200, 3)).toHaveLength(1);
    expect(terrainTiles(0, 200, 3)).toEqual([]);
    expect(terrainTiles(100, 0, 3)).toEqual([]);
  });
});

describe("the goal card", () => {
  it("starts the week on Monday and marks the day of the last record", () => {
    // 2026-12-09 is a Wednesday.
    const cells = calendarWeek({ week: [{ date: "2026-12-09", seconds: 60 }] });
    expect(cells.map((c) => c.dayName)).toEqual(["T2", "T3", "T4", "T5", "T6", "T7", "CN"]);
    expect(cells[0]?.date).toBe("2026-12-07");
    expect(cells[2]).toMatchObject({ date: "2026-12-09", isToday: true, isFuture: false, seconds: 60 });
    expect(cells[3]?.isFuture).toBe(true);
    expect(cells[1]?.isToday).toBe(false);
  });

  it("shows the seconds as minutes once a minute has passed", () => {
    expect(shownSeconds(0)).toBe("0");
    expect(shownSeconds(45)).toBe("45s");
    expect(shownSeconds(90)).toBe("1.5");
  });

  it("writes the date as the page does and the lesson length as minutes", () => {
    expect(dmy("2026-12-09")).toBe("09/12/2026");
    expect(minutes({ steps: 0 })).toBe("2 phút");
    expect(minutes({ steps: 6 })).toBe("6 phút");
  });

  it("names the next lesson's action from its status", () => {
    expect(actionFor("completed")).toBe("Luyện lại");
    expect(actionFor("started")).toBe("Tiếp tục học");
    expect(actionFor("new")).toBe("Bắt đầu học");
    expect(actionFor(undefined)).toBe("Bắt đầu học");
  });
});

describe("companions", () => {
  it("has a companion and a tip for every band", () => {
    for (const band of ["A1", "A2", "B1", "B2", "C1", "C2"]) {
      expect(CAST[band]?.tip).toBeTruthy();
      expect(CAST[band]?.art).toMatch(/\/static\/art\/adventure\/mascot-[a-z]+-v3\.webp$/);
    }
  });
});
