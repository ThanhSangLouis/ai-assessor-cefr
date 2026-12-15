// The password (D028) and Google sign-in (D029). An account on a temporary
// password sees only the password form: every other call would be refused.
//
// The rules under the new password tick themselves as the person types, so a
// refusal from the server is the exception, not the way to learn the rules. The
// server checks them again; this is only the courtesy layer.
import { useRef, useState, type FormEvent } from "react";
import { localTime } from "../../lib/format";
import { notify } from "../../lib/shell";
import { Icon } from "../../ui/Icon";
import { messageOf } from "../stage";
import type { MyAccount } from "../types";
import type { AccountProps } from "./props";
import { useChangePassword, useUnlinkGoogle } from "./queries";
import { Section } from "./Section";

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
// One field for the new password and an eye to read it back, instead of typing
// it twice (SCRUM-172). "#security" is the address older pages and emails link to.
export function PasswordCard({ props, me }: { props: AccountProps; me: MyAccount | undefined }) {
  const change = useChangePassword();
  const [current, setCurrent] = useState("");
  const [next, setNext] = useState("");
  const [showCurrent, setShowCurrent] = useState(false);
  const [show, setShow] = useState(false);
  const [message, setMessage] = useState("");
  const currentEl = useRef<HTMLInputElement>(null);
  const nextEl = useRef<HTMLInputElement>(null);

  const min = me?.min_password_length || props.minLength || 8;
  const email = (me?.email || "").trim().toLowerCase();
  const typed = next.trim().toLowerCase();
  const rules = {
    length: next.length >= min,
    email: !!next && typed !== email && typed !== email.split("@")[0],
    different: !!next && next !== current,
  };
  const type = show ? "text" : "password";
  const eye = show ? "Ẩn mật khẩu đang gõ" : "Hiện mật khẩu đang gõ";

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
    try {
      const d = await change.mutateAsync({ current_password: current, new_password: next });
      setCurrent("");
      setNext("");
      setShow(false);
      setShowCurrent(false);
      const ended = Number(d.sessions_ended) || 0;
      notify(ended ? `Đã đổi mật khẩu và đăng xuất ${ended} thiết bị khác.` : "Đã đổi mật khẩu.", "ok");
      // The rest of the system opens now; go where this role starts its work.
      if (props.firstTime) window.location.assign(d.home || props.home);
    } catch (err) {
      setMessage(messageOf(err, "Không đổi được mật khẩu."));
    }
  }

  return (
    <Section id="security" titleId="pw-h" icon="lock" title="Đổi mật khẩu">
      <form id="pw-form" className="ac-form" noValidate onSubmit={handleSave}>
        <div className="ac-fields">
          <div className="ac-field">
            <label htmlFor="pw-current">Mật khẩu hiện tại{props.firstTime ? " (mật khẩu tạm trên phiếu)" : ""}</label>
            <div className="ac-pw">
              <input ref={currentEl} id="pw-current" type={showCurrent ? "text" : "password"} autoComplete="current-password" required value={current} onChange={(e) => setCurrent(e.target.value)} />
              <button type="button" className="ac-eye" aria-pressed={showCurrent}
                aria-label={showCurrent ? "Ẩn mật khẩu hiện tại" : "Hiện mật khẩu hiện tại"} onClick={() => setShowCurrent(!showCurrent)}>
                <Icon name={showCurrent ? "eye-off" : "eye"} />
              </button>
            </div>
          </div>
          <div className="ac-field">
            <label htmlFor="pw-new">Mật khẩu mới</label>
            <div className="ac-pw">
              <input
                ref={nextEl}
                id="pw-new"
                type={type}
                autoComplete="new-password"
                required
                minLength={min}
                aria-describedby="pw-rules"
                value={next}
                onChange={(e) => setNext(e.target.value)}
              />
              <button type="button" className="ac-eye" id="pw-show" aria-pressed={show} aria-label={eye} title={eye} onClick={() => setShow(!show)}>
                <Icon name={show ? "eye-off" : "eye"} />
              </button>
            </div>
          </div>
        </div>
        <ul className="pw-rules ac-rules" id="pw-rules" hidden={!next && !props.firstTime}>
          <li data-rule="length" className={rules.length ? "met" : undefined}>
            Từ {min} ký tự
          </li>
          <li data-rule="email" className={rules.email ? "met" : undefined}>
            Khác email
          </li>
          <li data-rule="different" className={rules.different ? "met" : undefined}>
            Khác mật khẩu hiện tại
          </li>
        </ul>
        <div className="ac-actions">
          <button type="submit" className="rs-primary" id="pw-save" disabled={change.isPending || !current || !Object.values(rules).every(Boolean)}>
            Đổi mật khẩu
          </button>
        </div>
        <div id="pw-message" className="ac-message" aria-live="polite">
          {message && <p className="error">{message}</p>}
        </div>
      </form>
    </Section>
  );
}

// ---------------------------------------------------------------- Google
// Drawn only when the deployment has Google sign-in (SCRUM-172): a card that says
// "not open" tells the person nothing they can act on.
export function GoogleCard({ me }: { me: MyAccount | undefined }) {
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
    <Section
      titleId="google-h"
      head={
        <h2 id="google-h" className="rs-title">
          <span className="ac-google" aria-hidden="true">
            <GoogleLogo />
          </span>
          <span>Đăng nhập bằng Google</span>
        </h2>
      }
    >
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
      <p className="ac-hint">Hệ thống chỉ giữ một mã băm của tài khoản Google, không lưu ảnh; Google không nhận bài nói hay kết quả của bạn.</p>
    </Section>
  );
}
