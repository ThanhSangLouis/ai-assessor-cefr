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

/** D119, SCRUM-187: one response the level was read from, for the teacher to listen to and settle. */
export interface LevelResponse {
  response_id: string;
  task_title?: string | null;
  created_at: string;
  band: string;
  overall_score: number;
  teacher_verified?: boolean;
}

/** One response of a class member, as the roster lists it: every one, scored or not. */
export interface MemberResponse {
  response_id: string;
  task_title?: string | null;
  created_at: string;
  status: string;
  overall_band?: string | null;
  overall_score?: number | null;
  teacher_verified: boolean;
}

/** D119: the mean of a learner's most recent scored responses, as ONE band. */
export interface Level {
  band: string;
  near_boundary?: boolean;
  responses?: LevelResponse[];
}

export interface Member extends Person {
  bands: BandChoice | null;
  level?: Level | null;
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
  /** D138: empty for an archived class (D108). */
  assignments: ClassAssignment[];
  notice: { text: string; by: string; posted_at: string } | null;
}

export interface ClassAssignment {
  assignment_id: string;
  task_id: string;
  prompt_text: string;
  band: string | null;
  due_on: string;
  overdue: boolean;
  open: boolean;
  submitted: number;
  reviewed: number;
  /** One per member who has answered; a member who is not here has not. */
  answers: { account_id: string; response_id: string; created_at: string; reviewed: boolean }[];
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
  /** What a student can do after the unit (D129 named it `communicative_function`). */
  communicative_function?: string;
  band?: string | null;
  topic?: string | null;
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
  communicative_function: string;
  band: Band;
  topic: string | null;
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
}

// ---------------------------------------------------------------- review queue (FR-29, D071, D086)

/** One response waiting for review (`GET /api/v1/review/queue`, schemas.QueueItem). */
export interface QueueRow {
  response_id: string;
  task_id: string;
  status: string;
  overall_score?: number | null;
  overall_band?: string | null;
  created_at: string;
  account_id?: string | null;
  student_name?: string | null;
  locked_by?: string | null;
  duration_s?: number | null;
  /** Why it was flagged (SCRUM-182): the queue filters by reason without asking for each response. */
  reasons?: string[];
}

// ---------------------------------------------------------------- one response under review (FR-29..31)

/** One recognised word: `is_uncertain` is the server's rule (contracts.Word), not the page's. */
export interface ReviewWord {
  text: string;
  start_s: number | null;
  end_s?: number | null;
  is_uncertain?: boolean;
}

/** A moment the machine points at (contracts.Evidence). */
export interface ReviewEvidence {
  criterion: string;
  kind: string;
  start_s?: number | null;
  end_s?: number | null;
  snippet?: string | null;
  note: string;
}

/** One cut of a long recording, scored on its own (contracts.AnalysisWindow). */
export interface ReviewWindow {
  index: number;
  start_s: number;
  end_s: number;
  overall_score?: number | null;
  band?: string | null;
}

/** What the machine measured per criterion; `confidence` is the older name of `coverage`. */
export interface ReviewCoverage {
  criterion: string;
  coverage?: number | null;
  confidence?: number | null;
}

export interface ReviewAssessment {
  overall_score?: number | null;
  overall_band?: string | null;
  teacher_verified?: boolean;
  interval?: { low: number; high: number; coverage: number; band_set?: string[] } | null;
  windows?: ReviewWindow[];
  window_spread?: number | null;
  criteria?: ReviewCoverage[];
  evidence?: ReviewEvidence[];
}

/** `GET /api/v1/responses/{id}`, the parts the review screen reads. */
export interface ReviewResponse {
  response_id: string;
  status: string;
  reasons?: string[];
  assessment?: ReviewAssessment | null;
  speech_recognition?: { text?: string | null; words?: ReviewWord[] } | null;
}

/** One line of `GET /api/v1/responses/{id}/history` (FR-31). */
export interface HistoryRow {
  decided_at: string;
  old_score?: number | null;
  new_score?: number | null;
  old_band?: string | null;
  new_band?: string | null;
  reason: string;
}
