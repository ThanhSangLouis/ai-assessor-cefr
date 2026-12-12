// What the payment-result page says for each state of an order (SCRUM-174, D033, D035,
// D131). The server decides the state and sends the facts; this decides the words, the
// icon and which actions a learner sees. Nothing here calls the gateway.

export const RESULT_STATES = ["paid", "pending", "cancelled", "failed", "expired", "left", "unconfirmed", "invalid", "amount"] as const;
export type ResultKey = (typeof RESULT_STATES)[number];

/** The state as the page shows it; a state it does not know is shown as "invalid". */
export function resultKey(state: string): ResultKey {
  return (RESULT_STATES as readonly string[]).includes(state) ? (state as ResultKey) : "invalid";
}

/** The heading in two parts: the first words, and the words set apart after them. */
export function titleOf(key: ResultKey, gateway: string): { first: string; second: string } {
  switch (key) {
    case "paid":
      return { first: "Thanh toán", second: "thành công" };
    case "pending":
      return { first: "Đang chờ", second: "cổng xác nhận" };
    case "cancelled":
      return { first: "Đã huỷ", second: "giao dịch" };
    case "failed":
      return { first: "Thanh toán", second: "không thành công" };
    case "expired":
      return { first: "Đơn đã", second: "hết hạn chờ" };
    case "left":
      return { first: "Bạn đã rời trang thanh toán", second: "" };
    case "unconfirmed":
      return { first: "Chưa xác nhận", second: `được với ${gateway}` };
    case "invalid":
    case "amount":
      return { first: "Không xác nhận được kết quả thanh toán", second: "" };
  }
}

/** The line under the heading for the states that say nothing about the order's facts. */
export function summaryOf(key: ResultKey, gateway: string, orderId: string): string {
  switch (key) {
    case "pending":
      return `Đơn ${orderId} sẽ tự cập nhật khi cổng báo về.`;
    case "left":
      return `Chưa trả gì qua ${gateway}. Bạn đặt lại được ngay.`;
    case "unconfirmed":
      return `Nếu bạn đã trả, đơn sẽ được ghi nhận khi ${gateway} báo về.`;
    case "cancelled":
    case "failed":
    case "expired":
      return "Ví lượt không thay đổi.";
    case "invalid":
      return "Địa chỉ trả về không hợp lệ. Không có gì thay đổi.";
    case "amount":
      return "Số tiền cổng báo về không khớp với đơn. Không có gì thay đổi.";
    case "paid":
      return "";
  }
}

/** The icon of the summary line. */
export function glyphOf(key: ResultKey): string {
  switch (key) {
    case "pending":
    case "unconfirmed":
      return "list";
    case "left":
      return "info";
    case "invalid":
    case "amount":
      return "alert";
    case "cancelled":
    case "failed":
    case "expired":
      return "wallet";
    case "paid":
      return "info";
  }
}

/** A short line of words is set in one flow: no split heading. */
export const isSimple = (key: ResultKey): boolean => key === "left" || key === "invalid" || key === "amount";

/**
 * Whether the title is set plain and the action is the plain button: the simple states,
 * and the failed state on a dark phone.
 */
export const isPlain = (key: ResultKey, dark: boolean, mobile: boolean): boolean =>
  isSimple(key) || (key === "failed" && dark && mobile);

/** The states whose action is to buy again on the credits page, rather than to see the wallet. */
export const canRetry = (key: ResultKey): boolean => key === "cancelled" || key === "failed" || key === "expired" || key === "left";

/** The states that show the amount and the order number as facts. */
export const withFacts = (key: ResultKey): boolean => key === "cancelled" || key === "failed" || key === "expired";

/** A run pack's purchase is counted in runs ("lượt"); a scored assessment's in assessments ("bài"). */
export function unitOf(orderType: string | null | undefined): "lượt" | "bài" {
  return !orderType || orderType === "pack" ? "lượt" : "bài";
}

/** What the gain panel says about the credit: added to the wallet, or to the monthly plan. */
export function creditNote(unit: "lượt" | "bài", credited: boolean): string {
  if (unit === "bài") return credited ? "Đã vào gói tháng" : "Đang được cộng";
  return credited ? "Đã vào ví" : "Đang vào ví";
}

/** 12000 -> "12.000", the way the page groups numbers. */
export const groupDots = (n: number): string => String(Math.trunc(n)).replace(/\B(?=(\d{3})+(?!\d))/g, ".");
