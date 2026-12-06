import { useQuery } from "@tanstack/react-query";
import { useEffect, useRef, useState } from "react";
import { api } from "../../api/client";
import type { AccountDetail as Detail, Role } from "../../api/types";
import { localTime } from "../../lib/format";
import { notify } from "../../lib/shell";
import { useConfirm } from "../../ui/Confirm";
import { Icon } from "../../ui/Icon";
import { Badge, ErrorBox, Facts, Loading, Stat } from "../../ui/Panel";
import { Select } from "../../ui/Select";
import { Sheet } from "../../ui/Sheet";
import { keys, nameOf, useMetering } from "../queries";
import { useChangeRole, useDeleteAccount, useGrantRuns, useSaveContact } from "./useAccountMutations";
import { useErase, useErasePreview } from "./useErase";
import { Avatar } from "./Avatar";
import { ACTIVITY_NAMES, ROLE_NAMES, ROLES, stateChips } from "./rules";

/** Where the sheet opens: at the runs to grant, or at one of the two deletions. */
export type DetailFocus = "grant" | "erase" | "delete" | null;

interface Props {
  accountId: string | null;
  myId: string;
  focus: DetailFocus;
  onClose: () => void;
}

/**
 * One account in detail (D029). What an administrator edits (name, email, role and
 * runs to grant) is one form with one save at its end, awake only when something
 * changed. Actions that happen at once (a temporary password, signing out, turning
 * the account off) are buttons; the two deletions sit apart, each asking for the
 * email typed again.
 */
export function AccountDetail({ accountId, myId, focus, onClose }: Props) {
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
      {d && <DetailBody d={d} self={d.account_id === myId} focus={focus} onClose={onClose} />}
    </Sheet>
  );
}

// One-click actions (temporary password, sign out, unlock, Google, turn off) live in
// the row menu only; the sheet holds what needs typing: the form and the two deletions.
function DetailBody({ d, self, focus, onClose }: { d: Detail; self: boolean; focus: DetailFocus; onClose: () => void }) {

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
        <p className="muted">
          Đây là tài khoản của bạn. <a href="/account">Mở trang Tài khoản</a>
        </p>
      ) : (
        <>
          {/* A new role, name or email from the server starts the form afresh. */}
          <EditForm key={`${d.role}|${d.full_name ?? ""}|${d.email}`} d={d} focusGrant={focus === "grant"} />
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
                    <td>{(s.device || "Không rõ").replace(" · ", ", ")}</td>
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
                <Facts className="cell-sub">
                  <span>{x.actor_id}</span>
                  <span>{localTime(x.created_at)}</span>
                  {x.detail && <span>{x.detail}</span>}
                </Facts>
              </li>
            ))}
          </ol>
        ) : (
          <p className="muted">Chưa có hoạt động nào.</p>
        )}
      </section>

      {!self && (
        <section className="adm-block adm-danger-block" aria-labelledby="danger-h">
          <h3 id="danger-h">Xoá</h3>
          {d.email && d.role === "student" && <EraseZone d={d} open={focus === "erase"} />}
          <DeleteZone d={d} open={focus === "delete"} onDeleted={onClose} />
        </section>
      )}
    </div>
  );
}

/**
 * Name, email, role and (learners, when runs are counted) runs to grant: one form,
 * one save. The save wakes up only when a field differs from what is stored, asks
 * once with every change listed, then sends each change in turn.
 */
function EditForm({ d, focusGrant }: { d: Detail; focusGrant: boolean }) {
  const ask = useConfirm();
  const metering = useMetering();
  const saveContact = useSaveContact(d.account_id);
  const changeRole = useChangeRole(d.account_id);
  const grant = useGrantRuns();
  const canGrant = metering && d.role === "student";
  const [name, setName] = useState(d.full_name ?? "");
  const [email, setEmail] = useState(d.email ?? "");
  const [role, setRole] = useState<Role>(d.role);
  const [runs, setRuns] = useState("");
  const [reference, setReference] = useState("");
  const [saving, setSaving] = useState(false);
  const runsInput = useRef<HTMLInputElement>(null);
  const grantBox = useRef<HTMLFieldSetElement>(null);
  useEffect(() => {
    if (!focusGrant) return;
    grantBox.current?.scrollIntoView({ block: "center" });
    runsInput.current?.focus();
  }, [focusGrant]);

  const nameChanged = name.trim() !== (d.full_name ?? "") && name.trim() !== "";
  const emailChanged = email.trim().toLowerCase() !== (d.email ?? "").toLowerCase() && email.trim() !== "";
  const roleChanged = role !== d.role;
  const grantAsked = canGrant && (runs.trim() !== "" || reference.trim() !== "");
  const dirty = nameChanged || emailChanged || roleChanged || grantAsked;

  function reset() {
    setName(d.full_name ?? "");
    setEmail(d.email ?? "");
    setRole(d.role);
    setRuns("");
    setReference("");
  }

  async function handleSave() {
    const n = Number(runs);
    if (grantAsked) {
      if (!Number.isInteger(n) || n < 1 || n > 10000) return notify("Số lượt tặng phải là số nguyên từ 1 đến 10.000.", "error");
      if (!reference.trim()) return notify("Ghi lý do hoặc số chứng từ cho lượt tặng.", "error");
    }
    const list = [
      nameChanged && `họ tên: ${name.trim()}`,
      emailChanged && `email: ${email.trim()}`,
      roleChanged && `vai trò: ${ROLE_NAMES[d.role]} → ${ROLE_NAMES[role]} (quyền đổi ngay ở lần bấm tiếp theo của họ)`,
      grantAsked && `tặng ${n} lượt, lý do: ${reference.trim()}`,
    ].filter(Boolean) as string[];
    const sure = await ask({ title: `Lưu ${list.length} thay đổi cho ${nameOf(d)}?`, message: list.map((x) => `• ${x}`).join("\n"), ok: "Lưu thay đổi" });
    if (!sure) return;
    setSaving(true);
    const done: string[] = [];
    try {
      if (nameChanged || emailChanged) {
        await saveContact.mutateAsync({ ...(nameChanged ? { full_name: name.trim() } : {}), ...(emailChanged ? { email: email.trim() } : {}) });
        done.push("hồ sơ");
      }
      if (roleChanged) {
        await changeRole.mutateAsync(role);
        done.push("vai trò");
      }
      if (grantAsked) {
        const r = await grant.mutateAsync({ email: d.email, runs: n, reference: reference.trim() });
        done.push(r.credited ? `${n} lượt (ví còn ${r.wallet_runs})` : `lượt: lý do này đã cộng trước đó, không cộng thêm`);
        setRuns("");
        setReference("");
      }
      notify(`Đã lưu ${done.join(", ")}.`, "ok");
    } catch (e) {
      const why = e instanceof Error ? e.message : "Chưa lưu được.";
      notify(done.length ? `Đã lưu ${done.join(", ")}; phần còn lại lỗi: ${why}` : why, "error", true);
    } finally {
      setSaving(false);
    }
  }

  return (
    <form
      className="adm-block adm-edit"
      aria-labelledby="profile-h"
      onSubmit={(e) => {
        e.preventDefault();
        void handleSave();
      }}
    >
      <h3 id="profile-h">Thông tin tài khoản</h3>
      <div className="adm-edit-grid">
        <div className="field">
          <label htmlFor="contact-name">Họ và tên</label>
          <input id="contact-name" maxLength={80} value={name} onChange={(e) => setName(e.target.value)} />
        </div>
        <div className="field">
          <label htmlFor="contact-email">Email đăng nhập</label>
          <input id="contact-email" type="email" maxLength={254} value={email} onChange={(e) => setEmail(e.target.value)} />
        </div>
        <div className="field">
          <span className="adm-label">Vai trò</span>
          <Select<Role> label="Vai trò" value={role} onChange={setRole} options={ROLES.map((r) => ({ value: r, label: ROLE_NAMES[r] }))} />
        </div>
      </div>
      {canGrant && (
        <fieldset ref={grantBox} className="adm-edit-grant" id="grant-block">
          <legend>Tặng lượt</legend>
          <div className="adm-edit-grid adm-edit-grid-grant">
            <div className="field">
              <label htmlFor="grant-runs">Số lượt</label>
              <input
                id="grant-runs"
                ref={runsInput}
                type="number"
                min={1}
                max={10000}
                step={1}
                inputMode="numeric"
                placeholder="0"
                value={runs}
                onChange={(e) => setRuns(e.target.value)}
              />
            </div>
            <div className="field">
              <label htmlFor="grant-ref">Lý do hoặc số chứng từ</label>
              <input id="grant-ref" maxLength={80} placeholder="Ví dụ: Bù lượt lỗi ngày 29/11" autoComplete="off" value={reference} onChange={(e) => setReference(e.target.value)} />
            </div>
          </div>
          <p className="cell-sub">Mỗi lý do chỉ cộng một lần.</p>
        </fieldset>
      )}
      <div className="adm-edit-foot">
        <span className="muted" aria-live="polite">
          {dirty ? "Có thay đổi chưa lưu" : "Chưa có thay đổi"}
        </span>
        <button type="button" className="secondary" disabled={!dirty || saving} onClick={reset}>
          Hoàn tác
        </button>
        <button type="submit" disabled={!dirty || saving} aria-busy={saving || undefined}>
          <Icon name="check" /> {saving ? "Đang lưu…" : "Lưu thay đổi"}
        </button>
      </div>
    </form>
  );
}

/**
 * FR-34, FR-35: erase this learner's speaking data, here in their sheet. Opening it
 * reads what would go; the button wakes up only when the email is typed again.
 */
function EraseZone({ d, open }: { d: Detail; open: boolean }) {
  const [shown, setShown] = useState(open);
  const [again, setAgain] = useState("");
  const [done, setDone] = useState<string | null>(null);
  const box = useRef<HTMLDetailsElement>(null);
  const preview = useErasePreview(shown ? d.email.toLowerCase() : "");
  const erase = useErase();
  useEffect(() => {
    if (open) box.current?.scrollIntoView({ block: "center" });
  }, [open]);
  const ready = again.trim().toLowerCase() === d.email.toLowerCase();
  const c = preview.data;

  async function handleErase() {
    try {
      const r = await erase.mutateAsync({ email: d.email.toLowerCase(), confirm_email: again.trim() });
      notify("Đã xoá dữ liệu bài nói của người học.", "ok", true);
      setDone(`Đã xoá ${r.responses ?? 0} bài nói, ${r.audio_files ?? 0} tệp ghi âm, ${r.review_actions ?? 0} lần duyệt. ${r.cutoff_note || "Dữ liệu đã dùng huấn luyện các mô hình phát hành trước đó không bị gỡ khỏi mô hình."}`);
      setAgain("");
    } catch (e) {
      notify(e instanceof Error ? `${e.message} Chưa xoá gì cả.` : "Chưa xoá gì cả.", "error", true);
    }
  }

  return (
    <details ref={box} className="danger-zone adm-danger" id="erase-zone" open={open} onToggle={(e) => setShown(e.currentTarget.open)}>
      <summary>
        <Icon name="trash" /> Xoá dữ liệu bài nói
      </summary>
      <p>Xoá vĩnh viễn bài nói, bản ghi âm và các lần duyệt của người học này; tài khoản vẫn giữ. Không hoàn tác được.</p>
      <div id="preview-body" aria-live="polite">
        {preview.isPending && shown && <Loading rows={1} />}
        {preview.isError && <ErrorBox error={preview.error} />}
        {c && (
          <div className="adm-stats adm-stats-3" aria-label="Sẽ xoá">
            <Stat value={c.responses ?? 0} label="Bài nói" />
            <Stat value={c.audio_files ?? 0} label="Tệp ghi âm" />
            <Stat value={c.review_actions ?? 0} label="Lần duyệt" />
          </div>
        )}
      </div>
      {done && <div className="notice notice-ok" id="erase-message">{done}</div>}
      <div className="adm-inline">
        <div className="field adm-grow">
          <label htmlFor="erase-email-again">
            Gõ lại email <b>{d.email}</b> để xác nhận
          </label>
          <input id="erase-email-again" type="email" autoComplete="off" spellCheck={false} value={again} onChange={(e) => setAgain(e.target.value)} />
        </div>
        <button id="erase-button" type="button" className="danger" disabled={!ready || erase.isPending || !c} onClick={handleErase}>
          {erase.isPending ? "Đang xoá…" : "Xoá dữ liệu"}
        </button>
      </div>
    </details>
  );
}

/** Deleting an account for good: the email typed again before the button wakes up. */
function DeleteZone({ d, open, onDeleted }: { d: Detail; open: boolean; onDeleted: () => void }) {
  const remove = useDeleteAccount(d.account_id);
  const [typed, setTyped] = useState("");
  const expected = (d.email || d.account_id).toLowerCase();
  const ready = typed.trim().toLowerCase() === expected;
  const box = useRef<HTMLDetailsElement>(null);
  useEffect(() => {
    if (open) box.current?.scrollIntoView({ block: "center" });
  }, [open]);

  async function handleDelete() {
    if (!ready) return;
    try {
      await remove.mutateAsync(typed);
      notify(`Đã xoá tài khoản ${nameOf(d)}.`, "ok");
      onDeleted();
    } catch (e) {
      notify(e instanceof Error ? e.message : "Không xoá được tài khoản.", "error", true);
    }
  }

  return (
    <details ref={box} className="danger-zone adm-danger" id="delete-zone" open={open}>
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
        <button type="button" className="danger" disabled={!ready || remove.isPending} onClick={handleDelete}>
          Xoá vĩnh viễn
        </button>
      </div>
    </details>
  );
}
