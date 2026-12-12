// The rules of "Lượt của tôi" that do not draw anything: how numbers, dates and
// ledger rows read, and what a refused purchase says. Kept apart from the screens so
// the wording and the classes stay tested (model.test.ts).
import { ApiError } from "../../api/client";
import type { Credits, LedgerEntry, OrderRequest } from "./types";

const VN = { timeZone: "Asia/Ho_Chi_Minh" } as const;

/** A number as the page writes it: vi-VN separators, at most three decimals. */
export const num = (n: number): string => Number(n).toLocaleString("vi-VN", { maximumFractionDigits: 3 });

export const vnd = (n: number): string => `${Number(n).toLocaleString("vi-VN")} đ`;

/** A plan named "Gói …" by the administrator must not read "Gói Gói …". */
export const planLabel = (name: string): string => (/^gói\s/i.test(name) ? name : `Gói ${name}`);

/** "02/12" in Vietnam time. */
export function dayMonth(iso: string): string {
  const parts = new Intl.DateTimeFormat("en-GB", { ...VN, day: "2-digit", month: "2-digit" }).formatToParts(new Date(iso));
  const get = (type: string) => parts.find((p) => p.type === type)?.value ?? "";
  return `${get("day")}/${get("month")}`;
}

const clock = (iso: string): string =>
  new Date(iso).toLocaleTimeString("vi-VN", { ...VN, hour: "2-digit", minute: "2-digit", hourCycle: "h23" });

/** "Hôm nay, 09:57", "Hôm qua, 21:16", otherwise "02/12, 09:57". */
export function when(iso: string | null | undefined, now: number = Date.now()): string {
  if (!iso) return "—";
  const today = new Date(now).toLocaleDateString("en-CA", VN);
  const yesterday = new Date(now - 86_400_000).toLocaleDateString("en-CA", VN);
  const day = new Date(iso).toLocaleDateString("en-CA", VN);
  if (day === today) return `Hôm nay, ${clock(iso)}`;
  if (day === yesterday) return `Hôm qua, ${clock(iso)}`;
  return `${dayMonth(iso)}, ${clock(iso)}`;
}

/** Runs the learner can use now: free, plus the wallet, plus the running plan. */
export function totalOf(c: Credits): number {
  const plan = c.plan?.current;
  return c.free_runs_left + c.wallet_runs + (plan ? Number(plan.left) : 0);
}

/** D107: one line of what a run covers, D094 the lesson path, D106 what costs extra. */
export function costRuleParts(c: Credits): string[] {
  const p = c.prices ?? {};
  const one = c.one_minute ? num(c.one_minute.assessment) : "1";
  const parts = [`${one} lượt / bài nói`, "Đã gồm AI viết lại", "Bài lỗi được trả lượt"];
  if (Number(p.extra_minute_runs) > 0) parts.push(`bài dài hơn 1 phút: +${num(p.extra_minute_runs ?? 0)} lượt mỗi phút thêm`);
  if (Number(p.passage_runs) > 0) parts.push(`đoạn đọc AI thêm: ${num(p.passage_runs ?? 0)} lượt mỗi lần`);
  if (c.lesson) {
    parts.push(
      c.lesson.minute_runs > 0
        ? `lộ trình: còn ${num(c.lesson.free_left_today)}/${num(c.lesson.free_per_day)} lần ghi âm miễn phí hôm nay`
        : "luyện trong lộ trình miễn phí",
    );
  }
  return parts;
}

const ACTION: Record<string, string> = {
  assessment: "Bài đánh giá",
  practice: "Bài luyện tập",
  upgrade: "AI viết lại",
  lesson_draft: "Soạn bài bằng AI",
  drill_passage: "Đoạn đọc (AI)",
  lesson: "Luyện trong lộ trình",
};
const ACTION_ICON: Record<string, string> = {
  assessment: "mic",
  practice: "target",
  upgrade: "sparkle",
  lesson_draft: "pencil",
  drill_passage: "book-open",
  lesson: "path",
};
const STATE: Record<string, string> = { held: "Đang giữ", charged: "Đã trừ", released: "Đã trả lại" };

export interface LedgerView {
  title: string;
  icon: string;
  note: string;
  kind: "back" | "zero" | "held" | "charged";
  sign: string;
  amount: string;
}

/** One line of "Lượt đã dùng gần đây": what it was, what it cost, how it reads. */
export function ledgerView(e: LedgerEntry): LedgerView {
  const free = e.state === "charged" && (!!e.covered_by_run || !!e.used_free_lesson || Number(e.charged_runs) === 0);
  const amount = free ? "0" : num(e.state === "charged" ? e.charged_runs : e.held_runs);
  const note =
    e.covered_by_run && e.state !== "released" ? "Đã gồm trong lượt chấm" : free ? "Miễn phí" : (STATE[e.state] ?? e.state);
  const kind = e.state === "released" ? "back" : free ? "zero" : e.state === "held" ? "held" : "charged";
  const sign = e.state === "released" ? "+" : free ? "" : "−";
  return { title: ACTION[e.action] ?? e.action, icon: ACTION_ICON[e.action] ?? "star", note, kind, sign, amount };
}

export const ORDER_ICON: Record<string, string> = { paid: "check-circle", pending: "clock" };
export const ORDER_PILL: Record<string, string> = { paid: "paid", pending: "pending", failed: "failed" };

export const orderKey = (req: OrderRequest): string =>
  req.kind === "plan" ? `plan:${req.tier}` : req.kind === "upgrade" ? "upgrade" : `pack:${req.runs}`;

/** The sentence for an order that has no payment address (the gateway did not answer). */
export const NO_LINK = "Đơn chưa có liên kết thanh toán. Thử lại sau.";

/** What a refused order says, next to the offer it came from. */
export function orderErrorText(err: unknown): string {
  if (err instanceof ApiError) {
    if (err.status === 409) return "Mỗi chu kỳ một gói: gói hiện tại vẫn đang chạy.";
    if (err.status === 429) return "Bạn vừa tạo nhiều đơn. Thử lại sau ít phút.";
    if (err.status === 502 || err.status === 503) return "Cổng thanh toán chưa phản hồi. Thử lại sau.";
    if (err.status === 0) return "Không kết nối được. Kiểm tra mạng rồi thử lại.";
    if (err.fromServer) return err.message;
  }
  return "Thao tác không thành công. Thử lại sau.";
}
