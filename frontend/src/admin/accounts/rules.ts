// The accounts list's rules, kept apart from the components so they are tested on
// their own (rules.test.ts): what a filter keeps, how a column sorts, what state
// chips an account wears, and the CSV an administrator downloads.
import type { Account, Role } from "../../api/types";
import { nameOf } from "../queries";

export const ROLE_NAMES: Record<Role, string> = { student: "Sinh viên", teacher: "Giảng viên", admin: "Quản trị" };
export const ROLES = Object.keys(ROLE_NAMES) as Role[];

export type StateKey = "" | "active" | "disabled" | "locked" | "temporary" | "never";
export const STATE_NAMES: Record<Exclude<StateKey, "">, string> = {
  active: "Đang dùng",
  disabled: "Đã tắt",
  locked: "Tạm khoá",
  temporary: "Chờ đổi mật khẩu tạm",
  never: "Chưa đăng nhập",
};
const STATE_TEST: Record<Exclude<StateKey, "">, (a: Account) => boolean> = {
  active: (a) => !a.disabled,
  disabled: (a) => a.disabled,
  locked: (a) => !!a.locked_until,
  temporary: (a) => a.must_change_password,
  never: (a) => !a.last_login_at,
};

export type SortKey = "name" | "role" | "last" | "created";

export interface ListView {
  query: string;
  role: Role | "";
  state: StateKey;
  sort: SortKey;
  dir: 1 | -1;
}

export const PAGE_SIZE = 25;

const SORT_KEY: Record<SortKey, (a: Account) => string> = {
  name: (a) => nameOf(a).toLowerCase(),
  role: (a) => a.role,
  last: (a) => a.last_login_at || "",
  created: (a) => a.created_at || "",
};

export function visibleAccounts(all: Account[], v: ListView): Account[] {
  const q = v.query.trim().toLowerCase();
  const test = v.state ? STATE_TEST[v.state] : null;
  const key = SORT_KEY[v.sort];
  return all
    .filter(
      (a) =>
        (!v.role || a.role === v.role) &&
        (!test || test(a)) &&
        (!q || [a.email, a.full_name, a.account_id].some((x) => (x || "").toLowerCase().includes(q))),
    )
    .sort((x, y) => (key(x) < key(y) ? -1 : key(x) > key(y) ? 1 : 0) * v.dir);
}

/** How many accounts each state filter keeps; "" counts them all. */
export function stateCounts(all: Account[]): Record<StateKey, number> {
  const counts = { "": all.length } as Record<StateKey, number>;
  for (const k of Object.keys(STATE_TEST) as Exclude<StateKey, "">[]) counts[k] = all.filter(STATE_TEST[k]).length;
  return counts;
}

export function roleCounts(all: Account[]): Record<Role | "", number> {
  const counts: Record<Role | "", number> = { "": all.length, student: 0, teacher: 0, admin: 0 };
  all.forEach((a) => (counts[a.role] += 1));
  return counts;
}

export interface Chip {
  label: string;
  tone: string;
}

/** The chips a row wears, in the app's badge colours. */
export function stateChips(a: Account): Chip[] {
  const chips: Chip[] = [a.disabled ? { label: "Đã tắt", tone: "FAILED" } : { label: "Đang dùng", tone: "COMPLETED" }];
  if (a.locked_until) chips.push({ label: "Tạm khoá", tone: "REJECTED" });
  if (a.must_change_password) chips.push({ label: "Chờ đổi mật khẩu tạm", tone: "REVIEW_REQUIRED" });
  if (a.google_linked) chips.push({ label: "Có Google", tone: "QUEUED" });
  return chips;
}

/** One email per line (commas, semicolons and spaces work too), lower case, no duplicates. */
export function parseEmails(text: string): string[] {
  return [...new Set(text.split(/[\s,;]+/).map((v) => v.trim().toLowerCase()).filter(Boolean))];
}

/** Who exists and in what state: no password, no hash, nothing that opens an account. */
export function accountsCsvRows(rows: Account[]): (string | number)[][] {
  return [
    ["ma_tai_khoan", "email", "ho_ten", "vai_tro", "tao_luc", "dang_nhap_gan_nhat", "da_tat", "cho_doi_mat_khau", "co_google"],
    ...rows.map((a) => [
      a.account_id,
      a.email,
      a.full_name || "",
      a.role,
      a.created_at,
      a.last_login_at || "",
      a.disabled ? 1 : 0,
      a.must_change_password ? 1 : 0,
      a.google_linked ? 1 : 0,
    ]),
  ];
}

export const ACTIVITY_NAMES: Record<string, string> = {
  "auth.login": "Đăng nhập",
  "auth.login_failed": "Đăng nhập sai",
  "account.create": "Tạo tài khoản",
  "account.password_change": "Đổi mật khẩu",
  "account.reset_password": "Cấp mật khẩu tạm",
  "account.sessions_revoked": "Đăng xuất mọi thiết bị",
  "account.session_revoked": "Đăng xuất một phiên",
  "account.disable": "Tắt tài khoản",
  "account.delete": "Xoá tài khoản",
  "account.enable": "Bật tài khoản",
  "account.unlock": "Gỡ khoá",
  "account.role_change": "Đổi vai trò",
  "account.google_link": "Liên kết Google",
  "account.google_unlink": "Gỡ liên kết Google",
  "account.signup": "Tự đăng ký",
  "account.google_signup": "Đăng ký bằng Google",
  // The recovery code (D065) is gone since D081; its past entries stay in the log.
  "account.recovery_code": "Tạo mã khôi phục",
  "account.recover": "Đặt lại mật khẩu bằng mã khôi phục",
  "account.contact": "Đổi họ tên hoặc email",
  "account.google_adopt": "Nối đăng nhập Google theo email",
  "auth.recover_failed": "Thử mã khôi phục sai",
  "account.profile": "Sửa hồ sơ",
};
