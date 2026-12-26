// The lesson's shapes, as the learner's and the teacher's preview endpoints send them. The
// server's models (lessons_api.py and the learn/ services) are the source; only the fields the
// screen reads are named here.

export type Mode = "lesson" | "review" | "preview";

export type StepKind = "read_aloud" | "repeat" | "look_up" | "gap" | "keywords" | "starter" | "picture" | "outline" | "free";

export interface Mission {
  kind?: string;
  label: string;
  words?: string[];
}

export interface Step {
  step_id: string;
  kind: StepKind;
  kind_name: string;
  stage: string;
  stage_name: string;
  display_title: string;
  instruction?: string | null;
  text?: string;
  tip?: string | null;
  hint_words?: string[];
  keywords?: string[];
  /** How each hint word and keyword is said. */
  ipa?: Record<string, string>;
  model_audio_url?: string | null;
  min_seconds: number;
  max_seconds?: number;
  /** A free step talks in shrinking rounds (D113): one limit per round. */
  round_limits?: number[];
  starter?: string;
  image_url?: string | null;
  image_alt?: string | null;
  outline?: string[];
  markers?: string[][];
  prep_seconds?: number;
  show_seconds?: number;
  missions?: Mission[];
  /** Set on a review step only: the lesson the word comes from. */
  lesson_title?: string;
  review_id?: string;
}

export interface Word {
  text: string;
  status: "heard" | "unsure" | "missed";
  /** A teacher's correction of the machine's mark, when there is one. */
  teacher?: "heard" | "unsure" | "missed" | null;
  said?: string | null;
  start_s?: number | null;
  pattern?: string | null;
}

export interface Gap {
  index: number;
  status: "correct" | "distractor" | "other" | "missing";
  said?: string | null;
  expected?: string;
}

export interface Found {
  text: string;
  start_s?: number | null;
}

export interface Signal {
  key?: string;
  label?: string;
  value?: number | null;
  target?: number | null;
  unit?: string;
  text?: string;
  met?: boolean | null;
}

/** What one attempt measured and said about the step (lessons' result). */
export interface AttemptResult {
  measured?: boolean;
  passed?: boolean;
  round?: number;
  tip?: string | null;
  changes?: string[];
  words?: Word[];
  gaps?: Gap[];
  found?: Found[];
  missing?: string[];
  /** How each word to say again is said. */
  ipa?: Record<string, string>;
  signals?: Signal[];
  speaking_s?: number;
  teacher_reviewed?: boolean;
  teacher_note?: string | null;
}

/** A review item's outcome: the word, whether it passed, whether it is done, and when it comes back. */
export interface ReviewItem {
  word?: string | null;
  ipa?: string;
  passed: boolean;
  done?: boolean;
  due?: string | null;
}

/** The answer a POST of an attempt sends back. */
export interface AttemptPayload {
  result: AttemptResult;
  attempt_id?: string;
  audio_url?: string;
  progress?: Progress;
  completed_now?: boolean;
  achievements?: { title: string }[];
  items?: ReviewItem[];
  replay?: boolean;
}

export interface Progress {
  completed: boolean;
  free_done: boolean;
}

/** The last attempt stored for one step: its result and recording, so a learner can reopen it. */
export interface LastAttempt {
  result: AttemptResult;
  audio_url?: string;
  passed: boolean;
  round?: number;
  created_at: string;
}

export interface LessonData {
  lesson: {
    title: string;
    band: string;
    summary?: string | null;
    pass_ratio?: number;
    steps: Step[];
  };
  unit: { title: string };
  progress?: Progress;
  passed_steps: string[];
  latest: Record<string, LastAttempt>;
  next_lesson?: { lesson_id: string; title: string } | null;
}

export interface ReviewData {
  steps: { review_id: string; lesson_title: string; step: Step }[];
  open?: number;
  next_due?: string | null;
}

/** The lesson's cost line on a metered deployment (D094, D106). */
export interface Meter {
  metering?: boolean;
  minute_runs?: number;
  free_locked?: boolean;
  left_today?: number;
  daily_cap?: number;
  free_per_day?: number;
  free_left_today?: number;
  runs_left?: number;
}
