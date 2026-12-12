// The answers of "Lượt của tôi" (/credits): metering for the balance and the ledger,
// billing for the plans, packs and orders. The backend returns plain dicts, so the
// shapes are written here from what the page reads (services/core/billing/billing_api.py).

export interface PlanNow {
  tier: string;
  name: string;
  runs: number;
  used: number;
  left: number;
  ends_at: string;
}

export interface LedgerEntry {
  action: string;
  state: string;
  created_at: string;
  covered_by_run?: boolean;
  used_free_lesson?: boolean;
  charged_runs: number;
  held_runs: number;
}

export type WalletResponse = { metering: false } | Credits;

export interface Credits {
  metering: true;
  free_runs_left: number;
  free_runs_per_cycle: number;
  free_runs_renew_on: string;
  free_locked: boolean;
  wallet_runs: number;
  plan?: { current?: PlanNow | null } | null;
  prices?: { extra_minute_runs?: number; passage_runs?: number } | null;
  one_minute?: { assessment: number } | null;
  lesson?: { minute_runs: number; free_left_today: number; free_per_day: number } | null;
  history: LedgerEntry[];
}

export interface PlanOption {
  tier: string;
  name: string;
  runs: number;
  price_vnd: number;
  days: number;
}

export interface PlanOffer {
  current: PlanNow | null;
  plans: PlanOption[];
  renews: boolean;
  can_buy: boolean;
  upgrade: { name: string; add_runs: number; price_vnd: number } | null;
  next: { name: string; starts_at: string } | null;
  why_not: string | null;
}

export interface Gateway {
  name: string;
  title: string;
  live: boolean;
}

export interface Pack {
  runs: number;
  price_vnd: number;
  per_run_vnd: number;
}

export interface Order {
  order_id: string;
  order_type?: string;
  plan_name: string;
  amount_vnd: number;
  status: string;
  status_name: string;
  created_at: string;
  credited?: boolean;
}

/** /me/credit-packs. When nothing is on sale the answer is only `{ on_sale: false }`. */
export interface CreditPacks {
  on_sale: boolean;
  packs?: Pack[];
  plan_offer?: PlanOffer | null;
  gateways?: Gateway[];
  orders?: Order[];
}

/** One purchase the learner asked for; the gateway is chosen on the page. */
export type OrderRequest = { kind: "plan"; tier: string } | { kind: "upgrade" } | { kind: "pack"; runs: number };

/** A purchase in progress or refused: where it was asked, and what to ask again. */
export interface Attempt {
  area: "plans" | "packs";
  key: string;
  req: OrderRequest;
}

export interface Failure extends Attempt {
  text: string;
}
