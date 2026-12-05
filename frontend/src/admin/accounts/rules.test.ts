import type { Account } from "../../api/types";
import { accountsCsvRows, parseEmails, roleCounts, stateChips, visibleAccounts, type ListView } from "./rules";

const base: Account = {
  account_id: "SV-1",
  email: "an@truong.edu.vn",
  full_name: "Nguyễn An",
  role: "student",
  disabled: false,
  must_change_password: false,
  google_linked: false,
  created_at: "2026-11-01T00:00:00Z",
};
const all: Account[] = [
  base,
  { ...base, account_id: "GV-1", email: "binh@truong.edu.vn", full_name: null, role: "teacher", last_login_at: "2026-12-01T00:00:00Z" },
  { ...base, account_id: "SV-2", email: "chi@truong.edu.vn", full_name: "Trần Chi", disabled: true, must_change_password: true },
];
const view: ListView = { query: "", role: "", state: "", sort: "name", dir: 1 };

describe("visibleAccounts", () => {
  it("keeps every account and sorts by the name shown", () => {
    expect(visibleAccounts(all, view).map((a) => a.account_id)).toEqual(["GV-1", "SV-1", "SV-2"]);
  });
  it("filters by role, state and a query over email, name and code", () => {
    expect(visibleAccounts(all, { ...view, role: "teacher" }).map((a) => a.account_id)).toEqual(["GV-1"]);
    expect(visibleAccounts(all, { ...view, state: "disabled" }).map((a) => a.account_id)).toEqual(["SV-2"]);
    expect(visibleAccounts(all, { ...view, state: "never" }).map((a) => a.account_id)).toEqual(["SV-1", "SV-2"]);
    expect(visibleAccounts(all, { ...view, query: "sv-2" }).map((a) => a.account_id)).toEqual(["SV-2"]);
    expect(visibleAccounts(all, { ...view, query: "TRẦN" }).map((a) => a.account_id)).toEqual(["SV-2"]);
  });
  it("reverses the order with dir -1 and does not change the input", () => {
    const copy = [...all];
    expect(visibleAccounts(all, { ...view, dir: -1 })[0]?.account_id).toBe("SV-2");
    expect(all).toEqual(copy);
  });
});

it("counts accounts per role, all included", () => {
  expect(roleCounts(all)).toEqual({ "": 3, student: 2, teacher: 1, admin: 0 });
});

it("names the states a row wears", () => {
  expect(stateChips(all[2]!).map((c) => c.label)).toEqual(["Đã tắt", "Chờ đổi mật khẩu tạm"]);
  expect(stateChips(base).map((c) => c.label)).toEqual(["Đang dùng"]);
});

it("reads emails one per line or comma separated, once each", () => {
  expect(parseEmails(" An@x.vn\nbinh@x.vn, an@x.vn ;\n\n")).toEqual(["an@x.vn", "binh@x.vn"]);
});

it("exports no password-like field", () => {
  const [head, first] = accountsCsvRows([base]);
  expect(head).not.toContain("mat_khau");
  expect(first).toEqual(["SV-1", "an@truong.edu.vn", "Nguyễn An", "student", "2026-11-01T00:00:00Z", "", 0, 0, 0]);
});
