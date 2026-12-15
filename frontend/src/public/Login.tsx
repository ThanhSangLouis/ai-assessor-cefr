// The login screen (SPEC_WEB M1, Figma Login 9). D091: no "remember me"; a session
// lasts at most 8 hours.
import { useState, type FormEvent } from "react";
import { sitePath } from "../shell/services";
import {
  AuthSplit,
  Field,
  FormAlert,
  GOOGLE_OFF,
  GoogleButton,
  LockIcon,
  MailIcon,
  MsgBox,
  nextParam,
  safeNext,
  validEmail,
  type AuthProps,
  type Msg,
} from "./signin";

const validPassword = (v: string) => (v ? null : "Hãy nhập mật khẩu.");

/** The first message the page shows: a Google round trip's error, or an expired session. */
function firstMessage(props: AuthProps): Msg | null {
  const google = props.googleError;
  // A person who cancelled at Google sees no red error.
  if (google && !google.includes("huỷ") && !google.includes("cancel")) return { text: google, kind: "error" };
  if (new URLSearchParams(location.search).get("expired") === "1") {
    return { text: "Phiên đăng nhập đã hết hạn. Hãy đăng nhập lại.", kind: "warning" };
  }
  return null;
}

export function Login({ props }: { props: AuthProps }) {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [errors, setErrors] = useState<{ email: string | null; password: string | null }>({ email: null, password: null });
  const [alert, setAlert] = useState("");
  const [msg, setMsg] = useState<Msg | null>(() => firstMessage(props));
  const [busy, setBusy] = useState(false);
  const [caps, setCaps] = useState(false);

  const capsFrom = (e: React.KeyboardEvent) => e.getModifierState && setCaps(e.getModifierState("CapsLock"));

  const submit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setAlert("");
    const form = e.currentTarget;
    const found = { email: validEmail(email), password: validPassword(password) };
    setErrors(found);
    if (found.email || found.password) {
      form.querySelector<HTMLInputElement>(found.email ? "#email" : "#password")?.focus();
      return;
    }
    const pw = form.querySelector<HTMLInputElement>("#password");
    setBusy(true);
    try {
      const r = await fetch("/api/v1/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: email.trim(), password }),
      });
      const d = (await r.json().catch(() => ({}))) as { detail?: string; home?: string; must_change_password?: boolean };
      if (r.ok) {
        // Back to the page the person was heading for, else the start page of their
        // role; a temporary password goes to the account page whatever was asked (D028).
        const home = sitePath(safeNext(d.home));
        const next = nextParam();
        const path = d.must_change_password && home ? home : next || home || "/";
        location.assign(location.origin + path);
        return;
      }
      if (r.status === 401) {
        setAlert(d.detail || "Email hoặc mật khẩu không đúng.");
        pw?.select();
      } else if (r.status === 429) {
        // NFR-07: the account is locked for a while; the server says how long.
        setMsg({ text: d.detail || "Đăng nhập sai quá nhiều lần. Hãy thử lại sau.", kind: "warning" });
      } else {
        setMsg({ text: d.detail || "Đăng nhập không thành công. Hãy thử lại sau.", kind: "error" });
        pw?.select();
      }
    } catch {
      setMsg({ text: navigator.onLine ? "Không kết nối được máy chủ." : "Không có kết nối mạng. Hãy thử lại.", kind: "error" });
    } finally {
      setBusy(false);
    }
  };

  // A field is checked when left, and again as it is typed once it shows an error.
  const field = (name: "email" | "password", value: string, set: (v: string) => void, check: (v: string) => string | null) => ({
    value,
    onChange: (e: React.ChangeEvent<HTMLInputElement>) => {
      set(e.target.value);
      setAlert("");
      if (errors[name]) setErrors({ ...errors, [name]: check(e.target.value) });
    },
    onBlur: () => {
      const v = name === "email" ? value.trim() : value;
      if (v !== value) set(v);
      setErrors({ ...errors, [name]: check(v) });
    },
  });

  return (
    <AuthSplit>
      <section className="card auth-card figma-auth-card" aria-labelledby="login-h">
        <h1 id="login-h" className="figma-heading">
          Đăng nhập
        </h1>
        <p className="figma-subheading">
          {props.selfSignup ? (
            <>
              Chưa có tài khoản?{" "}
              <a href="/signup" id="signup-link" className="figma-coral-link">
                Đăng ký
              </a>
            </>
          ) : props.googleEnabled && props.googleSignup ? (
            "Chưa có tài khoản thì đăng ký bằng Google ở nút bên dưới."
          ) : (
            "Tài khoản giảng viên và quản trị viên do quản trị viên cấp."
          )}
        </p>
        <form id="f" autoComplete="off" noValidate onSubmit={(e) => void submit(e)}>
          <FormAlert message={alert} />
          <Field
            id="email"
            label="Email"
            icon={<MailIcon />}
            kind="is-email"
            error={errors.email}
            input={{
              name: "email",
              type: "email",
              inputMode: "email",
              autoComplete: "email",
              required: true,
              autoCapitalize: "none",
              spellCheck: false,
              placeholder: "Nhập email của bạn",
              ...field("email", email, setEmail, validEmail),
            }}
          />
          <Field
            id="password"
            label="Mật khẩu"
            icon={<LockIcon />}
            eye="mật khẩu"
            error={errors.password}
            hint={
              <p className="field-hint" id="caps-hint" hidden={!caps}>
                Phím Caps Lock đang bật.
              </p>
            }
            input={{
              name: "password",
              autoComplete: "current-password",
              required: true,
              placeholder: "Nhập mật khẩu",
              "aria-describedby": "caps-hint tb",
              onKeyDown: capsFrom,
              onKeyUp: capsFrom,
              ...field("password", password, setPassword, validPassword),
            }}
          />
          <div className="figma-row-options">
            {props.selfSignup ? (
              <p className="auth-help figma-forgot-help">
                <a href="/forgot-password" id="forgot-link">
                  Quên mật khẩu?
                </a>
              </p>
            ) : (
              <details className="auth-help figma-forgot-help">
                <summary>Quên mật khẩu?</summary>
                <p>
                  Hãy báo giảng viên hoặc quản trị viên của lớp để nhận mật khẩu tạm; lần đăng nhập tới bạn đặt mật khẩu
                  mới. Đã liên kết Google thì đăng nhập bằng Google.
                </p>
              </details>
            )}
          </div>
          <button id="b" type="submit" className="figma-login-btn" disabled={busy}>
            {busy ? "Đang đăng nhập…" : "Đăng nhập"}
          </button>
          <MsgBox msg={msg} onGone={() => setMsg(null)} />
        </form>
        <div className="figma-continue-divider">
          <span>hoặc</span>
        </div>
        <GoogleButton
          props={props}
          next={nextParam()}
          label={props.googleEnabled && props.googleSignup ? "Đăng nhập hoặc đăng ký bằng Google" : "Đăng nhập bằng Google"}
          onMissing={() => setMsg({ text: GOOGLE_OFF, kind: "info" })}
        />
      </section>
    </AuthSplit>
  );
}
