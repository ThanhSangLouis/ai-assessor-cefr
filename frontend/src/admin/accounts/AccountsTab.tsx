import { useState } from "react";
import type { Account, Role, Slip } from "../../api/types";
import { downloadText, localTime, toCsv } from "../../lib/format";
import { notify } from "../../lib/shell";
import { useConfirm } from "../../ui/Confirm";
import { Icon } from "../../ui/Icon";
import { Menu, type MenuItem } from "../../ui/Menu";
import { Badge, ErrorBox, Loading, Panel } from "../../ui/Panel";
import { Select } from "../../ui/Select";
import { nameOf, useAccounts, useMe, useMetering } from "../queries";
import { AccountDetail, type DetailFocus } from "./AccountDetail";
import { useAccountAction } from "./useAccountAction";
import { useBulkAccounts, type BulkKind } from "./useAccountMutations";
import { Avatar } from "./Avatar";
import { CreateSheet } from "./CreateSheet";
import {
  accountsCsvRows,
  PAGE_SIZE,
  ROLE_NAMES,
  ROLES,
  roleCounts,
  STATE_NAMES,
  stateCounts,
  stateChips,
  visibleAccounts,
  type ListView,
  type SortKey,
  type StateKey,
} from "./rules";
import { Slips } from "./Slips";

/** FR-32, D028: every account, looked after here instead of on the server's command line. */
export function AccountsTab() {
  const accounts = useAccounts();
  const me = useMe();
  const metering = useMetering();
  const myId = me.data?.account_id ?? "";
  const [view, setView] = useState<ListView>({ query: "", role: "", state: "", sort: "name", dir: 1 });
  const [page, setPage] = useState(0);
  const [picked, setPicked] = useState<Set<string>>(new Set());
  const [creating, setCreating] = useState(false);
  const [slips, setSlips] = useState<Slip[]>([]);
  const [openId, setOpenId] = useState<string | null>(null);
  const [focus, setFocus] = useState<DetailFocus>(null);

  const addSlips = (rows: Slip[], role: Role) => {
    setSlips((s) => [...s, ...rows.map((x) => ({ ...x, role: x.role ?? role }))]);
    requestAnimationFrame(() => document.getElementById("slips")?.scrollIntoView({ behavior: "smooth", block: "start" }));
  };
  const { run, busy } = useAccountAction(addSlips);

  // Derived on render; React Compiler caches them while their inputs stay the same.
  const all = accounts.data ?? [];
  const rows = visibleAccounts(all, view);
  const counts = roleCounts(all);
  const states = stateCounts(all);
  const pages = Math.max(1, Math.ceil(rows.length / PAGE_SIZE));
  const at = Math.min(page, pages - 1);
  const shown = rows.slice(at * PAGE_SIZE, (at + 1) * PAGE_SIZE);
  // A ticked row a filter hid stays ticked; one that no longer exists does not count.
  const pickedRows = all.filter((a) => picked.has(a.account_id) && a.account_id !== myId);

  const change = (patch: Partial<ListView>) => {
    setView((v) => ({ ...v, ...patch }));
    setPage(0);
  };
  const sortBy = (sort: SortKey) => setView((v) => ({ ...v, sort, dir: v.sort === sort ? (v.dir === 1 ? -1 : 1) : 1 }));
  const toggle = (id: string, on: boolean) =>
    setPicked((p) => {
      const n = new Set(p);
      if (on) n.add(id);
      else n.delete(id);
      return n;
    });
  const open = (id: string, at: DetailFocus = null) => {
    setFocus(at);
    setOpenId(id);
  };

  const pickable = shown.filter((a) => a.account_id !== myId);
  const allPicked = pickable.length > 0 && pickable.every((a) => picked.has(a.account_id));

  function menuFor(a: Account): MenuItem[] {
    const items: MenuItem[] = [
      { key: "open", icon: "pencil", label: "Xem và sửa", onSelect: () => open(a.account_id) },
      { key: "reset", icon: "key", label: "Cấp mật khẩu tạm", onSelect: () => run("reset", a) },
      { key: "revoke", icon: "logout", label: "Đăng xuất mọi thiết bị", onSelect: () => run("revoke", a) },
    ];
    if (a.locked_until) items.push({ key: "unlock", icon: "unlock", label: "Gỡ khoá đăng nhập", onSelect: () => run("unlock", a) });
    if (a.google_linked) items.push({ key: "unlinkGoogle", icon: "x", label: "Gỡ liên kết Google", onSelect: () => run("unlinkGoogle", a) });
    if (metering && a.role === "student") items.push({ key: "grant", icon: "gift", label: "Tặng lượt", onSelect: () => open(a.account_id, "grant") });
    items.push(
      a.disabled
        ? { key: "enable", icon: "check", label: "Bật lại tài khoản", apart: true, onSelect: () => run("enable", a) }
        : { key: "disable", icon: "power", label: "Tắt tài khoản", apart: true, onSelect: () => run("disable", a) },
    );
    // The two deletions open the sheet at its danger zone: each still asks for the email typed again.
    if (a.email && a.role === "student")
      items.push({ key: "erase", icon: "trash", label: "Xoá dữ liệu bài nói…", danger: true, onSelect: () => open(a.account_id, "erase") });
    items.push({ key: "delete", icon: "alert", label: "Xoá tài khoản…", danger: true, onSelect: () => open(a.account_id, "delete") });
    return items;
  }

  const sortHead = (key: SortKey, label: string) => {
    const on = view.sort === key;
    return (
      <th aria-sort={on ? (view.dir > 0 ? "ascending" : "descending") : "none"}>
        <button type="button" className={`sort-head${on ? " on" : ""}`} onClick={() => sortBy(key)}>
          {label}
          {on && <Icon name={view.dir > 0 ? "arrow-up" : "arrow-down"} />}
        </button>
      </th>
    );
  };

  return (
    <>
      <CreateSheet
        open={creating}
        onClose={() => setCreating(false)}
        onCreated={(c) => {
          setCreating(false);
          addSlips(c.created, c.role);
        }}
      />
      <Slips slips={slips} onHide={() => setSlips([])} />

      <Panel
        icon="users"
        title="Danh sách tài khoản"
        titleId="acc-list-h"
        className="acc-sheet"
        actions={
          <>
            <button type="button" className="secondary" onClick={() => downloadText("danh-sach-tai-khoan.csv", toCsv(accountsCsvRows(all)))} disabled={!all.length}>
              <Icon name="download" /> Tải CSV
            </button>
            <button type="button" onClick={() => setCreating(true)}>
              <Icon name="user-plus" /> Thêm tài khoản
            </button>
          </>
        }
      >
        <div className="adm-toolbar">
          <div className="adm-search">
            <Icon name="search" />
            <label className="visually-hidden" htmlFor="acc-search">
              Tìm theo tên, email hoặc mã
            </label>
            <input
              id="acc-search"
              type="search"
              placeholder="Tìm theo tên, email hoặc mã"
              autoComplete="off"
              value={view.query}
              onChange={(e) => change({ query: e.target.value })}
            />
          </div>
          <div className="adm-seg" role="group" aria-label="Lọc theo vai trò">
            {(["", ...ROLES] as (Role | "")[]).map((r) => (
              <button key={r || "all"} type="button" aria-pressed={view.role === r} onClick={() => change({ role: r })}>
                {r ? ROLE_NAMES[r] : "Tất cả"} <span className="adm-seg-n">{counts[r]}</span>
              </button>
            ))}
          </div>
          <Select<StateKey>
            className="acc-state"
            label="Lọc theo trạng thái"
            value={view.state}
            onChange={(state) => change({ state })}
            options={[
              { value: "", label: "Mọi trạng thái", count: states[""] },
              ...(Object.entries(STATE_NAMES) as [Exclude<StateKey, "">, string][]).map(([k, v]) => ({ value: k, label: v, count: states[k] })),
            ]}
          />
        </div>

        {pickedRows.length > 0 && <BulkBar rows={pickedRows} myId={myId} onDone={() => setPicked(new Set())} />}

        <div id="accounts-body" aria-live="polite">
          {accounts.isPending && <Loading rows={4} />}
          {accounts.isError && <ErrorBox error={accounts.error} retry={() => accounts.refetch()} />}
          {accounts.isSuccess && !rows.length && (
            <div className="adm-empty">
              <Icon name="users" />
              <div>
                {all.length ? (
                  <>
                    <p>Không có tài khoản nào khớp.</p>
                    <button type="button" className="secondary small" onClick={() => change({ query: "", role: "", state: "" })}>
                      Bỏ lọc
                    </button>
                  </>
                ) : (
                  <>
                    <p>Chưa có tài khoản nào.</p>
                    <button type="button" className="small" onClick={() => setCreating(true)}>
                      Tạo tài khoản đầu tiên
                    </button>
                  </>
                )}
              </div>
            </div>
          )}
          {accounts.isSuccess && rows.length > 0 && (
            <div className="table-scroll adm-table-wrap">
              <table className="adm-table accounts-table">
                <thead>
                  <tr>
                    <th className="pick-col">
                      <input
                        type="checkbox"
                        aria-label="Chọn mọi tài khoản trên trang này"
                        checked={allPicked}
                        onChange={(e) => pickable.forEach((a) => toggle(a.account_id, e.target.checked))}
                      />
                    </th>
                    {sortHead("name", "Người dùng")}
                    {sortHead("role", "Vai trò")}
                    <th>Trạng thái</th>
                    {sortHead("last", "Đăng nhập gần nhất")}
                    <th className="action-col">
                      <span className="visually-hidden">Thao tác</span>
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {shown.map((a) => {
                    const mine = a.account_id === myId;
                    const on = picked.has(a.account_id);
                    return (
                      <tr key={a.account_id} className={`${a.disabled ? "row-muted" : ""}${on ? " row-picked" : ""}`.trim() || undefined}>
                        <td className="pick-col">
                          {!mine && (
                            <input type="checkbox" aria-label={`Chọn ${nameOf(a)}`} checked={on} onChange={(e) => toggle(a.account_id, e.target.checked)} />
                          )}
                        </td>
                        <td>
                          <span className="account-cell">
                            <Avatar account={a} />
                            <span>
                              <button type="button" className="link-button account-open" aria-label={`Xem chi tiết ${nameOf(a)}`} onClick={() => open(a.account_id)}>
                                {nameOf(a)}
                              </button>
                              {a.full_name && <span className="cell-sub">{a.email}</span>}
                            </span>
                          </span>
                        </td>
                        <td>
                          <span className="role-tag" data-role={a.role}>
                            {ROLE_NAMES[a.role]}
                          </span>
                        </td>
                        <td>
                          <span className="adm-chips">
                            {stateChips(a).map((c) => (
                              <Badge key={c.label} tone={c.tone}>
                                {c.label}
                              </Badge>
                            ))}
                          </span>
                        </td>
                        <td>
                          {a.last_login_at ? localTime(a.last_login_at) : "Chưa đăng nhập"}
                          {!!a.active_sessions && <span className="cell-sub">{a.active_sessions} phiên đang mở</span>}
                        </td>
                        <td className="action-cell">
                          {mine ? (
                            <span className="you-tag">Bạn</span>
                          ) : (
                            <Menu label={`Thao tác với ${nameOf(a)}`} items={menuFor(a)} trigger={busy?.endsWith(a.account_id) ? <span className="adm-spin" /> : undefined} />
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>

        {pages > 1 && (
          <nav className="adm-pager" aria-label="Trang danh sách tài khoản">
            <span className="muted">
              {at * PAGE_SIZE + 1}–{at * PAGE_SIZE + shown.length} trong {rows.length}
            </span>
            <button type="button" className="secondary small" disabled={at === 0} onClick={() => setPage(at - 1)}>
              Trang trước
            </button>
            <span className="adm-pager-at">
              Trang {at + 1}/{pages}
            </span>
            <button type="button" className="secondary small" disabled={at >= pages - 1} onClick={() => setPage(at + 1)}>
              Trang sau
            </button>
          </nav>
        )}
      </Panel>

      <AccountDetail accountId={openId} myId={myId} focus={focus} onClose={() => setOpenId(null)} />
    </>
  );
}

/**
 * What can be done to many accounts at once. The server has no batch endpoint:
 * each account goes through the same single call a row makes, one after another,
 * so the audit log names every one.
 */
interface BulkBarProps {
  rows: Account[];
  myId: string;
  onDone: () => void;
}

function BulkBar({ rows, myId, onDone }: BulkBarProps) {
  const ask = useConfirm();
  const bulk = useBulkAccounts();
  const busy = bulk.isPending;
  const [newRole, setNewRole] = useState<Role | "">("");

  async function handleBulk(kind: BulkKind, role?: Role) {
    const chosen = rows.filter((a) => a.account_id !== myId);
    const todo =
      kind === "disable" ? chosen.filter((a) => !a.disabled) : kind === "enable" ? chosen.filter((a) => a.disabled) : chosen.filter((a) => a.role !== role);
    if (!todo.length) {
      notify("Các tài khoản đã chọn không cần đổi gì.", "ok");
      setNewRole("");
      return;
    }
    const n = todo.length;
    const question =
      kind === "disable"
        ? { title: `Tắt ${n} tài khoản?`, message: "Họ bị đăng xuất ngay; dữ liệu vẫn giữ nguyên. Bật lại được bất cứ lúc nào.", ok: "Tắt tài khoản", danger: true }
        : kind === "enable"
          ? { title: `Bật lại ${n} tài khoản?`, message: "Họ đăng nhập lại được bằng mật khẩu cũ.", ok: "Bật lại" }
          : { title: `Đổi vai trò của ${n} tài khoản?`, message: `Vai trò mới: ${ROLE_NAMES[role!]}. Quyền của họ đổi ngay ở lần bấm tiếp theo.`, ok: "Đổi vai trò" };
    if (!(await ask(question))) {
      setNewRole("");
      return;
    }
    const { ok, failed } = await bulk.mutateAsync({ kind, ids: todo.map((a) => a.account_id), role });
    failed.forEach((message) => notify(message, "error", true));
    setNewRole("");
    const done = kind === "disable" ? "Đã tắt" : kind === "enable" ? "Đã bật lại" : "Đã đổi vai trò";
    notify(`${done} ${ok}/${n} tài khoản.`, ok === n ? "ok" : "error");
    onDone();
  }

  return (
    <div className="adm-bulk" role="region" aria-label="Thao tác hàng loạt">
      <span className="adm-bulk-count" aria-live="polite">
        Đã chọn {rows.length} tài khoản
      </span>
      <div className="adm-bulk-tools">
        <Select<Role | "">
          className="small"
          label="Vai trò mới"
          placeholder="Đổi vai trò…"
          value={newRole}
          disabled={busy}
          onChange={(r) => {
            setNewRole(r);
            if (r) handleBulk("role", r);
          }}
          options={ROLES.map((r) => ({ value: r, label: ROLE_NAMES[r] }))}
        />
        <button type="button" className="secondary small" disabled={busy} onClick={() => handleBulk("enable")}>
          <Icon name="check" /> Bật lại
        </button>
        <button type="button" className="secondary small" disabled={busy} onClick={() => downloadText("tai-khoan-da-chon.csv", toCsv(accountsCsvRows(rows)))}>
          <Icon name="download" /> Tải CSV
        </button>
        <button type="button" className="secondary small" disabled={busy} onClick={onDone}>
          Bỏ chọn
        </button>
        <button type="button" className="small danger" disabled={busy} onClick={() => handleBulk("disable")}>
          <Icon name="power" /> Tắt
        </button>
      </div>
    </div>
  );
}
