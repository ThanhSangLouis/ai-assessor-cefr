// Self sign-up (D065, D071, Figma Register 9): an email, a full name and a password in;
// signed in.
import { useState, type FormEvent } from "react";
import { Icon } from "../ui/Icon";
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
  UserIcon,
  validEmail,
  type AuthProps,
  type Msg,
} from "./signin";

type Name = "email" | "name" | "password" | "again";
type Values = Record<Name, string>;

function checks(min: number): Record<Name, (v: string, all: Values) => string | null> {
  return {
    email: validEmail,
    name: (v) => {
      const t = v.trim();
      if (!t) return "Hãy nhập họ và tên.";
      return t.length > 80 ? "Họ và tên tối đa 80 ký tự." : null;
    },
    password: (v) => (!v ? "Hãy nhập mật khẩu." : v.length < min ? `Mật khẩu cần ít nhất ${min} ký tự.` : null),
    again: (v, all) => (!v ? "Hãy nhập lại mật khẩu." : v !== all.password ? "Hai lần nhập mật khẩu chưa khớp nhau." : null),
  };
}

const IDS: Record<Name, string> = { email: "email", name: "full-name", password: "password", again: "again" };

export function Signup({ props }: { props: AuthProps }) {
  const check = checks(props.minLength ?? 8);
  const [values, setValues] = useState<Values>({ email: "", name: "", password: "", again: "" });
  const [errors, setErrors] = useState<Record<Name, string | null>>({ email: null, name: null, password: null, again: null });
  const [alert, setAlert] = useState("");
  const [msg, setMsg] = useState<Msg | null>(null);
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState<{ home: string; verify: boolean } | null>(null);

  const focus = (name: Name) => document.getElementById(IDS[name])?.focus();

  // A field is checked when left, and again as it is typed once it shows an error.
  const field = (name: Name) => ({
    value: values[name],
    onChange: (e: React.ChangeEvent<HTMLInputElement>) => {
      const next = { ...values, [name]: e.target.value };
      setValues(next);
      setAlert("");
      const found = { ...errors };
      if (errors[name]) found[name] = check[name](next[name], next);
      // A changed password checks again the repeat already typed.
      if (name === "password" && next.again) {
        const again = check.again(next.again, next);
        if (!again || errors.again) found.again = again;
      }
      setErrors(found);
    },
    onBlur: () => setErrors({ ...errors, [name]: check[name](values[name], values) }),
  });

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setAlert("");
    const found = {} as Record<Name, string | null>;
    for (const name of Object.keys(check) as Name[]) found[name] = check[name](values[name], values);
    setErrors(found);
    const first = (Object.keys(found) as Name[]).find((n) => found[n]);
    if (first) return focus(first);
    setBusy(true);
    try {
      const r = await fetch("/api/v1/auth/signup", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: values.email.trim(), full_name: values.name.trim(), password: values.password }),
      });
      const d = (await r.json().catch(() => ({}))) as { detail?: unknown; home?: string; email_verification?: string };
      if (r.ok) {
        // D079: a verification code went out with the account.
        setDone({ home: sitePath(d.home) ?? "/practice", verify: d.email_verification === "sent" });
        return;
      }
      if (r.status === 409) {
        setErrors({ ...found, email: "Email này đã có tài khoản. Hãy đăng nhập." });
        return focus("email");
      }
      if (r.status === 429) return setMsg({ text: "Thử quá nhiều lần. Hãy thử lại sau.", kind: "warning" });
      const detail = typeof d.detail === "string" ? d.detail : "Không tạo được tài khoản. Hãy kiểm tra lại thông tin.";
      if (r.status === 422 && (detail.includes("mật khẩu") || detail.includes("password"))) {
        setErrors({ ...found, password: detail });
        focus("password");
      } else {
        setAlert(detail);
      }
    } catch {
      setMsg({
        text: navigator.onLine ? "Không kết nối được máy chủ. Tài khoản chưa được tạo." : "Không có kết nối mạng. Hãy thử lại.",
        kind: "error",
      });
    } finally {
      setBusy(false);
    }
  };

  return (
    <AuthSplit>
      <section className="card auth-card figma-auth-card" aria-labelledby="signup-h">
        <a className="auth-back" href="/login">
          <Icon name="chevron-right" />
          <span>Quay lại đăng nhập</span>
        </a>
        <h1 id="signup-h" className="figma-heading">
          Đăng ký
        </h1>
        <p className="figma-subheading">
          Đã có tài khoản?{" "}
          <a href="/login" className="figma-coral-link">
            Đăng nhập
          </a>
        </p>
        <form id="f" autoComplete="off" noValidate hidden={done !== null} onSubmit={(e) => void submit(e)}>
          <FormAlert message={alert} />
          <Field
            id="email"
            label="Email"
            icon={<MailIcon />}
            kind="is-email"
            error={errors.email}
            input={{
              type: "email",
              autoComplete: "email",
              required: true,
              autoCapitalize: "none",
              spellCheck: false,
              maxLength: 254,
              placeholder: "Nhập email của bạn",
              ...field("email"),
            }}
          />
          <Field
            id="full-name"
            label="Họ và tên"
            icon={<UserIcon />}
            error={errors.name}
            input={{ type: "text", autoComplete: "name", required: true, maxLength: 80, placeholder: "Nhập họ và tên", ...field("name") }}
          />
          <Field
            id="password"
            label="Mật khẩu"
            icon={<LockIcon />}
            eye="mật khẩu"
            error={errors.password}
            input={{ autoComplete: "new-password", required: true, minLength: props.minLength, placeholder: "Nhập mật khẩu", ...field("password") }}
          />
          <Field
            id="again"
            label="Nhập lại mật khẩu"
            icon={<LockIcon />}
            eye="mật khẩu nhập lại"
            error={errors.again}
            input={{ autoComplete: "new-password", required: true, placeholder: "Nhập lại mật khẩu", ...field("again") }}
          />
          <button id="b" type="submit" className="figma-login-btn" disabled={busy}>
            {busy ? "Đang tạo…" : "Tạo tài khoản"}
          </button>
          <MsgBox msg={msg} onGone={() => setMsg(null)} />
        </form>
        {done === null && (
          <>
            <div className="figma-continue-divider">
              <span>hoặc</span>
            </div>
            <GoogleButton
              props={props}
              next={nextParam()}
              label={props.googleEnabled && !props.googleSignup ? "Đăng nhập bằng Google" : "Đăng ký bằng Google"}
              onMissing={() => setMsg({ text: GOOGLE_OFF, kind: "info" })}
            />
          </>
        )}
        {done && (
          <div id="done" className="figma-done-box">
            <p className="notice notice-ok" role="status">
              Đã tạo tài khoản và đăng nhập.
            </p>
            {done.verify && (
              <p className="notice" id="verify-note">
                Đã gửi mã xác minh tới email của bạn. Nhập mã ở trang Tài khoản để nhận nhắc học và đặt lại mật khẩu qua
                email.
              </p>
            )}
            <div className="button-row">
              <a className="button figma-coral-btn" id="go" href={done.home}>
                Bắt đầu luyện nói
              </a>
            </div>
          </div>
        )}
      </section>
    </AuthSplit>
  );
}
