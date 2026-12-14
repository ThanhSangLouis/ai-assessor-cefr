// A forgotten password: a code sent by email (D079). With email off the page only says
// whom to ask, and there is no form.
import { useState, type FormEvent } from "react";
import { Icon } from "../ui/Icon";
import { sitePath, toast } from "../shell/services";
import { TERRACES } from "./terraces";
import type { AuthProps } from "./signin";

const Error = ({ text }: { text: string }) => (text ? <p className="error">{text}</p> : null);

async function askForCode(email: string): Promise<{ message: string }> {
  const r = await fetch("/api/v1/auth/forgot/email", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ email: email.trim() }),
  });
  const d = (await r.json().catch(() => ({}))) as { detail?: unknown; message?: string };
  if (!r.ok) throw new globalThis.Error(typeof d.detail === "string" ? d.detail : "Chưa gửi được mã.");
  return { message: d.message ?? "" };
}

function Steps({ min }: { min: number }) {
  const [email, setEmail] = useState("");
  const [sent, setSent] = useState<string | null>(null);
  const [emailError, setEmailError] = useState("");
  const [codeError, setCodeError] = useState("");
  const [show, setShow] = useState(false);
  const [busy, setBusy] = useState(false);

  const send = async (e: FormEvent) => {
    e.preventDefault();
    setEmailError("");
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email.trim())) {
      setEmailError("Hãy nhập email của tài khoản.");
      document.getElementById("reset-email")?.focus();
      return;
    }
    setBusy(true);
    try {
      setSent((await askForCode(email)).message);
      window.setTimeout(() => document.getElementById("reset-code")?.focus());
    } catch (err) {
      setEmailError((err as Error).message);
    } finally {
      setBusy(false);
    }
  };

  const resend = async () => {
    setCodeError("");
    try {
      toast((await askForCode(email)).message, "ok");
    } catch (err) {
      setCodeError((err as Error).message);
    }
  };

  const reset = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setCodeError("");
    const f = e.currentTarget;
    const value = (id: string) => f.querySelector<HTMLInputElement>(`#${id}`)!.value;
    const code = value("reset-code").trim();
    const pw = value("reset-password");
    if (!/^\d{6}$/.test(code)) return setCodeError("Mã gồm 6 chữ số.");
    if (pw.length < min) return setCodeError(`Mật khẩu phải từ ${min} ký tự trở lên.`);
    if (pw !== value("reset-again")) return setCodeError("Hai lần nhập mật khẩu mới chưa khớp nhau.");
    setBusy(true);
    try {
      const r = await fetch("/api/v1/auth/forgot/email/reset", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: email.trim(), code, new_password: pw }),
      });
      const d = (await r.json().catch(() => ({}))) as { detail?: unknown; home?: string };
      if (!r.ok) return setCodeError(typeof d.detail === "string" ? d.detail : "Không đặt lại được mật khẩu.");
      location.href = sitePath(d.home) ?? "/";
    } catch {
      setCodeError("Không kết nối được máy chủ. Mật khẩu chưa được đổi.");
    } finally {
      setBusy(false);
    }
  };

  const type = show ? "text" : "password";
  return (
    <>
      {/* D079: step 1 asks for a code, step 2 sets the password with it. */}
      <form id="fe" noValidate hidden={sent !== null} onSubmit={(e) => void send(e)}>
        <label htmlFor="reset-email">Email</label>
        <input
          id="reset-email"
          type="email"
          inputMode="email"
          autoComplete="username"
          required
          autoCapitalize="none"
          spellCheck={false}
          value={email}
          onChange={(e) => setEmail(e.target.value)}
        />
        <div className="button-row">
          <button id="be" type="submit" disabled={busy}>
            Gửi mã qua email
          </button>
        </div>
        <div id="tbe" role="alert">
          <Error text={emailError} />
        </div>
      </form>
      <form id="fc" noValidate hidden={sent === null} onSubmit={(e) => void reset(e)}>
        <p className="notice notice-ok" id="sent-note" role="status">
          {sent}
        </p>
        <label htmlFor="reset-code">Mã 6 số trong email</label>
        <input id="reset-code" inputMode="numeric" autoComplete="one-time-code" required maxLength={6} pattern="[0-9]{6}" spellCheck={false} />
        <label htmlFor="reset-password">Mật khẩu mới</label>
        <input id="reset-password" type={type} autoComplete="new-password" required minLength={min} />
        <label htmlFor="reset-again">Nhập lại mật khẩu mới</label>
        <input id="reset-again" type={type} autoComplete="new-password" required />
        <label className="check-row">
          <input type="checkbox" id="show" checked={show} onChange={(e) => setShow(e.target.checked)} /> Hiện mật khẩu
          đang gõ
        </label>
        <div className="button-row">
          <button id="bc" type="submit" disabled={busy}>
            Đặt mật khẩu mới
          </button>
          <button id="resend" type="button" className="secondary" onClick={() => void resend()}>
            Gửi lại mã
          </button>
        </div>
        <div id="tbc" role="alert">
          <Error text={codeError} />
        </div>
      </form>
    </>
  );
}

export function Forgot({ props }: { props: AuthProps }) {
  return (
    <div className="auth-split">
      <div className="auth-terraces" aria-hidden="true" dangerouslySetInnerHTML={{ __html: TERRACES }} />
      <section className="auth-intro" aria-labelledby="auth-intro-h">
        <p className="eyebrow">SpeakUp</p>
        <h2 id="auth-intro-h">Đặt lại mật khẩu bằng mã gửi qua email</h2>
        <ul className="auth-points">
          <li>Nhập email của tài khoản, hệ thống gửi một mã 6 số, dùng được 10 phút.</li>
          <li>Đặt lại xong, mọi thiết bị khác bị đăng xuất.</li>
        </ul>
      </section>
      <section className="card auth-card" aria-labelledby="forgot-h">
        <a className="auth-back" href="/login">
          <Icon name="chevron-right" />
          <span>Quay lại đăng nhập</span>
        </a>
        <h1 id="forgot-h">Quên mật khẩu</h1>
        {props.emailOn ? (
          <Steps min={props.minLength ?? 8} />
        ) : (
          <p className="notice" role="status">
            Hệ thống chưa bật gửi email nên chưa gửi được mã. Báo giảng viên hoặc quản trị viên để nhận mật khẩu tạm.
          </p>
        )}
        <p className="muted auth-foot">
          Không nhận được mã? Xem cả mục Spam, hoặc báo giảng viên hoặc quản trị viên để nhận mật khẩu tạm. Tài khoản tạo
          bằng Google cũng đặt mật khẩu riêng ở đây, bằng chính email Google đó.
        </p>
      </section>
    </div>
  );
}
