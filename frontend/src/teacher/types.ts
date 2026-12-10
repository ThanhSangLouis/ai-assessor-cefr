// The shapes the teacher screens read. The backend answers these calls with plain
// dicts (the OpenAPI document says only "object"), so they are written out here,
// from what classes_api.py, lessons_api.py and plans_api.py return.
import type { Band } from "./catalog";

export interface Person {
  account_id: string;
  name: string;
  email?: string;
}

/** The bands a learner studies (D074); `assigned_by` is set when a teacher gave the path. */
export interface BandChoice {
  band_from: string;
  band_to: string;
  assigned_by?: string | null;
}

export interface Member extends Person {
  bands: BandChoice | null;
}

export interface ClassRow {
  class_id: string;
  name: string;
  members: number;
  archived?: boolean;
  teachers?: Person[];
}

export interface ClassDetail {
  class_id: string;
  name: string;
  archived?: boolean;
  join_code?: string | null;
  members: Member[];
  invited?: Person[];
  teachers: Person[];
}

export interface AddedMembers {
  added: string[];
  invited: string[];
  pending?: string[];
  already: string[];
  not_students?: string[];
  unknown: string[];
}

export interface AddedTeacher {
  added: boolean;
}

export interface Assigned {
  path_title: string;
  assigned: number;
}

// ---------------------------------------------------------------- the prompt bank (D076)

export interface TaskRow {
  task_id: string;
  band: string;
  prompt_text: string;
  prompt_version: string | number;
  topic_keywords?: string[];
  active: boolean;
}

// ---------------------------------------------------------------- paths, units, lessons (D025)

export interface LessonRow {
  lesson_id: string;
  title: string;
  band: string;
  criterion?: string | null;
  kinds: string[];
  steps: number;
  published_version?: number | null;
  draft_changed?: boolean;
}

export interface UnitRow {
  unit_id: string;
  title: string;
  function?: string;
  band?: string | null;
  topic?: string | null;
  criterion?: string | null;
  lessons: LessonRow[];
}

export interface PathRow {
  path_id: string;
  title: string;
  description?: string;
  status: string;
  band_from?: string | null;
  band_to?: string | null;
  units: UnitRow[];
}

export interface PathBody {
  title: string;
  description: string;
  band_from: Band;
  band_to: Band;
}

export interface UnitBody {
  title: string;
  function: string;
  band: Band;
  topic: string | null;
  criterion: string | null;
}

export interface LessonBody {
  title: string;
  band: Band;
  criterion: string | null;
  summary: string;
  model_text: string;
  keywords: string[];
  free_prompt: string;
}

/** What the language model wrote from a few words (D075). */
export interface LessonDraft {
  title: string;
  summary: string;
  model_text: string;
  keywords: string[];
  free_prompt: string;
}

export interface DraftOffer {
  available: boolean;
  daily?: number;
  daily_left?: number;
}

// ---------------------------------------------------------------- composing a path (D046)

export interface Goal {
  wish: string;
  topics: string[];
  criteria: string[];
  patterns: string[];
  length: number;
  band_from?: string;
  band_to?: string;
}

export interface PlanItem {
  lesson_id: string;
  title: string;
  from_path: string;
  band: string;
  steps: number;
  topic?: string | null;
  criterion?: string | null;
  relevance: number;
  reasons?: string[];
}

export interface PlanUnit {
  title: string;
  lessons: PlanItem[];
}

export interface Proposal {
  plan_id: string;
  candidates: number;
  warnings?: string[];
  units: PlanUnit[];
  goal?: { wish?: string };
  order_model?: { learned: boolean; pairs: number; agreement: number | null } | null;
}

// ---------------------------------------------------------------- statistics (FR-29, FR-76)

/** One day, week or month of the activity chart (storage/activity.py `series`). */
export interface ActivityBucket {
  start: string;
  submitted: number;
  scored: number;
  reviewed: number;
}

export interface Activity {
  granularity: "day" | "week" | "month";
  from: string;
  to: string;
  buckets: ActivityBucket[];
}

export interface PromptBandRow {
  band: string;
  n: number;
  learners: number;
  at: number;
  below: number;
  above: number;
  waiting: number;
}

export interface Agreement {
  decisions: number;
  band_kept: number;
  band_changed: number;
  rate: number | null;
}

/** What `GET /api/v1/review/stats` answers (repository.cohort_stats). */
export interface CohortStats {
  responses: number;
  scored: number;
  speakers: number;
  waiting_for_review: number;
  teacher_verified: number;
  by_band: Record<string, number>;
  by_prompt_band: PromptBandRow[];
  agreement?: Agreement;
}

// ---------------------------------------------------------------- review queue (FR-29, D071, D086)

/** One response waiting for review (`GET /api/v1/review/queue`, schemas.QueueItem). */
export interface QueueRow {
  response_id: string;
  task_id: string;
  status: string;
  overall_0_6?: number | null;
  overall_band?: string | null;
  created_at: string;
  account_id?: string | null;
  student_name?: string | null;
  locked_by?: string | null;
  duration_s?: number | null;
}

// ---------------------------------------------------------------- insights by path (D025, M18, FR-49)

export interface InsightStep {
  step_id: string;
  title: string;
  kind: string;
  attempts: number;
  learners: number;
  pass_rate: number | null;
}

export interface InsightLesson {
  lesson_id: string;
  title: string;
  unit: string;
  band: string;
  learners: number;
  completed: number;
  attempts: number;
  steps: InsightStep[];
  stall_step: string | null;
}

export interface RecentAttempt {
  attempt_id: string;
  learner: string;
  lesson: string;
  step: string;
  kind: string | null;
  round: number | null;
  passed: boolean;
  teacher_reviewed: boolean;
  created_at: string;
}

export interface Insights {
  path: { path_id: string; title: string } | null;
  paths?: { path_id: string; title: string }[];
  lessons: InsightLesson[];
  missed_words: { word: string; count: number; lessons: string[] }[];
  recent: RecentAttempt[];
}

export type WordState = "heard" | "unsure" | "missed";

/** `GET /api/v1/teach/attempts/{id}`: one practice attempt, with what a teacher may correct. */
export interface AttemptDetail {
  learner: string;
  created_at: string;
  round?: number | null;
  audio_url?: string | null;
  machine_passed: boolean;
  overridden_by?: string | null;
  override?: { words?: Record<string, WordState>; note?: string; passed?: boolean | null } | null;
  lesson: { title: string };
  step?: { display_title: string } | null;
  result: {
    words: { index: number | string; text: string; status: WordState; teacher?: WordState | null }[];
    signals?: { text?: string; met?: boolean | null }[];
    found?: { text: string }[];
    missing?: string[];
    transcript?: string;
  };
}
