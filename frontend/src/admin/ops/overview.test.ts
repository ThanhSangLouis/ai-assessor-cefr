import { describe, expect, it } from "vitest";
import type { Account } from "../../api/types";
import { accountFigures } from "./OpsTab";

const NOW = Date.parse("2026-12-05T12:00:00Z");
const acc = (over: Partial<Account>): Account => ({
  account_id: "a",
  email: "a@x.vn",
  role: "student",
  disabled: false,
  must_change_password: false,
  google_linked: false,
  created_at: "2026-11-01T00:00:00Z",
  ...over,
});

describe("accountFigures", () => {
  it("counts people by role, the disabled, the locked and who signed in this week", () => {
    const f = accountFigures(
      [
        acc({ last_login_at: "2026-12-04T08:00:00Z" }),
        acc({ role: "teacher", last_login_at: "2026-11-20T08:00:00Z" }),
        acc({ role: "admin", disabled: true }),
        acc({ locked_until: "2026-12-05T12:15:00Z" }),
        acc({ locked_until: "2026-12-05T11:00:00Z" }),
      ],
      NOW,
    );
    expect(f).toEqual({ total: 5, byRole: { student: 3, teacher: 1, admin: 1 }, disabled: 1, locked: 1, recent: 1 });
  });

  it("gives zeros for an empty list", () => {
    expect(accountFigures([], NOW)).toEqual({ total: 0, byRole: { student: 0, teacher: 0, admin: 0 }, disabled: 0, locked: 0, recent: 0 });
  });
});
