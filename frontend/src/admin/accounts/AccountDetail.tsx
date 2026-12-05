import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useRef, useState } from "react";
import { api } from "../../api/client";
import type { AccountDetail as Detail, Role, Slip } from "../../api/types";
import { localTime } from "../../lib/format";
import { notify } from "../../lib/shell";
import { useConfirm } from "../../ui/Confirm";
import { Icon } from "../../ui/Icon";
import { Badge, ErrorBox, Loading } from "../../ui/Panel";
import { Sheet } from "../../ui/Sheet";
import { useNav } from "../nav";
import { keys, nameOf, useMetering } from "../queries";
import { useAccountAction, type ActionKey } from "./actions";
import { Avatar } from "./Avatar";
import { ACTIVITY_NAMES, ROLE_NAMES, ROLES, stateChips } from "./rules";

interface Props {
  accountId: string | null;
  myId: string;
  focusGrant: boolean;
  onClose: () => void;
  onSlip: (slips: Slip[], role: Role) => void;
}

/** One account in detail (D029): state, profile, role, security, runs, sessions, history. */
export function AccountDetail({ accountId, myId, focusGrant, onClose, onSlip }: Props) {
  const q = useQuery({
    queryKey: keys.account(accountId ?? ""),
    queryFn: () => api.get("/api/v1/admin/accounts/{account_id}", { slots: { account_id: accountId ?? "" } }),
    enabled: !!accountId,
  });
  const d = q.data;
  return (
    <Sheet
      id="account-dialog"
      open={!!accountId}
      onClose={onClose}
      variant="drawer"
      titleId="account-dialog-h"
      title={
        d ? (
          <div className="adm-profile-head">
            <Avatar account={d} />
            <div>
              <h2 id="account-dialog-h">{nameOf(d)}</h2>
              <p className="adm-chips">
                <span className="role-tag" data-role={d.role}>
                  {ROLE_NAMES[d.role]}
                </span>
                {stateChips(d).map((c) => (
                  <Badge key={c.label} tone={c.tone}>
                    {c.label}
                  </Badge>
                ))}
              </p>
            </div>
          </div>
        ) : (
          <h2 id="account-dialog-h">Tài khoản</h2>
        )
      }
    >
      {q.isPending && <Loading rows={5} />}
      {q.isError && <ErrorBox error={q.error} retry={() => q.refetch()} />}
      {d && <DetailBody d={d} self={d.account_id === myId} focusGrant={focusGrant} onClose={onClose} onSlip={onSlip} />}
    </Sheet>
  );
}

function DetailBody({
  d,
  self,
  focusGrant,
  onClose,
  onSlip,
}: {
  d: Detail;
  self: boolean;
  focusGrant: boolean;
  onClose: () => void;
  onSlip: Props["onSlip"];
}) {
  const nav = useNav();
  const metering = useMetering();
  const { run, busy } = useAccountAction(onSlip);
  const act = async (key: ActionKey) => {
    const ok = await run(key, d);
    // A new one-time password lands on a slip under the sheet: close it so the slip is in view.
    if (ok && key === "reset") onClose();
  };
  const action = (key: ActionKey, icon: string, label: string, extra = "") => (
    <button type="button" className={`secondary ${extra}`.trim()} disabled={busy === `${key}:${d.account_id}`} onClick={() => act(key)}>
      <Icon name={icon} /> {label}
    </button>
  );

  return (
    <div className="adm-detail">
      <dl className="adm-facts">
        <div>
          <dt>Tạo lúc</dt>
          <dd>{localTime(d.created_at)}</dd>
        </div>
        <div>
          <dt>Đăng nhập gần nhất</dt>
          <dd>{d.last_login_at ? localTime(d.last_login_at) : "Chưa đăng nhập"}</dd>
        </div>
        {d.google_linked && (
          <div>
            <dt>Liên kết Google</dt>
            <dd>từ {localTime(d.google_linked_at)}</dd>
          </div>
        )}
        {!!d.failed_attempts && (
          <div>
            <dt>Đăng nhập sai liên tiếp</dt>
            <dd>{d.failed_attempts}</dd>
          </div>
        )}
      </dl>

      {self ? (
        <p className="muted">Đây là tài khoản của bạn: đổi mật khẩu, phiên và Google ở trang Tài khoản.</p>
      ) : (
        <>
          {/* A new role, name or email from the server starts the form afresh. */}
          <ProfileBlock key={`${d.role}|${d.full_name ?? ""}|${d.email}`} d={d} />
          <section className="adm-block" aria-labelledby="security-h">
            <h3 id="security-h">Đăng nhập và bảo mật</h3>
            <div className="adm-action-list">
              {action("reset", "key", "Cấp mật khẩu tạm")}
              {action("revoke", "logout", "Đăng xuất mọi thiết bị")}
              {d.google_linked && action("unlinkGoogle", "x", "Gỡ liên kết Google")}
              {d.locked_until && action("unlock", "unlock", "Gỡ khoá")}
              {d.email && (
                <button
                  type="button"
                  className="secondary"
                  onClick={() => {
                    onClose();
                    nav.eraseFor(d.email);
                  }}
                >
                  <Icon name="trash" /> Xoá dữ liệu bài nói…
                </button>
              )}
            </div>
            <div className="adm-action-apart">
              {d.disabled ? action("enable", "check", "Bật lại tài khoản") : action("disable", "power", "Tắt tài khoản", "danger")}
            </div>
          </section>
          {metering && d.role === "student" && <GrantBlock d={d} focus={focusGrant} />}
          <DeleteZone d={d} onDeleted={onClose} />
        </>
      )}

      {d.sessions.length > 0 && (
        <section className="adm-block">
          <h3>Phiên đang mở</h3>
          <div className="table-scroll">
            <table className="adm-table">
              <thead>
                <tr>
                  <th>Thiết bị</th>
                  <th>Cách đăng nhập</th>
                  <th>Bắt đầu</th>
                  <th>Hết hạn</th>
                </tr>
              </thead>
              <tbody>
                {d.sessions.map((s, i) => (
                  <tr key={i}>
                    <td>{s.device || "Không rõ"}</td>
                    <td>{s.method === "google" ? "Google" : "Mật khẩu"}</td>
                    <td>{localTime(s.created_at)}</td>
                    <td>{localTime(s.expires_at)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}

      <section className="adm-block">
        <h3>Hoạt động gần đây</h3>
        {d.activity.length ? (
          <ol className="activity-list adm-timeline">
            {d.activity.map((x, i) => (
              <li key={i} className="activity">
                <b>{ACTIVITY_NAMES[x.action] ?? x.action}</b>
                <span className="cell-sub">
                  {x.actor_id} · {localTime(x.created_at)}
                  {x.detail ? ` · ${x.detail}` : ""}
                </span>
              </li>
            ))}
          </ol>
        ) : (
          <p className="muted">Chưa có hoạt động nào.</p>
        )}
      </section>
    </div>
  );
}

function ProfileBlock({ d }: { d: Detail }) {
  const qc = useQueryClient();
  const ask = useConfirm();
  const [name, setName] = useState(d.full_name ?? "");
  const [email, setEmail] = useState(d.email ?? "");
  const [role, setRole] = useState<Role>(d.role);

  const refresh = () =>
    Promise.all([qc.invalidateQueries({ queryKey: keys.accounts }), qc.invalidateQueries({ queryKey: keys.account(d.account_id) })]);

  async function saveContact() {
    const body: { full_name?: string; email?: string } = {};
    if (name.trim()) body.full_name = name.trim();
    if (email.trim()) body.email = email.trim();
    if (!Object.keys(body).length) return;
    try {
      await api.patch("/api/v1/admin/accounts/{account_id}/contact", body, { slots: { account_id: d.account_id } });
      notify("Đã lưu họ tên và email.", "ok");
      await refresh();
    } catch (e) {
      notify(e instanceof Error ? e.message : "Chưa lưu được.", "error");
    }
  }

  async function saveRole() {
    if (role === d.role) return;
    const sure = await ask({
      title: "Đổi vai trò?",
      message: `Đổi vai trò của ${nameOf(d)} thành ${ROLE_NAMES[role]}. Quyền đổi ngay ở lần bấm tiếp theo của họ.`,
      ok: "Đổi vai trò",
    });
    if (!sure) return;
    try {
      await api.post("/api/v1/admin/accounts/{account_id}/role", { role }, { slots: { account_id: d.account_id } });
      notify(`Đã đổi vai trò của ${nameOf(d)}.`, "ok");
      await refresh();
    } catch (e) {
      notify(e instanceof Error ? e.message : "Không đổi được vai trò.", "error", true);
    }
  }

  return (
    <section className="adm-block" aria-labelledby="profile-h">
      <h3 id="profile-h">Hồ sơ</h3>
      <div className="adm-grid-2">
        <div className="field">
          <label htmlFor="contact-name">Họ và tên</label>
          <input id="contact-name" maxLength={80} value={name} onChange={(e) => setName(e.target.value)} />
        </div>
        <div className="field">
          <label htmlFor="contact-email">Email đăng nhập</label>
          <input id="contact-email" type="email" maxLength={254} value={email} onChange={(e) => setEmail(e.target.value)} />
        </div>
      </div>
      <div className="adm-row-end">
        <button type="button" className="secondary" onClick={saveContact}>
          Lưu họ tên và email
        </button>
      </div>
      <div className="adm-inline">
        <div className="field">
          <label htmlFor="role-select">Vai trò</label>
          <select id="role-select" value={role} onChange={(e) => setRole(e.target.value as Role)}>
            {ROLES.map((r) => (
              <option key={r} value={r}>
                {ROLE_NAMES[r]}
              </option>
            ))}
          </select>
        </div>
        <button type="button" className="secondary" onClick={saveRole} disabled={role === d.role}>
          Đổi vai trò
        </button>
      </div>
    </section>
  );
}

/** D049: runs an administrator credits by hand, once per reference. Learners only. */
function GrantBlock({ d, focus }: { d: Detail; focus: boolean }) {
  const ask = useConfirm();
  const [runs, setRuns] = useState("5");
  const [reference, setReference] = useState("");
  const [busy, setBusy] = useState(false);
  const refInput = useRef<HTMLInputElement>(null);
  const block = useRef<HTMLElement>(null);
  useEffect(() => {
    if (!focus) return;
    block.current?.scrollIntoView({ block: "center" });
    refInput.current?.focus();
  }, [focus]);

  async function grant() {
    const n = Number(runs);
    if (!Number.isInteger(n) || n < 1 || n > 10000) {
      notify("Số lượt phải là số nguyên từ 1 đến 10.000.", "error");
      return;
    }
    const why = reference.trim();
    if (!why) {
      notify("Ghi lý do hoặc số chứng từ để sau này đối chiếu.", "error");
      refInput.current?.focus();
      return;
    }
    const sure = await ask({ title: `Tặng ${n} lượt?`, message: `Cộng ${n} lượt vào ví của ${nameOf(d)}. Lý do: ${why}.`, ok: "Tặng lượt", icon: "gift" });
    if (!sure) return;
    setBusy(true);
    try {
      const r = await api.post("/api/v1/admin/credits/grant", { email: d.email, runs: n, reference: why });
      notify(
        r.credited
          ? `Đã tặng ${n} lượt. Ví của ${nameOf(d)} còn ${r.wallet_runs} lượt.`
          : `Lý do này đã được cộng trước đó, không cộng thêm. Ví còn ${r.wallet_runs} lượt.`,
        r.credited ? "ok" : "error",
      );
      setReference("");
    } catch (e) {
      notify(e instanceof Error ? e.message : "Không tặng được lượt.", "error", true);
    } finally {
      setBusy(false);
    }
  }

  return (
    <section ref={block} className="adm-block" id="grant-block" aria-labelledby="grant-h">
      <h3 id="grant-h">Tặng lượt</h3>
      <div className="adm-inline">
        <div className="field adm-field-narrow">
          <label htmlFor="grant-runs">Số lượt</label>
          <input id="grant-runs" type="number" min={1} max={10000} step={1} inputMode="numeric" value={runs} onChange={(e) => setRuns(e.target.value)} />
        </div>
        <div className="field adm-grow">
          <label htmlFor="grant-ref">Lý do hoặc số chứng từ</label>
          <input
            id="grant-ref"
            ref={refInput}
            maxLength={80}
            placeholder="Ví dụ: Bù lượt lỗi ngày 29/11"
            autoComplete="off"
            value={reference}
            onChange={(e) => setReference(e.target.value)}
          />
        </div>
        <button type="button" onClick={grant} disabled={busy}>
          <Icon name="gift" /> Tặng lượt
        </button>
      </div>
      <p className="cell-sub">Mỗi lý do chỉ cộng một lần.</p>
    </section>
  );
}

/** Deleting an account for good: the email typed again before the button wakes up. */
function DeleteZone({ d, onDeleted }: { d: Detail; onDeleted: () => void }) {
  const qc = useQueryClient();
  const [typed, setTyped] = useState("");
  const [busy, setBusy] = useState(false);
  const expected = (d.email || d.account_id).toLowerCase();
  const ready = typed.trim().toLowerCase() === expected;

  async function remove() {
    if (!ready) return;
    setBusy(true);
    try {
      await api.post("/api/v1/admin/accounts/{account_id}/delete", { confirm: typed }, { slots: { account_id: d.account_id } });
      notify(`Đã xoá tài khoản ${nameOf(d)}.`, "ok");
      onDeleted();
      await qc.invalidateQueries({ queryKey: keys.accounts });
    } catch (e) {
      notify(e instanceof Error ? e.message : "Không xoá được tài khoản.", "error", true);
      setBusy(false);
    }
  }

  return (
    <details className="danger-zone adm-danger">
      <summary>
        <Icon name="alert" /> Xoá tài khoản
      </summary>
      <p>
        Xoá vĩnh viễn tài khoản cùng bài nói, bản ghi âm và tiến độ học của người này. Không khôi phục được.{" "}
        {d.role === "student"
          ? "Lượt đã mua cũng mất; hồ sơ thanh toán vẫn được giữ."
          : "Bài học đã soạn và các lần duyệt bài vẫn giữ; tài khoản rời khỏi mọi lớp."}
      </p>
      <div className="adm-inline">
        <div className="field adm-grow">
          <label htmlFor="delete-confirm">
            Gõ lại {d.email ? "email" : "mã tài khoản"} <b>{d.email || d.account_id}</b> để xác nhận
          </label>
          <input
            id="delete-confirm"
            autoComplete="off"
            autoCapitalize="none"
            spellCheck={false}
            maxLength={254}
            value={typed}
            onChange={(e) => setTyped(e.target.value)}
          />
        </div>
        <button type="button" className="danger" disabled={!ready || busy} onClick={remove}>
          Xoá vĩnh viễn
        </button>
      </div>
    </details>
  );
}
