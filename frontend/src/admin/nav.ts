export type TabKey = "overview" | "accounts" | "orders" | "ai" | "models" | "config" | "usability";

/**
 * The areas of the admin screen, in the order the sidebar lists them. The links
 * themselves are drawn by shell/Shell.tsx (the "Quản trị" group); the names here are the
 * page titles and must stay the same words.
 */
export const TAB_NAMES: Record<TabKey, string> = {
  overview: "Tổng quan",
  accounts: "Tài khoản",
  orders: "Đơn hàng",
  ai: "AI viết lại",
  models: "Mô hình",
  config: "Cấu hình",
  usability: "Thực nghiệm",
};
