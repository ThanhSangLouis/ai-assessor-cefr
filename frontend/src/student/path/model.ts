// The roadmap's rules, without the page: which lessons form the trail, how the trail
// is laid out, the calendar week of the goal card. Lesson IDs, order and access are
// the server's; nothing here scores or ranks.
import { TOPICS } from "../../teacher/catalog";
import type { LessonItem, LessonStatus, Plan, PathView, Today, Unit } from "./types";

export const BANDS = ["A1", "A2", "B1", "B2", "C1", "C2"] as const;

export const LEVELS: Record<string, string> = {
  A1: "Khởi đầu",
  A2: "Cuộc sống quanh ta",
  B1: "Mở rộng giao tiếp",
  B2: "Giao tiếp tự tin",
  C1: "Giao tiếp nâng cao",
  C2: "Thành thạo",
};

export const STATUS_TEXT: Record<string, string> = {
  completed: "Đã hoàn thành",
  started: "Đang học",
  new: "Chưa học",
  locked: "Chưa mở khóa",
  unavailable: "Không còn mở",
};

export const NUDGE_KIND: Record<string, string> = {
  streak: "Chuỗi ngày",
  reviews: "Ôn tập",
  goal: "Mục tiêu hôm nay",
  credits: "Lượt chấm",
  classes: "Lời mời vào lớp",
};

/** The scenery of each band: its adventure's name and world (practice_adventure.js). */
export const THEMES: Record<string, { title: string; world: string }> = {
  A1: { title: "Rừng xanh", world: "forest" },
  A2: { title: "Miền núi lửa", world: "volcano" },
  B1: { title: "Xứ tuyết", world: "snow" },
  B2: { title: "Dòng sông ngọc", world: "river" },
  C1: { title: "Sa mạc vàng", world: "desert" },
  C2: { title: "Đồng hoa", world: "flowers" },
};

export const CHAPTER_SIZE = 12;
const LABELS = ["T2", "T3", "T4", "T5", "T6", "T7", "CN"];

/** A lesson of the trail: the server's lesson with its unit (for the topic) and band. */
export interface LessonRow extends LessonItem {
  band?: string | null;
  unit?: Unit;
}

/** One band's part of the trail: a run of lessons of one band. */
export interface Part {
  band: string;
  lessons: LessonRow[];
}

export const topicName = (u?: Unit): string => (u?.topic && TOPICS[u.topic]?.[0]) || "";

/** A lesson takes about a minute a step, two at least. */
export const minutes = (l: { steps?: number }): string => `${Math.max(2, Number(l.steps) || 0)} phút`;

/** The date as the page writes it, dd/mm/yyyy (the old common.js dmy). */
export const dmy = (iso: string): string => String(iso).slice(0, 10).split("-").reverse().join("/");

/** Lessons of the path by id, with their unit. */
export function indexPath(path: PathView | null): Map<string, { lesson: LessonItem; unit: Unit }> {
  const out = new Map<string, { lesson: LessonItem; unit: Unit }>();
  for (const u of path?.units ?? []) for (const l of u.lessons) out.set(l.lesson_id, { lesson: l, unit: u });
  return out;
}

/**
 * What the roadmap draws: the plan's lessons when there is a plan, else the path's.
 * A run of lessons of one band is one part.
 */
export function buildParts(path: PathView | null, plan: Plan | null): Part[] {
  const out: Part[] = [];
  const add = (band: string, lesson: LessonRow) => {
    const last = out[out.length - 1];
    if (last && last.band === band) last.lessons.push(lesson);
    else out.push({ band, lessons: [lesson] });
  };
  if (plan && Array.isArray(plan.units)) {
    const byId = indexPath(path);
    for (const u of plan.units) {
      for (const item of u.lessons) {
        const hit = byId.get(item.lesson_id);
        const lesson: LessonRow = {
          ...(hit ? hit.lesson : { lesson_id: item.lesson_id, title: "" }),
          ...item,
          status: item.status,
          unit: hit ? hit.unit : u,
          band: item.band || (hit && hit.lesson.band) || u.band,
        };
        add(String(u.band || lesson.band || "").toUpperCase(), lesson);
      }
    }
    return out;
  }
  for (const u of path?.units ?? []) {
    for (const l of u.lessons) add(String(u.band || l.band || "").toUpperCase(), { ...l, unit: u });
  }
  return out;
}

/** A lesson of the parts (or of the path) by id, with its unit. */
export function findLesson(id: string, parts: Part[], path: PathView | null): LessonRow | null {
  for (const part of parts) {
    const hit = part.lessons.find((x) => x.lesson_id === id);
    if (hit) return hit;
  }
  const byId = indexPath(path).get(id);
  return byId ? { ...byId.lesson, unit: byId.unit } : null;
}

/** Where a lesson stands in its part, counted from one (0 when it is not drawn). */
export function orderOf(id: string, parts: Part[]): number {
  for (const part of parts) {
    const i = part.lessons.findIndex((x) => x.lesson_id === id);
    if (i >= 0) return i + 1;
  }
  return 0;
}

export const isUnavailable = (status: LessonStatus | string | undefined): boolean =>
  status === "locked" || status === "unavailable";

// Geometry in pixels from the centre line of the road: the coins swing left and right
// of it, a row apart; the coin to study next gets room for its flag.
export interface Geometry {
  row: number;
  top: number;
  flag: number;
  tail: number;
  swing: [number, number];
  chapterGap: number;
  minHeight: number;
}

export function geometry(mobile: boolean): Geometry {
  return mobile
    ? { row: 96, top: 48, flag: 32, tail: 48, swing: [-28, 28], chapterGap: 48, minHeight: 220 }
    : { row: 120, top: 64, flag: 40, tail: 60, swing: [-76, 76], chapterGap: 56, minHeight: 300 };
}

export interface Point {
  x: number;
  y: number;
}

const WAVE = [-0.55, 0.55, 1, 0, -1, -0.55, 0.55, 1, 0, -1, -0.55, 0];

/** Where each lesson's coin sits: a wave, not a hard left/right switch, so long trails vary. */
export function layout(lessons: { lesson_id: string }[], nextId: string | null, g: Geometry): Point[] {
  let y = g.top;
  return lessons.map((lesson, i) => {
    if (i && i % CHAPTER_SIZE === 0) y += g.chapterGap;
    if (lesson.lesson_id === nextId) y += g.flag;
    const point = { x: Math.round(g.swing[1] * (WAVE[i % WAVE.length] ?? 0)), y };
    y += g.row;
    return point;
  });
}

export function trailHeight(points: Point[], g: Geometry): number {
  return points.length ? Math.max(g.minHeight, (points[points.length - 1]?.y ?? 0) + g.tail) : 0;
}

export interface Chapter {
  number: number;
  start: number;
  end: number;
  y: number;
}

/** The chapter signs: one per twelve lessons, when there are more than twelve. */
export function chapters(points: Point[]): Chapter[] {
  if (points.length <= CHAPTER_SIZE) return [];
  const out: Chapter[] = [];
  for (let start = 0; start < points.length; start += CHAPTER_SIZE) {
    out.push({
      number: start / CHAPTER_SIZE + 1,
      start,
      end: Math.min(points.length, start + CHAPTER_SIZE),
      y: Math.max(8, (points[start]?.y ?? 0) - 54),
    });
  }
  return out;
}

/**
 * The terrain strips of a trail: they scale with the width, are clipped for a short
 * section and overlap for a long one, so the painted pixels are never stretched.
 */
export function terrainTiles(height: number, width: number, ratio = 3): { index: number; top: number; height: number; overlap: number }[] {
  if (![height, width, ratio].every(Number.isFinite) || height <= 0 || width <= 0 || ratio <= 0.045) return [];
  const tileHeight = width * ratio;
  const overlap = width * 0.045;
  const step = tileHeight - overlap;
  const count = Math.max(1, Math.ceil((height - tileHeight) / step) + 1);
  return Array.from({ length: count }, (_, index) => ({ index, top: index * step, height: tileHeight, overlap }));
}

/**
 * The road as a path of cubic curves: from each coin it leaves straight down and
 * reaches the next from above, a smooth S, ending at the last coin.
 */
export function roadD(points: Point[]): string {
  if (points.length < 2) return "";
  let d = `M${points[0]?.x ?? 0} ${points[0]?.y ?? 0}`;
  for (let i = 1; i < points.length; i += 1) {
    const a = points[i - 1];
    const z = points[i];
    if (!a || !z) continue;
    const k = Math.round((z.y - a.y) * 0.55);
    d += ` C${a.x} ${a.y + k} ${z.x} ${z.y - k} ${z.x} ${z.y}`;
  }
  return d;
}

/** The small stars along the road, one between each pair of coins. */
export function roadStars(points: Point[]): string[] {
  return points.slice(1).map((point, i) => {
    const before = points[i];
    if (!before) return "";
    const x = (before.x + point.x) / 2;
    const y = (before.y + point.y) / 2;
    return `M${x} ${y - 4}l1.2 2.8 3.1 1.2-3.1 1.2-1.2 2.8-1.2-2.8-3.1-1.2 3.1-1.2Z`;
  });
}

/** The calendar week (Monday to Sunday) that holds the last day of the goal's week. */
export interface WeekCell {
  date: string;
  dayName: string;
  isToday: boolean;
  isFuture: boolean;
  seconds: number;
}

export function calendarWeek(t: Pick<Today, "week">): WeekCell[] {
  const todayIso = t.week.length ? (t.week[t.week.length - 1]?.date ?? "") : "";
  const todayDate = todayIso ? new Date(`${todayIso}T00:00:00`) : new Date();
  const dayOfWeek = todayDate.getDay(); // 0 Sunday .. 6 Saturday
  const mondayOffset = dayOfWeek === 0 ? -6 : 1 - dayOfWeek;
  const weekMap = new Map(t.week.map((w) => [w.date, w.seconds]));
  const days: WeekCell[] = [];
  for (let i = 0; i < 7; i += 1) {
    const d = new Date(todayDate);
    d.setDate(todayDate.getDate() + mondayOffset + i);
    const iso = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
    days.push({
      date: iso,
      dayName: LABELS[i] ?? "",
      isToday: iso === todayIso,
      isFuture: d.getTime() > todayDate.getTime(),
      seconds: weekMap.get(iso) ?? 0,
    });
  }
  return days;
}

/** The goal card's minutes: seconds shown in minutes with one decimal, or in seconds under a minute. */
export function shownSeconds(seconds: number): string {
  const s = Math.round(seconds);
  if (s === 0) return "0";
  if (s >= 60) return String(Math.round((s / 60) * 10) / 10);
  return `${s}s`;
}

/** The lesson a learner should do next, read as the card says it. */
export function actionFor(status: string | undefined): string {
  if (status === "completed") return "Luyện lại";
  if (status === "started") return "Tiếp tục học";
  return "Bắt đầu học";
}

/** The part of the trail that holds the band's lessons, for the band's level card. */
export function bandLessons(parts: Part[], band: string): LessonRow[] {
  return parts.filter((p) => p.band === band).flatMap((p) => p.lessons);
}
