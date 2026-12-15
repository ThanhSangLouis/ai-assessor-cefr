// The navigation of each role (D027, D068, SCRUM-165): what the sidebar lists and which
// item a page marks as "here". The server names the page's item (`nav` in the shell's
// boot data, set by pages.py); the address decides it only among the admin areas.

export type Role = "guest" | "student" | "teacher" | "admin";

export interface NavItem {
  href: string;
  icon: string;
  label: string;
  /** The `nav` values of the pages this item stands for. */
  here: string[];
  /** A count waiting behind the item (D028), filled from /api/v1/me/badges. */
  badge?: "reviews_due" | "queue" | "class_invites";
  /** An area of the admin screen: React follows it without a page load. */
  adminTab?: boolean;
}

export interface NavGroup {
  title?: string;
  items: NavItem[];
}

const STAFF: NavItem[] = [
  { href: "/teach/review", icon: "inbox", label: "Hàng đợi duyệt", here: ["queue"], badge: "queue" },
  { href: "/teach/stats", icon: "chart", label: "Thống kê", here: ["stats"] },
  { href: "/teach/classes", icon: "users", label: "Lớp học", here: ["classes"] },
  { href: "/teach/tasks", icon: "mic", label: "Đề đánh giá", here: ["tasks"] },
  { href: "/teach", icon: "layers", label: "Lộ trình luyện", here: ["teach"] },
];

// SCRUM-172: one entry per area of the admin screen (admin/nav.ts holds the same names).
const ADMIN: NavItem[] = [
  ["/admin", "home", "Tổng quan"],
  ["/admin/accounts", "user", "Tài khoản"],
  ["/admin/orders", "clipboard", "Đơn hàng"],
  ["/admin/ai", "sparkle", "AI viết lại"],
  ["/admin/models", "chip", "Mô hình"],
  ["/admin/config", "scale", "Cấu hình"],
  ["/admin/usability", "target", "Thực nghiệm"],
].map(([href, icon, label]): NavItem => ({ href: href!, icon: icon!, label: label!, here: [], adminTab: true }));

/** The sidebar of a signed-in role. Staff spend no runs (D107): the wallet is the learner's. */
export function navGroups(role: Role, metered: boolean): NavGroup[] {
  if (role === "student") {
    const items: NavItem[] = [
      { href: "/practice", icon: "home", label: "Lộ trình học", here: ["practice"], badge: "reviews_due" },
      { href: "/", icon: "mic", label: "Nộp bài", here: ["submit"] },
      // D068: one entry for the history and the progress, two tabs inside.
      { href: "/my-progress", icon: "trend", label: "Kết quả", here: ["mine", "progress"] },
      // D109: classes join only by the student's own act; invitations wait here.
      { href: "/my-classes", icon: "users", label: "Lớp của tôi", here: ["my_classes"], badge: "class_invites" },
    ];
    if (metered) items.push({ href: "/credits", icon: "star", label: "Lượt của tôi", here: ["credits"] });
    return [{ items }];
  }
  if (role === "admin") return [{ title: "Quản trị", items: ADMIN }, { title: "Giảng dạy", items: STAFF }];
  if (role === "teacher") return [{ items: STAFF }];
  return [];
}

/** Whether `item` is the current page: by `nav`, or, on the admin screen, by the address. */
export function isHere(item: NavItem, nav: string, path: string): boolean {
  if (item.adminTab) return nav === "admin" && path.replace(/\/+$/, "") === item.href;
  return item.here.includes(nav);
}

/** The student's bottom tab bar on a phone (D027). */
export const TABBAR: NavItem[] = [
  { href: "/practice", icon: "home", label: "Lộ trình học", here: ["practice"] },
  { href: "/", icon: "mic", label: "Nộp bài", here: ["submit"] },
  { href: "/my-progress", icon: "trend", label: "Kết quả", here: ["mine", "progress"] },
  { href: "/account", icon: "user", label: "Cá nhân", here: ["account"] },
];

/** Where the brand leads each role. */
export const HOME: Record<Role, string> = { guest: "/", student: "/practice", teacher: "/teach/review", admin: "/admin" };

/** The product page's sections (D093) and the band page, in the visitor's header. */
export const GUEST_SECTIONS = [
  { href: "/#how-it-works", section: "how-it-works", label: "Cách hoạt động" },
  { href: "/#scaffolding-method", section: "scaffolding-method", label: "Phương pháp" },
  { href: "/#for-teachers", section: "for-teachers", label: "Giảng viên" },
  { href: "/#faq", section: "faq", label: "Hỏi đáp" },
];
