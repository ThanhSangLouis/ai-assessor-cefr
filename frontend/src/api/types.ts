// The shapes of the admin responses. The backend returns plain dicts for these
// (services/web/admin_*.py), so the OpenAPI document cannot describe them; this file
// mirrors what those handlers build. Request bodies are NOT here: they come typed
// from the OpenAPI document (client.ts, BodyOf).

export type Role = "student" | "teacher" | "admin";

export interface Me {
  account_id: string;
  role: Role;
  email?: string | null;
}

export interface Account {
  account_id: string;
  email: string;
  full_name?: string | null;
  role: Role;
  avatar_color?: string | null;
  avatar_icon?: string | null;
  disabled: boolean;
  locked_until?: string | null;
  must_change_password: boolean;
  google_linked: boolean;
  last_login_at?: string | null;
  created_at: string;
  active_sessions?: number;
}

export interface Session {
  device?: string | null;
  method: string;
  created_at: string;
  expires_at: string;
}

export interface Activity {
  action: string;
  actor_id: string;
  created_at: string;
  detail?: string | null;
}

export interface AccountDetail extends Account {
  google_linked_at?: string | null;
  failed_attempts?: number;
  sessions: Session[];
  activity: Activity[];
}

/** A one-time password, shown once on a slip. */
export interface Slip {
  email: string;
  temporary_password: string;
  role?: Role;
}

export interface Created {
  role: Role;
  created: Slip[];
}

export interface Model {
  name: string;
  model_version?: string;
  usable?: boolean;
  error?: string;
  active?: boolean;
  compatible?: boolean;
  incompatible_reason?: string;
  calibration_version?: string;
  cv_pcc?: number | null;
  train_n?: number | null;
  unit_of_inference?: string | null;
}

export interface Range {
  min: number;
  max: number;
}

export interface QcConfig {
  qc_config_version?: string;
  changed_at?: string | null;
  changed_by?: string | null;
  max_bytes?: number;
  editable_here?: boolean;
  editable_fields?: Record<string, Range>;
  [group: string]: unknown;
}

export interface GoogleSetup {
  enabled: boolean;
  problems: string[];
  redirect_uri: string;
  redirect_from_public_url: boolean;
  client_id?: string | null;
  secret_set: boolean;
  allowed_domain?: string | null;
  linked_accounts: number;
}

export interface Pack {
  runs: number;
  price_vnd: number;
}

export interface Plan extends Pack {
  tier: string;
  name: string;
  days: number;
}

export interface Prices {
  from_settings: boolean;
  changed_at?: string | null;
  metering: boolean;
  first_minute_runs: number;
  extra_minute_runs: number;
  upgrade_runs: number;
  passage_runs: number;
  lesson_minute_runs: number;
  lesson_free_per_day: number;
  lesson_daily_cap: number;
  idpoint_per_run: number;
  free_runs: number;
  packs: Pack[];
  plans?: Plan[];
  history?: { version?: string; changed_at?: string }[];
}

export type OrderStatus = "paid" | "pending" | "expired" | "cancelled" | "failed";

export interface Order {
  order_id: string;
  buyer: string;
  runs: number;
  amount_vnd: number;
  status: OrderStatus;
  status_name: string;
  live: boolean;
  created_at: string;
}

export interface OrderDay {
  date: string;
  paid: number;
  revenue_vnd: number;
}

export interface Orders {
  on_sale: boolean;
  live: boolean;
  days: OrderDay[];
  /** D131: what was bought, and how many buyers are paying right now. */
  counts: Partial<Record<"paid" | "pending", number>>;
  orders: Order[];
  /** How many orders match the filter, on every page together. */
  total: number;
  page: number;
  page_size: number;
}

export interface OrderEvent {
  event_type: string;
  created_at: string;
  repeats?: number;
  detail?: {
    outcome?: string;
    code?: string;
    reference?: string;
    via?: string;
    amount?: number | null;
    applied?: boolean;
  };
}

export interface EraseCounts {
  email?: string;
  responses?: number;
  audio_files?: number;
  review_actions?: number;
  response_ids?: string[];
  cutoff_note?: string;
}

export interface CoachDay {
  day: string;
  requests: number;
  upgrades?: number;
  drafts?: number;
  passages?: number;
  failed: number;
  refused_global: number;
  refused_user: number;
  accounts: number;
  cost_usd?: number;
  paid_cost_usd?: number;
  errors?: Record<string, number>;
}

export interface Coach {
  provider: string;
  enabled: boolean;
  missing_key?: string | null;
  tier: "free" | "paid";
  used_today: number;
  cap_today: number;
  daily_requests: number;
  resets_at: string;
  today: CoachDay;
  days: CoachDay[];
  free_used_up?: boolean;
  paid_ready: boolean;
  paid_key_env: string;
  budget_usd: number;
  /** SCRUM-172: on the free tier, what the paid key may spend a day once the free quota is gone (0 = off). */
  overflow_budget_usd: number;
  /** An overflow budget is set and the paid key is there to spend it. */
  overflow_on: boolean;
  overflow_used_usd: number;
  tier_changed_by?: string | null;
  tier_changed_at?: string | null;
}

export interface Health {
  status: string;
  asr_is_real?: boolean;
  recording_enabled?: boolean;
}

export interface Stats {
  total?: number;
  teacher_verified?: number;
  by_status?: Record<string, number>;
  by_band?: Record<string, number>;
}

export interface AuditRow {
  created_at: string;
  actor_id?: string | null;
  action: string;
  target_id?: string | null;
  detail?: string | null;
}

/**
 * What each admin endpoint answers, by path and method. client.ts reads it, so a
 * call needs no type argument: `api.get("/api/v1/admin/accounts")` is already an
 * Account[]. A path missing here answers `unknown`, which the caller must check.
 */
/** SCRUM-209: one task of a usability test session, as the admin reads it. */
export interface UsabilityStep {
  key: string;
  outcome: "done" | "helped" | "skipped" | "n/a" | null;
  started: boolean;
  completed: boolean;
  seconds: number | null;
  note: string | null;
}

export interface UsabilitySus {
  answers: number[];
  score: number;
  hardest: string | null;
  fix_first: string | null;
  submitted_at: string;
}

export interface UsabilitySession {
  name: string | null;
  email: string | null;
  round: number;
  device: string;
  started_at: string;
  steps: UsabilityStep[];
  sus: UsabilitySus | null;
}

export interface UsabilityTaskFigures {
  goal: string;
  standard_s: number;
  attempts: number;
  unaided: number;
  helped: number;
  not_completed: number;
  median_s: number | null;
  errors: number;
}

export interface UsabilityFigures {
  participants: number;
  finished: number;
  tasks: number;
  open: number;
  completion_rate: number | null;
  completion_rate_with_help: number | null;
  errors_per_task: number | null;
  sus_mean: number | null;
  sus_median: number | null;
  per_task: Record<string, UsabilityTaskFigures>;
}

export interface UsabilityRecording {
  name: string | null;
  email: string | null;
  response_id: string;
  submitted_at: string | null;
  model_band: string | null;
  teacher_band: string | null;
  scoring_s: number | null;
}

export interface UsabilityReport {
  rounds: number[];
  figures: Record<string, UsabilityFigures>;
  model: {
    recordings: number;
    scored: number;
    scoring_s_median: number | null;
    scoring_s_max: number | null;
    reviewed: number;
    exact_rate: number | null;
    within_one_rate: number | null;
  };
  sessions: UsabilitySession[];
  recordings: UsabilityRecording[];
  tasks: { key: string; goal: string; standard_s: number }[];
  /** The join code shown to participants at the class task; null when none is set. */
  class_code: string | null;
}

export interface Responses {
  "/api/v1/me": { get: Me };
  "/api/v1/admin/accounts": { get: Account[]; post: Created };
  "/api/v1/admin/accounts/{account_id}": { get: AccountDetail };
  "/api/v1/admin/accounts/{account_id}/reset-password": { post: Slip };
  "/api/v1/admin/accounts/{account_id}/revoke-sessions": { post: { revoked: number } };
  "/api/v1/admin/accounts/{account_id}/unlink-google": { post: Record<string, unknown> };
  "/api/v1/admin/accounts/{account_id}/unlock": { post: Record<string, unknown> };
  "/api/v1/admin/accounts/{account_id}/disable": { post: Record<string, unknown> };
  "/api/v1/admin/accounts/{account_id}/enable": { post: Record<string, unknown> };
  "/api/v1/admin/accounts/{account_id}/role": { post: Record<string, unknown> };
  "/api/v1/admin/accounts/{account_id}/contact": { patch: Record<string, unknown> };
  "/api/v1/admin/accounts/{account_id}/delete": { post: Record<string, unknown> };
  "/api/v1/admin/credits/grant": { post: { credited: boolean; wallet_runs: number } };
  "/api/v1/admin/models": { get: Model[] | { models: Model[] } };
  "/api/v1/admin/usability": { get: UsabilityReport };
  "/api/v1/admin/usability/class-code": { put: { class_code: string | null; class_name: string | null } };
  "/api/v1/admin/models/{name}/activate": { post: { active_model: string; previous_model?: string | null; note?: string } };
  "/api/v1/admin/config": { get: QcConfig; post: { qc_config_version: string } };
  "/api/v1/admin/google": { get: GoogleSetup };
  "/api/v1/admin/prices": { get: Prices; put: Prices };
  "/api/v1/admin/credit-orders": { get: Orders };
  "/api/v1/admin/credit-orders/{order_id}/events": { get: { events: OrderEvent[] } };
  "/api/v1/admin/erase": { get: EraseCounts; post: EraseCounts };
  "/api/v1/admin/coach": { get: Coach };
  "/api/v1/admin/coach/tier": { put: Record<string, unknown> };
  "/api/v1/health": { get: Health };
  "/api/v1/stats": { get: Stats };
  "/api/v1/audit": { get: AuditRow[] };
}
