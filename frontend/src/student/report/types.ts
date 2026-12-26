// The report of one response, as GET /api/v1/responses/{id} sends it: contracts.Response
// dumped to JSON. Only the fields the screen reads are named here; the server's models
// (src/aicefr/contracts.py) are the source. Optional where the server may leave a field out.
import type { Band } from "../types";

export type ResponseStatus = "QUEUED" | "RUNNING" | "COMPLETED" | "REVIEW_REQUIRED" | "REJECTED" | "FAILED";

export interface RecognisedWord {
  text: string;
  start_s: number;
  end_s: number;
  is_uncertain?: boolean;
}

export interface Transcript {
  text: string;
  words?: RecognisedWord[];
  engine: string;
  model_version: string;
}

export interface AudioQuality {
  duration_ms: number;
  sample_rate_hz: number;
  silence_ratio: number;
  clipping_ratio: number;
  snr_db: number | null;
  qc_status: string;
  qc_config_version?: string;
}

export interface CriterionCoverage {
  criterion: string;
  coverage?: number | null;
  /** The name before `coverage`; old reports still carry it. */
  confidence?: number | null;
}

export interface Evidence {
  evidence_id: string;
  criterion: string;
  kind: string;
  start_s: number | null;
  end_s?: number | null;
  snippet?: string | null;
  note: string;
}

export interface Comment {
  criterion: string | null;
  text: string;
  evidence_refs: string[];
}

export interface Priority {
  feature_name?: string;
  text: string;
  impact: number;
}

export interface WindowScore {
  index: number;
  start_s: number;
  end_s: number;
  overall_score: number | null;
  band: Band | null;
}

export interface Indicator {
  criterion: string;
  feature: string;
  value: number;
  percentile: number;
  higher_is_better: boolean;
}

export interface OutOfRange {
  feature: string;
  value: number;
  trained_low: number;
  trained_high: number;
  accepted_high: number;
}

export interface VocabularyProfile {
  total_words: number;
  counts: Record<string, number>;
  words: Record<string, string[]>;
  band: Band;
  needed: number;
}

export interface BandPosition {
  part: "low" | "mid" | "high";
  share: number;
  band: Band;
  next: Band | null;
}

export interface Assessment {
  overall_score: number | null;
  overall_band: Band | null;
  model_band?: Band | null;
  teacher_verified?: boolean;
  is_calibrated?: boolean;
  /** A score interval the model can state (not shown on the report; its absence marks an uncalibrated model). */
  interval?: unknown;
  calibration_version?: string | null;
  model_version?: string;
  feature_version?: string | null;
  band_map_version?: string | null;
  scored_at?: string | null;
  band_position?: BandPosition | null;
  criteria?: CriterionCoverage[];
  evidence?: Evidence[];
  comments?: Comment[];
  priorities?: Priority[];
  weakest_criteria?: string[];
  reasons?: string[];
  out_of_range?: OutOfRange[];
  indicators?: Indicator[];
  windows?: WindowScore[];
  window_spread?: number | null;
  vocabulary?: VocabularyProfile | null;
}

export interface ReportData {
  status: ResponseStatus;
  assessment: Assessment | null;
  audio_quality: AudioQuality | null;
  speech_recognition: Transcript | null;
  reasons?: string[];
  prompt_version?: string | null;
  /** What teachers decided on this response, oldest first; `reason` is written for the student (D138). */
  reviews?: { reason: string; decided_at: string }[];
  /** Present on a refusal (404 body) only; the screen reads the status code instead. */
  detail?: string;
}

// ---------------------------------------------------------------- next band (D069)

export interface CoachTarget {
  label: string;
  now: number;
  target: number;
  unit: string;
  direction: "up" | "down";
}

export interface NextBand {
  from_band: string;
  to_band: string;
  gap: number | null;
  enough: boolean;
  targets: CoachTarget[];
}

export interface Upgrade {
  from_band: string;
  to_band: string;
  rewritten_text: string;
  /** How each sentence of the text is said. */
  rewritten_ipa: string[];
  changes: { from: string; to: string; ipa: string; why_vi?: string | null }[];
  phrases: { phrase: string; ipa: string; meaning_vi: string }[];
  new_words?: { counts: Record<string, number>; words: Record<string, string[]>; ipa: Record<string, string> };
}

export interface Coach {
  next_band: NextBand | null;
  upgrade: Upgrade | null;
  can_upgrade: boolean;
  upgrade_to: string | null;
  price?: { runs: number; covered_by_run?: boolean } | null;
}

/** The QC limits in force (the page's data attributes), so a refusal quotes the threshold applied. */
export interface Limits {
  minSeconds: number;
  maxSeconds: number;
  maxMib: number;
}

/** What every section of the report reads from the page: who is looking, which response, how to seek the player. */
export interface Shared {
  audioUnavailable?: boolean;
  onAudioError?: () => void;
  id: string;
  isStudent: boolean;
  limits: Limits;
  /** The task this answer was for, from the learner's own list ("Nói lại đề này"); null for staff. */
  taskId: string | null;
  /** Plays the recording from `seconds`, stopping at `end` when given (guided listening). */
  seek: (seconds: number, end?: number) => void;
}

// ---------------------------------------------------------------- guided listening (D056)

export interface ReplayMoment {
  moment_id: string;
  start_s: number;
  end_s: number;
  choice: string | null;
  intended: string;
}

export interface Replay {
  choices: Record<string, string>;
  moments: ReplayMoment[];
}
