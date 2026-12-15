// The shapes of the learner's roadmap answers (GET /api/v1/learn, /learn/bands and
// /me/nudges). These handlers return plain dicts, so the OpenAPI document does not
// describe them; this file mirrors what the screen reads.

export type LessonStatus = "completed" | "started" | "new" | "locked" | "unavailable";

export interface LessonItem {
  criterion?: string | null;
  lesson_id: string;
  title: string;
  summary?: string | null;
  steps?: number;
  band?: string | null;
  status?: LessonStatus | string;
}

export interface Unit {
  criterion?: string | null;
  band?: string | null;
  topic?: string | null;
  lessons: LessonItem[];
}

export interface PathView {
  path_id: string;
  title: string;
  units: Unit[];
  lessons_total: number;
  lessons_completed: number;
}

export interface NextLesson {
  lesson_id: string;
  title: string;
  basis: string;
  reason: string;
}

export interface WeekDay {
  date: string;
  seconds: number;
}

export interface Today {
  seconds: number;
  goal_seconds: number;
  goal_met: boolean;
  streak: number;
  week: WeekDay[];
  rest_days: string[];
}

export interface LearnView {
  paths: { path_id: string; title: string }[];
  path: PathView | null;
  next: NextLesson | null;
  today: Today | null;
  achievements?: { unlocked: number; total: number };
  reviews_due?: number;
}

/** The band plan of D074: the bands the learner studies, and the path that follows them. */
export interface Plan {
  goal: { band_from: string; band_to: string; assigned_by?: string | null; path_title?: string | null };
  units: Unit[];
  lessons_completed: number;
  lessons_total: number;
}

export interface BandsView {
  plan: Plan | null;
  suggested_from: string;
  suggested_to: string;
  assessed_band?: string | null;
}

export interface Nudge {
  kind: string;
  text: string;
  href: string;
  urgent: boolean;
}
