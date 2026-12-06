// The one-click actions on an account: the question asked first (none for the
// harmless ones), the endpoint, and what to say once done.
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { api, type PathFor } from "../../api/client";
import type { Account, Slip } from "../../api/types";
import { notify } from "../../lib/shell";
import { useConfirm } from "../../ui/Confirm";
import { keys, nameOf } from "../queries";

export type ActionKey = "reset" | "revoke" | "unlinkGoogle" | "unlock" | "disable" | "enable";

interface ActionSpec {
  path: PathFor<"post">;
  ask?: { title: string; message: (a: Account) => string; ok: string; danger?: boolean };
  done: (a: Account, d: Record<string, unknown>) => string;
}

export const ACTIONS: Record<ActionKey, ActionSpec> = {
  reset: {
    path: "/api/v1/admin/accounts/{account_id}/reset-password",
    ask: {
      title: "Cấp mật khẩu tạm mới?",
      message: (a) => `Cấp mật khẩu tạm mới cho ${nameOf(a)}? Mọi phiên đăng nhập của tài khoản này sẽ kết thúc.`,
      ok: "Cấp mật khẩu tạm",
    },
    done: (a) => `Đã cấp mật khẩu tạm mới cho ${nameOf(a)}.`,
  },
  revoke: {
    path: "/api/v1/admin/accounts/{account_id}/revoke-sessions",
    ask: {
      title: "Đăng xuất mọi thiết bị?",
      message: (a) => `Đăng xuất ${nameOf(a)} khỏi mọi thiết bị? Mật khẩu giữ nguyên.`,
      ok: "Đăng xuất",
    },
    done: (a, d) => `Đã đăng xuất ${nameOf(a)} khỏi ${String(d.revoked ?? 0)} phiên.`,
  },
  unlinkGoogle: {
    path: "/api/v1/admin/accounts/{account_id}/unlink-google",
    ask: {
      title: "Gỡ liên kết Google?",
      message: (a) => `Gỡ liên kết Google của ${nameOf(a)}? Họ vẫn đăng nhập được bằng mật khẩu.`,
      ok: "Gỡ liên kết",
    },
    done: (a) => `Đã gỡ liên kết Google của ${nameOf(a)}.`,
  },
  unlock: {
    path: "/api/v1/admin/accounts/{account_id}/unlock",
    done: (a) => `Đã gỡ khoá ${nameOf(a)}.`,
  },
  disable: {
    path: "/api/v1/admin/accounts/{account_id}/disable",
    ask: {
      title: "Tắt tài khoản?",
      message: (a) => `Tắt tài khoản ${nameOf(a)}? Người dùng bị đăng xuất ngay; dữ liệu vẫn giữ nguyên.`,
      ok: "Tắt tài khoản",
      danger: true,
    },
    done: (a) => `Đã tắt ${nameOf(a)}.`,
  },
  enable: {
    path: "/api/v1/admin/accounts/{account_id}/enable",
    done: (a) => `Đã bật lại ${nameOf(a)}.`,
  },
};

/**
 * Runs an action on one account (CODING_CONVENTION_RULES 3.4: a write is a useMutation,
 * started from an event handler). Asks first when the action needs it, then
 * refreshes the list and the account's own sheet. A new one-time password goes to
 * `onSlip`, to be printed.
 */
export function useAccountAction(onSlip: (slips: Slip[], role: Account["role"]) => void) {
  const ask = useConfirm();
  const qc = useQueryClient();
  const mutation = useMutation({
    mutationFn: ({ key, account }: { key: ActionKey; account: Account }) =>
      // Every action path has one {account_id} slot; the union of paths hides that from tsc.
      api.post(ACTIONS[key].path, undefined, { slots: { account_id: account.account_id } } as never) as Promise<Record<string, unknown>>,
    onSuccess: (d, { key, account }) => {
      if (key === "reset") onSlip([d as unknown as Slip], account.role);
      notify(ACTIONS[key].done(account, d), "ok");
      return Promise.all([
        qc.invalidateQueries({ queryKey: keys.accounts }),
        qc.invalidateQueries({ queryKey: keys.account(account.account_id) }),
      ]);
    },
    onError: (e) => notify(e instanceof Error ? e.message : "Thao tác không thành công.", "error", true),
  });

  /** Asks first if the action needs it; true once the action has gone through. */
  async function run(key: ActionKey, account: Account): Promise<boolean> {
    const spec = ACTIONS[key];
    if (spec.ask) {
      const sure = await ask({ title: spec.ask.title, message: spec.ask.message(account), ok: spec.ask.ok, danger: spec.ask.danger });
      if (!sure) return false;
    }
    try {
      await mutation.mutateAsync({ key, account });
      return true;
    } catch {
      return false; // onError has said why
    }
  }

  const v = mutation.variables;
  const busy = mutation.isPending && v ? `${v.key}:${v.account.account_id}` : null;
  return { run, busy };
}
