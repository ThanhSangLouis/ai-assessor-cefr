// The security tab: the password (D028), Google sign-in (D029), the open sessions
// (FR-57) and what happened on the account (D068). An account on a temporary
// password sees only the password form: every other call would be refused.
//
// The rules under the new password tick themselves as the person types, so a
// refusal from the server is the exception, not the way to learn the rules. The
// server checks them again; this is only the courtesy layer.
import { useRef, useState, type FormEvent } from "react";
import { localTime } from "../../lib/format";
import { notify } from "../../lib/shell";
import { Icon } from "../../ui/Icon";
import { CardTitle, messageOf } from "../stage";
import type { MyAccount, MyActivity, MySession } from "../types";
import type { AccountProps } from "./props";
import { useActivity, useChangePassword, useEndOtherSessions, useEndSession, useSessions, useUnlinkGoogle } from "./queries";

export function GoogleLogo() {
  return (
    <svg className="google-logo" viewBox="0 0 48 48" width="18" height="18" aria-hidden="true" focusable="false">
      <path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z" />
      <path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z" />
      <path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z" />
      <path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z" />
    </svg>
  );
}

// ---------------------------------------------------------------- password
function PasswordCard({ props, me }: { props: AccountProps; me: MyAccount | undefined }) {
  const change = useChangePassword();
  const [current, setCurrent] = useState("");
  const [next, setNext] = useState("");
  const [again, setAgain] = useState("");
  const [show, setShow] = useState(false);
  const [message, setMessage] = useState("");
  const currentEl = useRef<HTMLInputElement>(null);
  const nextEl = useRef<HTMLInputElement>(null);
  const againEl = useRef<HTMLInputElement>(null);

  const min = me?.min_password_length || props.minLength || 8;
  const email = (me?.email || "").trim().toLowerCase();
  const typed = next.trim().toLowerCase();
  const rules = {
    length: next.length >= min,
    email: !!next && typed !== email && typed !== email.split("@")[0],
    different: !!next && next !== current,
  };
  const type = show ? "text" : "password";

  async function handleSave(e: FormEvent) {
    e.preventDefault();
    setMessage("");
    if (!current) {
      setMessage("Hãy nhập mật khẩu hiện tại.");
      currentEl.current?.focus();
      return;
    }
    if (!Object.values(rules).every(Boolean)) {
      setMessage("Mật khẩu mới chưa đạt các điều kiện ở trên.");
      nextEl.current?.focus();
      return;
    }
    if (next !== again) {
      setMessage("Hai lần nhập mật khẩu mới chưa khớp nhau.");
      againEl.current?.focus();
      return;
    }
    try {
      const d = await change.mutateAsync({ current_password: current, new_password: next });
      setCurrent("");
      setNext("");
      setAgain("");
      const ended = Number(d.sessions_ended) || 0;
      notify(ended ? `Đã đổi mật khẩu và đăng xuất ${ended} thiết bị khác.` : "Đã đổi mật khẩu.", "ok");
      // The rest of the system opens now; go where this role starts its work.
      if (props.firstTime) window.location.assign(d.home || props.home);
    } catch (err) {
      setMessage(messageOf(err, "Không đổi được mật khẩu."));
    }
  }

  return (
    <div className="rs-card" aria-labelledby="pw-h">
      <CardTitle icon="lock" text="Đổi mật khẩu" id="pw-h" />
      <form id="pw-form" className="ac-form" noValidate onSubmit={handleSave}>
        <label htmlFor="pw-current">Mật khẩu hiện tại{props.firstTime ? " (mật khẩu tạm trên phiếu)" : ""}</label>
        <input ref={currentEl} id="pw-current" type={type} autoComplete="current-password" required value={current} onChange={(e) => setCurrent(e.target.value)} />

        <label htmlFor="pw-new">Mật khẩu mới</label>
        <input
          ref={nextEl}
          id="pw-new"
          type={type}
          autoComplete="new-password"
          required
          minLength={props.minLength}
          aria-describedby="pw-rules"
          value={next}
          onChange={(e) => setNext(e.target.value)}
        />

        <label htmlFor="pw-again">Nhập lại mật khẩu mới</label>
        <input ref={againEl} id="pw-again" type={type} autoComplete="new-password" required value={again} onChange={(e) => setAgain(e.target.value)} />

        <label className="ac-check">
          <input type="checkbox" id="pw-show" checked={show} onChange={(e) => setShow(e.target.checked)} /> Hiện mật khẩu đang gõ
        </label>

        <ul className="pw-rules ac-rules" id="pw-rules">
          <li data-rule="length" className={rules.length ? "met" : undefined}>
            Từ {props.minLength} ký tự trở lên; một câu ngắn dễ nhớ là đủ tốt
          </li>
          <li data-rule="email" className={rules.email ? "met" : undefined}>
            Không trùng với email
          </li>
          <li data-rule="different" className={rules.different ? "met" : undefined}>
            Khác mật khẩu hiện tại
          </li>
        </ul>

        <button type="submit" className="rs-primary ac-wide" id="pw-save" disabled={change.isPending}>
          Lưu mật khẩu mới
        </button>
        <p className="ac-note">
          <Icon name="info" />
          <span>Đổi xong, mọi thiết bị khác đang đăng nhập bằng tài khoản này sẽ bị đăng xuất.</span>
        </p>
        <div id="pw-message" className="ac-message" aria-live="polite">
          {message && <p className="error">{message}</p>}
        </div>
      </form>
    </div>
  );
}

// ---------------------------------------------------------------- Google
function GoogleCard({ props, me }: { props: AccountProps; me: MyAccount | undefined }) {
  const unlink = useUnlinkGoogle();
  const g = me?.google ?? {};

  async function handleUnlink() {
    if (!window.confirm("Gỡ liên kết Google? Sau đó chỉ đăng nhập được bằng email và mật khẩu.")) return;
    try {
      await unlink.mutateAsync();
      notify("Đã gỡ liên kết Google.", "ok");
    } catch {
      notify("Không gỡ được liên kết Google.", "error");
    }
  }

  return (
    <div className="rs-card" aria-labelledby="google-h">
      <h2 id="google-h" className="rs-title">
        <span className="ac-google" aria-hidden="true">
          <GoogleLogo />
        </span>
        <span>Đăng nhập bằng Google</span>
      </h2>
      {props.googleEnabled ? (
        <>
          <p id="google-state" className="ac-state">
            {!me ? (
              "Đang kiểm tra…"
            ) : g.linked ? (
              <>
                <span className="success">Đã liên kết</span> từ {localTime(g.linked_at)}. Bạn đăng nhập được bằng Google hoặc bằng mật khẩu.
              </>
            ) : (
              `Chưa liên kết. Liên kết để đăng nhập bằng Google thay cho mật khẩu.${g.domain ? ` Chỉ tài khoản thuộc tên miền ${g.domain}.` : ""}`
            )}
          </p>
          <div className="ac-row">
            <a className="rs-ghost" id="google-link" href="/auth/google/start?mode=link" hidden={!me || !!g.linked}>
              <GoogleLogo /> Liên kết tài khoản Google
            </a>
            <button type="button" className="rs-ghost" id="google-unlink" hidden={!me || !g.linked} disabled={unlink.isPending} onClick={handleUnlink}>
              Gỡ liên kết
            </button>
          </div>
          <p className="ac-note">
            <Icon name="info" />
            <span>
              Hệ thống giữ một mã băm một chiều của tài khoản Google để nhận ra nó lần sau, và lấy email đã được Google xác minh cùng họ tên
              để điền vào tài khoản khi còn trống; không lưu ảnh. Google không nhận bản ghi âm hay kết quả nào của bạn.
            </span>
          </p>
        </>
      ) : (
        <p className="rs-muted">Đăng nhập bằng Google chưa mở. Bạn vẫn đăng nhập bằng email và mật khẩu.</p>
      )}
    </div>
  );
}

// ---------------------------------------------------------------- sessions (FR-57)
// "recovery": sessions opened with a recovery code before D081 removed it.
const METHOD_NAMES: Record<string, string> = { password: "mật khẩu", google: "Google", recovery: "mã khôi phục" };

function SessionsCard({ open }: { open: boolean }) {
  const q = useSessions(open);
  const end = useEndSession();
  const endOthers = useEndOtherSessions();

  async function handleEnd(s: MySession) {
    try {
      const d = await end.mutateAsync(s.session_id);
      // Ending the session in use is signing out.
      if (d.current) {
        window.location.assign("/login");
        return;
      }
      notify("Đã đăng xuất phiên đó.", "ok");
    } catch {
      notify("Không đăng xuất được phiên này.", "error");
    }
  }

  async function handleEndOthers() {
    try {
      const d = await endOthers.mutateAsync();
      const n = Number(d.revoked) || 0;
      notify(n ? `Đã đăng xuất ${n} thiết bị khác.` : "Không có thiết bị nào khác đang đăng nhập.", "ok");
    } catch (err) {
      notify(messageOf(err, "Không đăng xuất được các thiết bị khác."), "error");
    }
  }

  return (
    <div className="rs-card" aria-labelledby="sessions-h">
      <CardTitle icon="users" text="Phiên đăng nhập" id="sessions-h" />
      <ul className="session-list ac-sessions" id="session-list" aria-busy={q.isPending || undefined}>
        {q.isError && <li className="error">Không tải được danh sách phiên.</li>}
        {q.data && !q.data.length && <li className="muted">Không có phiên nào đang mở.</li>}
        {q.data?.map((s) => {
          const device = s.device || "Thiết bị không rõ";
          const busy = end.isPending && end.variables === s.session_id;
          return (
            <li key={s.session_id} className={`session${s.current ? " current" : ""}`}>
              <span className="session-icon" aria-hidden="true">
                <Icon name={s.current ? "check-circle" : "user"} />
              </span>
              <span className="session-main">
                <b>{device}</b>
                {s.current && (
                  <>
                    {" "}
                    <span className="badge COMPLETED">Máy này</span>
                  </>
                )}
                <span className="cell-sub">
                  Đăng nhập bằng {METHOD_NAMES[s.method] || s.method} lúc {localTime(s.created_at)} · hết hạn {localTime(s.expires_at)}
                </span>
              </span>
              <button
                type="button"
                className="link-button"
                data-session={s.session_id}
                aria-label={`Đăng xuất phiên trên ${device}`}
                disabled={busy}
                onClick={() => handleEnd(s)}
              >
                Đăng xuất
              </button>
            </li>
          );
        })}
      </ul>
      <button type="button" className="rs-ghost ac-wide" id="revoke-others" disabled={endOthers.isPending} onClick={handleEndOthers}>
        Đăng xuất khỏi các thiết bị khác
      </button>
      <p className="ac-note">
        <Icon name="info" />
        <span>Thấy một phiên lạ thì đăng xuất nó rồi đổi mật khẩu.</span>
      </p>
    </div>
  );
}

// ---------------------------------------------------------------- activity (D068)
// What happened, said from the person's side. An action missing here still shows,
// under its code, rather than disappearing from the history.
const ACTIVITY: Record<string, [string, string]> = {
  "auth.login": ["logout", "Đăng nhập"],
  "auth.login_failed": ["alert", "Đăng nhập không thành công"],
  "account.create": ["user-plus", "Tài khoản được tạo"],
  "account.password_change": ["lock", "Đổi mật khẩu"],
  "account.reset_password": ["key", "Được cấp mật khẩu tạm mới"],
  "account.sessions_revoked": ["logout", "Đăng xuất các thiết bị khác"],
  "account.session_revoked": ["logout", "Đăng xuất một phiên"],
  "account.disable": ["power", "Tài khoản bị tắt"],
  "account.enable": ["check", "Tài khoản được bật lại"],
  "account.unlock": ["unlock", "Được gỡ khoá đăng nhập"],
  "account.role_change": ["shield", "Đổi vai trò"],
  "account.google_link": ["plus", "Liên kết Google"],
  "account.google_unlink": ["x", "Gỡ liên kết Google"],
  "account.profile": ["sparkle", "Sửa hồ sơ"],
  "account.signup": ["user-plus", "Tự đăng ký tài khoản"],
  "account.google_signup": ["user-plus", "Đăng ký bằng Google"],
  // The recovery code (D065) is gone since D081; its past entries stay in the log.
  "account.recovery_code": ["key", "Tạo mã khôi phục mới"],
  "account.recover": ["unlock", "Đặt lại mật khẩu bằng mã khôi phục"],
  "account.contact": ["user", "Đổi họ tên hoặc email"],
  "account.google_adopt": ["key", "Nối đăng nhập Google theo email"],
  "auth.recover_failed": ["alert", "Thử mã khôi phục không thành công"],
};
const DETAIL: Record<string, string> = {
  "method=password": "bằng mật khẩu",
  "method=google": "bằng Google",
  wrong_password: "sai mật khẩu",
  wrong_code: "sai mã khôi phục", // entries from before D081
  locked: "tài khoản đang tạm khoá",
};

function ActivityItem({ a }: { a: MyActivity }) {
  const [iconName, text] = ACTIVITY[a.action] ?? ["info", a.action];
  const detail = a.detail && DETAIL[a.detail] ? ` ${DETAIL[a.detail]}` : "";
  const failed = a.action === "auth.login_failed";
  // A failed attempt carries the account it was made against, not who made it:
  // calling it "you" would hide exactly the attempt worth noticing.
  const who = failed ? "Không rõ ai thử" : a.by_self ? "Bạn" : "Quản trị viên";
  return (
    <li className={`activity${failed ? " warn" : ""}`}>
      <span className="activity-icon" aria-hidden="true">
        <Icon name={iconName} />
      </span>
      <span className="activity-main">
        <b>
          {text}
          {detail}
        </b>
        <span className="cell-sub">
          {who} · {localTime(a.created_at)}
        </span>
      </span>
    </li>
  );
}

function ActivityCard({ open }: { open: boolean }) {
  const q = useActivity(open);
  return (
    <div className="rs-card" aria-labelledby="activity-h">
      <CardTitle icon="clock" text="Hoạt động gần đây" id="activity-h" />
      <ol className="activity-list ac-activity" id="activity-list" aria-busy={q.isPending || undefined}>
        {q.data && !q.data.length && <li className="muted">Chưa có hoạt động nào được ghi.</li>}
        {q.data?.map((a, i) => (
          <ActivityItem key={`${a.created_at}-${i}`} a={a} />
        ))}
      </ol>
    </div>
  );
}

export function SecurityPanel({ props, me, hidden }: { props: AccountProps; me: MyAccount | undefined; hidden: boolean }) {
  const first = props.firstTime;
  return (
    <section id="panel-security" role="tabpanel" aria-labelledby={first ? undefined : "tab-security"} tabIndex={0} hidden={hidden}>
      <div className={`ac-grid${first ? " ac-single" : ""}`}>
        <div className="ac-col">
          <PasswordCard props={props} me={me} />
        </div>
        {!first && (
          <div className="ac-col">
            <GoogleCard props={props} me={me} />
            <SessionsCard open={!hidden} />
          </div>
        )}
      </div>
      {!first && <ActivityCard open={!hidden} />}
    </section>
  );
}
