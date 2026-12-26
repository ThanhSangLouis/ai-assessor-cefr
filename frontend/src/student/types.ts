// The shapes of the learner's own API answers. Like the admin calls (api/types.ts),
// these handlers return plain dicts, so the OpenAPI document cannot describe them;
// this file mirrors what the screens read. Request bodies come typed from the
// OpenAPI document (client.ts, BodyOf).

export type Band = "A1" | "A2" | "B1" | "B2" | "C1" | "C2";

export interface Task {
  task_id: string;
  title: string;
}

/** A row of /me/responses or of /me/progress results. */
export interface ResultRow {
  response_id: string;
  task_id: string;
  status: string;
  created_at: string;
  overall_score?: number | null;
  overall_band?: string | null;
  teacher_verified?: boolean;
  band_position?: { part: "low" | "mid" | "high" } | null;
}

/** D119: the band of the learner's recent responses taken together (report/level.py). */
export interface Level {
  status: "ok" | "chua_du";
  score: number | null;
  band: string | null;
  count: number;
  needed: number;
  max: number;
  days: number;
  near_boundary: boolean;
  /** SCRUM-187: scored responses in the window a teacher has yet to settle. */
  waiting?: number;
  /** SCRUM-187: responses left out because their task has a newer one. */
  repeats?: number;
  /** D124: while there is no level, the task that would add a measurement to it. */
  next_task?: { task_id: string; title: string; band: string | null } | null;
}

export interface Progress {
  results: (ResultRow & { overall_score: number })[];
  level?: Level;
  verified_count?: number;
  trend?: { direction?: string; note?: string };
  note?: string;
  band_thresholds?: Record<string, number>;
}

export interface Achievement {
  code: string;
  group: string;
  icon: string;
  title: string;
  description: string;
  unit: string;
  value: number;
  target: number;
  unlocked: boolean;
  unlocked_at?: string | null;
}

export interface Achievements {
  items: Achievement[];
  groups: { key: string; name: string }[];
  unlocked: number;
  total: number;
}

export interface Pronunciation {
  patterns?: { name: string; enough: boolean; rate: number | null; errors: number; opportunities: number; tip?: string }[];
}

export interface DrillOverview {
  practised: number;
  passed: number;
  pass_streak: number;
  open: { word: string; ipa: string; phrase: string; response_id: string; streak: number }[];
}

export interface ReplayNote {
  response_id: string;
  created_at: string;
  start_s: number;
  end_s: number;
  answer: string;
  intended?: string | null;
}

export interface Bands {
  plan?: { goal?: { band_from?: string } } | null;
  suggested_from?: string | null;
}

export interface Health {
  recording_enabled?: boolean;
}

// ---------------------------------------------------------------- classes (D109)

export interface ClassRow {
  class_id: string;
  name: string;
  archived?: boolean;
  teachers?: { name: string }[];
}

/** A prompt set to the class and where this student is with it (D138). */
export interface AssignedTask {
  assignment_id: string;
  task_id: string;
  prompt_text: string;
  band: string | null;
  due_on: string;
  overdue: boolean;
  /** The prompt can still be answered: it is in the bank and the class is running. */
  open: boolean;
  state: "todo" | "submitted" | "reviewed";
  response_id: string | null;
}

export interface ClassPageData extends ClassRow {
  notice: { text: string; by: string; posted_at: string } | null;
  assignments: AssignedTask[];
  comments: { response_id: string; task_title: string | null; text: string; by: string; decided_at: string }[];
}

export interface MyClasses {
  classes: ClassRow[];
  invitations: ClassRow[];
}

export interface Joined {
  joined: boolean;
  class?: { name: string } | null;
}

// ---------------------------------------------------------------- retell (D069)

export interface Signal {
  text?: string;
  label?: string;
  value?: number | null;
  unit?: string;
}

export interface RoundResult {
  measured?: boolean;
  tip?: string;
  signals?: Signal[];
  changes?: string[];
}

export interface RetellAttempt {
  audio_url: string;
  result: RoundResult;
}

export interface Retell {
  rounds: number[];
  prompt: string;
  done?: RetellAttempt[];
  rewritten_text?: string | null;
  rewritten_ipa?: string[];
}

// ---------------------------------------------------------------- drill (D089)

export interface DrillWord {
  word: string;
  ipa: string;
  phrase: string;
  phrase_ipa: string;
  passed: boolean;
  takes: number;
  streak: number;
  start_s: number;
  end_s: number;
  phrase_start_s: number;
  phrase_end_s: number;
  tip?: string | null;
  pattern_name?: string | null;
}

export interface Drill {
  note: string;
  pass_streak: number;
  words: DrillWord[];
}

export interface DrillTake {
  measured: boolean;
  tip?: string;
  passed?: boolean;
  said?: string | null;
  pattern_tip?: string | null;
  pattern_name?: string | null;
  review_due?: string | null;
  transcript?: string | null;
  drill: Partial<DrillWord>;
}

// ---------------------------------------------------------------- passage (D090)

export interface PassageWord {
  word: string;
  ipa: string;
  passed: boolean;
  streak: number;
}

export interface PassageText {
  passage_id: string;
  source: "model" | "phrases";
  text: string;
  words: string[];
}

export interface PassageState {
  enough: boolean;
  min_words: number;
  pass_streak: number;
  daily_left: number;
  words: PassageWord[];
  offer?: { available?: boolean; price?: { covered_by_run?: boolean; left?: number; runs?: number } | null };
  passage?: PassageText | null;
}

export interface PassageMark {
  index: number;
  status: string;
  teacher?: string | null;
}

export interface PassageTake {
  measured: boolean;
  tip?: string;
  marks: PassageMark[];
  transcript?: string | null;
  words: {
    word: string;
    passed: boolean;
    said?: string | null;
    pattern_tip?: string | null;
    pattern_name?: string | null;
    review_due?: string | null;
    drill?: Partial<PassageWord>;
  }[];
}

// ---------------------------------------------------------------- account (D028, D029)

export interface MyAccount {
  email?: string | null;
  full_name?: string | null;
  email_verified?: boolean;
  must_change_password?: boolean;
  min_password_length?: number;
  created_at?: string | null;
  last_login_at?: string | null;
  password_changed_at?: string | null;
  google?: { linked?: boolean; linked_at?: string | null; domain?: string | null };
}

export interface MyEmail {
  email?: string | null;
  verified?: boolean;
  sending?: boolean;
  reminders?: boolean;
  /** The hour of the day the study reminder goes out, and the hours on offer (SCRUM-172). */
  reminder_hour?: number;
  reminder_hours?: number[];
}
