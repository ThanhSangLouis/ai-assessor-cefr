// The parts the sign-in and sign-up forms share (Figma Login 9 / Register 9): the two
// columns, a field with its icon and its own error, the password's eye, the message
// under the button and the Google button. The ids and classes are those of style.css
// and the E2E tests.
import { useEffect, useRef, useState, type InputHTMLAttributes, type ReactNode } from "react";
import { sitePath } from "../shell/services";
import { Brand } from "../ui/Logo";
import { TERRACES } from "./terraces";

/** What the server says about sign-in on this deployment (pages.py, `auth-props`). */
export interface AuthProps {
  googleEnabled: boolean;
  googleSignup: boolean;
  /** Outside production: say why the Google button is missing. */
  googleMissingHint: boolean;
  selfSignup?: boolean;
  googleError?: string | null;
  minLength?: number;
  emailOn?: boolean;
}

const svg = { viewBox: "0 0 24 24", width: 16, height: 16, fill: "none", stroke: "currentColor", strokeWidth: 2,
  strokeLinecap: "round", strokeLinejoin: "round", "aria-hidden": true } as const; // prettier-ignore

export const MailIcon = () => (
  <svg className="figma-input-icon" {...svg}>
    <rect width="20" height="16" x="2" y="4" rx="2" />
    <path d="m22 7-8.97 5.7a1.94 1.94 0 0 1-2.06 0L2 7" />
  </svg>
);
export const LockIcon = () => (
  <svg className="figma-input-icon" {...svg}>
    <rect width="18" height="11" x="3" y="11" rx="2" ry="2" />
    <path d="M7 11V7a5 5 0 0 1 10 0v4" />
  </svg>
);
export const UserIcon = () => (
  <svg className="figma-input-icon" {...svg}>
    <path d="M19 21v-2a4 4 0 0 0-4-4H9a4 4 0 0 0-4 4v2" />
    <circle cx="12" cy="7" r="4" />
  </svg>
);
const Eye = ({ open }: { open: boolean }) => (
  <svg {...svg}>
    <path d="M2 12s3-7 10-7 10 7 10 7-3 7-10 7-10-7-10-7Z" />
    <circle cx="12" cy="12" r="3" />
    {!open && <line x1="2" y1="2" x2="22" y2="22" />}
  </svg>
);
const AlertIcon = ({ className }: { className: string }) => (
  <svg className={className} {...svg}>
    <circle cx="12" cy="12" r="10" />
    <line x1="12" y1="8" x2="12" y2="12" />
    <line x1="12" y1="16" x2="12.01" y2="16" />
  </svg>
);

/** The page around a sign-in form: the scene behind, the art on the left, the card on the right. */
export function AuthSplit({ children }: { children: ReactNode }) {
  return (
    <div className="auth-split">
      {/* D037: the hills of spoken phrases behind the form. Generated markup, no data in it. */}
      <div className="auth-terraces" aria-hidden="true" dangerouslySetInnerHTML={{ __html: TERRACES }} />
      <div className="auth-figma-left">
        <Brand href="/" className="brand auth-figma-brand" />
        <div className="auth-figma-art" aria-hidden="true">
          <img src="/static/art/auth_illustration.png" alt="" className="auth-figma-illustration" />
        </div>
      </div>
      <div className="auth-figma-right">
        <div className="auth-figma-form-wrap">{children}</div>
      </div>
    </div>
  );
}

/** A field of the form: its label, its icon, the input, and its own error under it. */
export function Field(props: {
  id: string;
  label: string;
  icon: ReactNode;
  error: string | null;
  kind?: "is-email" | "is-password";
  eye?: string;
  hint?: ReactNode;
  input: InputHTMLAttributes<HTMLInputElement> & { ref?: React.Ref<HTMLInputElement> };
}) {
  const [shown, setShown] = useState(false);
  const { id, label, icon, error, kind = "is-password", eye, hint, input } = props;
  const type = eye ? (shown ? "text" : "password") : input.type;
  return (
    <div className={`figma-field${error ? " has-error" : ""}`}>
      <label htmlFor={id}>{label}</label>
      <div className={`figma-input-wrap${eye ? " figma-password-wrap" : ""} ${kind}`}>
        {icon}
        <input id={id} {...input} type={type} aria-invalid={error ? true : undefined} />
        {eye && (
          <button
            type="button"
            className="figma-show-pw"
            id={`show-${id}`}
            aria-pressed={shown}
            aria-controls={id}
            title={`${shown ? "Ẩn" : "Hiện"} ${eye}`}
            aria-label={`${shown ? "Ẩn" : "Hiện"} ${eye}`}
            onClick={() => setShown(!shown)}
          >
            <Eye open={shown} />
          </button>
        )}
      </div>
      <div className="auth-field-error" id={`${id}-error`} role="alert" aria-live="polite" style={{ display: error ? "flex" : "none" }}>
        {error && (
          <>
            <svg viewBox="0 0 16 16" width="12" height="12" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <circle cx="8" cy="8" r="7" />
              <line x1="8" y1="5" x2="8" y2="8" />
              <circle cx="8" cy="11" r="0.5" fill="currentColor" />
            </svg>
            <span>{error}</span>
          </>
        )}
      </div>
      {hint}
    </div>
  );
}

/** The form's own alert at its top (a wrong password). */
export function FormAlert({ message }: { message: string }) {
  return (
    <div className="auth-form-alert" id="auth-alert" role="alert" style={{ display: message ? "flex" : "none" }}>
      {message && (
        <>
          <AlertIcon className="alert-icon" />
          <span className="alert-text">{message}</span>
        </>
      )}
    </div>
  );
}

export type MsgKind = "error" | "success" | "warning" | "info";
export interface Msg {
  text: string;
  kind: MsgKind;
}

function ToastIcon({ kind }: { kind: MsgKind }) {
  if (kind === "success") {
    return (
      <svg className="toast-icon" {...svg}>
        <path d="M22 11.08V12a10 10 0 1 1-5.93-9.14" />
        <polyline points="22 4 12 14.01 9 11.01" />
      </svg>
    );
  }
  if (kind === "warning") {
    return (
      <svg className="toast-icon" {...svg}>
        <path d="m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3Z" />
        <line x1="12" y1="9" x2="12" y2="13" />
        <line x1="12" y1="17" x2="12.01" y2="17" />
      </svg>
    );
  }
  if (kind === "info") {
    return (
      <svg className="toast-icon" {...svg}>
        <circle cx="12" cy="12" r="10" />
        <line x1="12" y1="16" x2="12" y2="12" />
        <line x1="12" y1="8" x2="12.01" y2="8" />
      </svg>
    );
  }
  return <AlertIcon className="toast-icon" />;
}

/** A short message under the button, gone after 4.5 s or on its close button. */
export function MsgBox({ msg, onGone }: { msg: Msg | null; onGone: () => void }) {
  const [leaving, setLeaving] = useState(false);
  // A new message starts fresh, not half gone.
  const [shown, setShown] = useState(msg);
  if (shown !== msg) {
    setShown(msg);
    setLeaving(false);
  }
  const gone = useRef(onGone);
  useEffect(() => {
    gone.current = onGone;
  });
  useEffect(() => {
    if (!msg) return;
    const t = window.setTimeout(() => setLeaving(true), 4500);
    return () => window.clearTimeout(t);
  }, [msg]);
  useEffect(() => {
    if (!leaving) return;
    const t = window.setTimeout(() => gone.current(), 200);
    return () => window.clearTimeout(t);
  }, [leaving]);
  return (
    <div id="tb" role="alert" className="figma-msg-box">
      {msg && (
        <div className={`toast-item is-${msg.kind} error${leaving ? " toast-out" : ""}`} role="alert">
          <ToastIcon kind={msg.kind} />
          <span className="toast-text">{msg.text}</span>
          <button type="button" className="toast-close" aria-label="Đóng thông báo" onClick={() => setLeaving(true)}>
            <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <line x1="18" y1="6" x2="6" y2="18" />
              <line x1="6" y1="6" x2="18" y2="18" />
            </svg>
          </button>
        </div>
      )}
    </div>
  );
}

const GoogleG = () => (
  <svg style={{ width: 20, height: 20, flex: "none" }} viewBox="0 0 24 24" aria-hidden="true">
    <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" />
    <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" />
    <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l2.85-2.22.81-.63z" />
    <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.52 6.16-4.52z" />
  </svg>
);

/**
 * Sign in with Google (D029), back to the page the person was heading for; without the
 * keys outside production, a button that says why.
 */
export function GoogleButton({ props, label, next, onMissing }: {
  props: AuthProps; label: string; next: string | null; onMissing: () => void;
}) { // prettier-ignore
  if (props.googleEnabled) {
    const href = "/auth/google/start?mode=login" + (next ? `&next=${encodeURIComponent(next)}` : "");
    return (
      <a className="figma-google-btn" id="google-login" href={href}>
        <GoogleG />
        <span>{label}</span>
      </a>
    );
  }
  if (!props.googleMissingHint) return null;
  return (
    <button type="button" className="figma-google-btn" id="google-disabled-btn" onClick={onMissing}>
      <GoogleG />
      <span>{label}</span>
    </button>
  );
}

export const GOOGLE_OFF =
  "Đăng nhập bằng Google chưa bật trên máy này: thiếu AICEFR_GOOGLE_CLIENT_ID và AICEFR_GOOGLE_CLIENT_SECRET trong .env.";

export const validEmail = (v: string): string | null => {
  const t = v.trim();
  if (!t) return "Hãy nhập email.";
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(t) ? null : "Hãy nhập một email hợp lệ.";
};

/**
 * Where to go after signing in: a path of this site, or null. SEC-04: "/\evil.example"
 * and "/<tab>/evil.example" leave the site (a backslash reads as "/", tab and newline are
 * dropped), so such characters are refused, plainly or percent-encoded, and what is left
 * must resolve to this origin. The same rule is safe_next in aicefr/auth/google.py.
 */
export function safeNext(value: unknown, origin: string = location.origin): string | null {
  if (typeof value !== "string" || !value.startsWith("/") || value.startsWith("//")) return null;
  // Control characters are what the check rejects (redirect target hardening).
  // eslint-disable-next-line no-control-regex
  if (/[\\\s\u0000-\u001f\u007f-\u009f]/.test(value)) return null;
  let decoded: string;
  try {
    decoded = decodeURIComponent(value);
  } catch {
    return null;
  }
  // eslint-disable-next-line no-control-regex
  if (decoded.startsWith("//") || /[\\\u0000-\u001f\u007f-\u009f]/.test(decoded)) return null;
  let url: URL;
  try {
    url = new URL(value, origin);
  } catch {
    return null;
  }
  if (url.origin !== origin || (url.protocol !== "http:" && url.protocol !== "https:")) return null;
  return url.pathname + url.search + url.hash;
}

/** The `?next=` of this address, when it is a page of this site. */
export const nextParam = (): string | null => sitePath(safeNext(new URLSearchParams(location.search).get("next")));
