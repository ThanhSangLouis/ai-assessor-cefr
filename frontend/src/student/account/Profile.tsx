// The profile tab: name and email (D071), email verification and the reminder
// (D079), this device's notifications (D088), the avatar, the display preferences
// of this browser (D029) and the sign-in facts.
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useState, type FormEvent } from "react";
import { localTime } from "../../lib/format";
import { notify } from "../../lib/shell";
import { Icon } from "../../ui/Icon";
import { prefs, push } from "../legacy";
import { CardTitle, messageOf } from "../stage";
import type { MyAccount } from "../types";
import type { AccountProps } from "./props";
import { keys, useMyEmail, useSaveAvatar, useSaveContact, useSendCode, useSetReminders, useVerifyEmail } from "./queries";

const ICON_NAMES: Record<string, string> = {
  user: "người", star: "ngôi sao", leaf: "chiếc lá", heart: "trái tim", flame: "ngọn lửa", sparkle: "tia sáng",
  trophy: "cúp", target: "hồng tâm", cap: "mũ tốt nghiệp", plane: "máy bay", briefcase: "cặp tài liệu",
  bowl: "bát", chip: "vi mạch", house: "ngôi nhà", news: "tờ báo",
};
const COLOR_NAMES: Record<string, string> = {
  daily: "xanh ngọc", education: "xanh mực", travel: "xanh trời", career: "tím", food: "cam", health: "hồng đỏ",
  technology: "chàm", environment: "xanh lá", people: "nâu đất", society: "xám xanh",
};

// ---------------------------------------------------------------- contact (D071)
// Changing an email the account already signs in with asks for the password;
// adding a first one does not.
function Contact({ me, loading = false }: { me: MyAccount; loading?: boolean }) {
  const save = useSaveContact();
  const [name, setName] = useState(me.full_name || "");
  const [email, setEmail] = useState(me.email || "");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const moving = !!me.email && email.trim().toLowerCase() !== me.email;

  async function handleSave(e: FormEvent) {
    e.preventDefault();
    setError("");
    const body: { full_name: string; email: string; current_password?: string } = { full_name: name.trim(), email: email.trim() };
    if (moving) body.current_password = password;
    try {
      const d = await save.mutateAsync(body);
      // The form stays where it is (focus kept); it shows what the server kept.
      setName(d.full_name ?? body.full_name);
      setEmail(d.email ?? body.email);
      setPassword("");
      notify("Đã lưu họ tên và email.", "ok");
      // The shell's "add an email" banner (base.html) goes once there is one.
      if (d.email ?? body.email) {
        const banner = document.getElementById("contact-missing");
        if (banner) banner.hidden = true;
      }
    } catch (err) {
      setError(messageOf(err, "Chưa lưu được."));
    }
  }

  const state = loading
    ? ""
    : !me.email
    ? "Tài khoản chưa có email. Thêm email để đăng nhập bằng email hoặc Google."
    : me.email_verified
      ? "Google đã xác minh email này."
      : "Email chưa được Google xác minh. Đăng nhập bằng Google với email này để xác minh.";
  return (
    <div className="rs-card" id="contact" aria-labelledby="contact-h">
      <CardTitle icon="user" text="Họ tên và email" id="contact-h" />
      <form id="contact-form" className="ac-form" noValidate onSubmit={handleSave}>
        <label htmlFor="contact-name">Họ và tên</label>
        <input id="contact-name" disabled={loading} autoComplete="name" maxLength={80} required value={name} onChange={(e) => setName(e.target.value)} />
        <label htmlFor="contact-email">Email đăng nhập</label>
        <input
          id="contact-email"
          disabled={loading}
          type="email"
          autoComplete="email"
          maxLength={254}
          required
          autoCapitalize="none"
          spellCheck={false}
          aria-describedby="contact-email-state"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
        />
        <p className="ac-hint" id="contact-email-state">
          {state}
        </p>
        <div id="contact-password-row" hidden={!moving}>
          <label htmlFor="contact-password">Mật khẩu hiện tại (để đổi email)</label>
          <input id="contact-password" type="password" autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} />
        </div>
        <button type="submit" className="rs-primary ac-wide" id="contact-save" disabled={loading || save.isPending}>
          Lưu
        </button>
        <div id="contact-message" className="ac-message" aria-live="polite">
          {error && <p className="error">{error}</p>}
        </div>
      </form>
    </div>
  );
}

// ---------------------------------------------------------------- email (D079)
// Verify the address with a code; a verified one may get the daily reminder.
function EmailCard({ enabled }: { enabled: boolean }) {
  const { data: d } = useMyEmail(enabled);
  const send = useSendCode();
  const verify = useVerifyEmail();
  const reminders = useSetReminders();
  const [code, setCode] = useState("");
  const [message, setMessage] = useState("");
  if (!d?.email) return null;

  const fail = (err: unknown) => notify(messageOf(err, "Thao tác không thành công."), "error", true);

  async function handleSend() {
    try {
      const r = await send.mutateAsync();
      setMessage(r.status === "wait" ? "Mã vừa được gửi; chờ một phút rồi gửi lại." : "Đã gửi mã tới email. Mã dùng được 10 phút.");
    } catch (err) {
      fail(err);
    }
  }
  async function handleVerify(e: FormEvent) {
    e.preventDefault();
    try {
      await verify.mutateAsync(code.trim());
      setMessage("");
      notify("Đã xác minh email.", "ok");
    } catch (err) {
      fail(err);
    }
  }
  async function handleReminders(on: boolean) {
    try {
      const r = await reminders.mutateAsync(on);
      notify(r.reminders ? "Đã bật nhắc học qua email." : "Đã tắt nhắc học qua email.", "ok");
    } catch (err) {
      fail(err);
    }
  }

  return (
    <div className="rs-card" id="email-card" aria-labelledby="email-card-h">
      <CardTitle icon="message" text="Email và nhắc học" id="email-card-h" />
      <p id="email-state" className="ac-state">
        <b>{d.email}</b>
        {d.verified ? " đã xác minh." : ` chưa xác minh.${d.sending ? " Bấm Gửi mã rồi nhập mã trong email." : " Hệ thống chưa bật gửi email."}`}
      </p>
      <form id="verify-form" className="ac-form ac-verify" noValidate hidden={d.verified || !d.sending} onSubmit={handleVerify}>
        <label htmlFor="verify-code">Mã 6 số trong email</label>
        <div className="ac-row">
          <input id="verify-code" inputMode="numeric" autoComplete="one-time-code" maxLength={6} value={code} onChange={(e) => setCode(e.target.value)} />
          <button type="submit" className="rs-primary">
            Xác minh
          </button>
          <button type="button" className="rs-ghost" id="verify-send" onClick={handleSend}>
            Gửi mã
          </button>
        </div>
      </form>
      <label className="ac-check" id="reminder-row" hidden={!(d.verified && d.sending)}>
        <input type="checkbox" id="reminders" checked={!!d.reminders} onChange={(e) => handleReminders(e.target.checked)} /> Nhắc tôi qua email
        lúc tối nếu hôm đó chưa luyện
      </label>
      <div id="email-message" className="ac-message" aria-live="polite">
        {message && <p className="muted">{message}</p>}
      </div>
    </div>
  );
}

// ---------------------------------------------------------------- notifications (D088)
// What the browser allows decides what the card says; the work is window.ui.push.
const PUSH_SAYS: Record<string, [string, string | null]> = {
  on: ["Đang bật trên thiết bị này.", "Tắt thông báo"],
  off: ["Đang tắt trên thiết bị này.", "Bật thông báo"],
  denied: [
    "Trình duyệt đang chặn thông báo của SpeakUp. Mở cài đặt trang (biểu tượng cạnh địa chỉ) để cho phép, rồi tải lại trang này.",
    null,
  ],
  unsupported: [
    /iPhone|iPad/.test(navigator.userAgent)
      ? "Trên iPhone và iPad: bấm Chia sẻ, chọn Thêm vào Màn hình chính, rồi mở SpeakUp từ đó để bật thông báo."
      : "Trình duyệt này không hỗ trợ thông báo đẩy.",
    null,
  ],
};

function PushCard() {
  const qc = useQueryClient();
  const { data: current } = useQuery({ queryKey: keys.push, queryFn: async () => (await push()?.state()) ?? "unavailable" });
  const [busy, setBusy] = useState(false);
  // Hidden until known, and when the server has no keys: nothing to offer.
  const hidden = !current || current === "unavailable";
  const [says, action] = PUSH_SAYS[current ?? "off"] ?? PUSH_SAYS.off!;

  async function handleToggle() {
    const p = push();
    if (!p) return;
    setBusy(true);
    try {
      if (current === "on") {
        await p.disable();
        notify("Đã tắt thông báo trên thiết bị này.", "ok");
      } else if (await p.enable()) {
        notify("Đã bật thông báo. SpeakUp sẽ báo khi bài nói chấm xong.", "ok");
      } else if (Notification.permission !== "denied") {
        notify("Chưa bật được thông báo. Thử lại sau.", "warn");
      }
    } catch {
      notify("Chưa bật được thông báo trên trình duyệt này.", "error");
    } finally {
      setBusy(false);
      void qc.invalidateQueries({ queryKey: keys.push });
    }
  }

  return (
    <div className="rs-card" id="push-card" aria-labelledby="push-h" hidden={hidden}>
      <CardTitle icon="bell" text="Thông báo trên thiết bị này" id="push-h" />
      <p id="push-state" className="ac-state" aria-live="polite">
        {hidden ? "" : says}
      </p>
      <button type="button" className="rs-primary" id="push-toggle" hidden={hidden || !action} disabled={busy} onClick={handleToggle}>
        {action}
      </button>
      <p className="ac-note">
        <Icon name="info" />
        <span>Báo khi bài nói chấm xong hoặc được giảng viên duyệt. Không kèm điểm. Đăng xuất là tắt trên thiết bị này.</span>
      </p>
    </div>
  );
}

// ---------------------------------------------------------------- avatar
function AvatarCard({ props, icon, color, onIcon, onColor }: { props: AccountProps; icon: string; color: string | null; onIcon: (v: string) => void; onColor: (v: string) => void }) {
  const save = useSaveAvatar();

  async function handleSave() {
    const body: { avatar_icon: string; avatar_color?: string } = { avatar_icon: icon || "user" };
    if (color) body.avatar_color = color;
    try {
      const d = await save.mutateAsync(body);
      // The sidebar's own avatar (base.html, outside React) changes at once.
      const small = document.querySelector(".account-button .avatar");
      if (small) {
        small.className = `avatar avatar-${d.avatar_color || "none"}`;
        const use = small.querySelector("use");
        if (use) use.setAttribute("href", (use.getAttribute("href") ?? "").replace(/#i-.*$/, `#i-${d.avatar_icon || "user"}`));
      }
      notify("Đã lưu ảnh đại diện.", "ok");
    } catch (err) {
      notify(messageOf(err, "Không lưu được."), "error");
    }
  }

  return (
    <div className="rs-card" aria-labelledby="avatar-h">
      <CardTitle icon="sparkle" text="Ảnh đại diện" id="avatar-h" />
      <p className="rs-muted ac-lede">Một biểu tượng và một màu, không dùng ảnh chụp.</p>
      <fieldset className="ac-picker">
        <legend>Chọn biểu tượng</legend>
        <div className="icon-picker" id="icon-picker">
          {props.avatarIcons.map((name) => (
            <label key={name} className="pick" title={ICON_NAMES[name] ?? name}>
              <input type="radio" name="avatar-icon" value={name} checked={icon === name} onChange={() => onIcon(name)} />
              <span className="pick-face">
                <Icon name={name} />
              </span>
              <span className="visually-hidden">Biểu tượng {ICON_NAMES[name] ?? name}</span>
            </label>
          ))}
        </div>
      </fieldset>
      <fieldset className="ac-picker">
        <legend>Chọn màu</legend>
        <div className="color-picker" id="color-picker">
          {props.avatarColors.map((name) => (
            <label key={name} className={`pick swatch avatar-${name}`} title={COLOR_NAMES[name] ?? name}>
              <input type="radio" name="avatar-color" value={name} checked={color === name} onChange={() => onColor(name)} />
              <span className="pick-face" aria-hidden="true" />
              <span className="visually-hidden">Màu {COLOR_NAMES[name] ?? name}</span>
            </label>
          ))}
        </div>
      </fieldset>
      <button type="button" className="rs-primary ac-wide" id="avatar-save" disabled={save.isPending} onClick={handleSave}>
        Lưu ảnh đại diện
      </button>
    </div>
  );
}

// ---------------------------------------------------------------- display (this browser only)
function DisplayCard() {
  const p = prefs();
  const [theme, setTheme] = useState(() => p?.theme() ?? "system");
  const [font, setFont] = useState(() => p?.font() ?? "normal");
  return (
    <div className="rs-card" aria-labelledby="display-h">
      <CardTitle icon="eye" text="Hiển thị trên máy này" id="display-h" />
      <div className="ac-two">
        <div className="ac-form">
          <label htmlFor="pref-theme">Giao diện</label>
          <select
            id="pref-theme"
            value={theme}
            onChange={(e) => {
              setTheme(e.target.value);
              p?.setTheme(e.target.value);
            }}
          >
            <option value="system">Theo hệ thống</option>
            <option value="light">Sáng</option>
            <option value="dark">Tối</option>
          </select>
        </div>
        <div className="ac-form">
          <label htmlFor="pref-font">Cỡ chữ</label>
          <select
            id="pref-font"
            value={font}
            onChange={(e) => {
              setFont(e.target.value);
              p?.setFont(e.target.value);
            }}
          >
            <option value="normal">Vừa</option>
            <option value="large">Lớn</option>
          </select>
        </div>
      </div>
      <p className="ac-note">
        <Icon name="info" />
        <span>Chỉ lưu trên trình duyệt này.</span>
      </p>
    </div>
  );
}

function Facts({ props, me }: { props: AccountProps; me: MyAccount | undefined }) {
  const when = (iso?: string | null) => (me ? (iso ? localTime(iso) : "Chưa có") : "—");
  return (
    <div className="rs-card" aria-labelledby="me-h">
      <CardTitle icon="key" text="Thông tin đăng nhập" id="me-h" />
      <dl className="ac-facts" id="me-facts" aria-busy={!me || undefined}>
        <div>
          <dt>Vai trò</dt>
          <dd>{props.roleName}</dd>
        </div>
        <div>
          <dt>Tạo lúc</dt>
          <dd data-fact="created_at">{when(me?.created_at)}</dd>
        </div>
        <div>
          <dt>Đăng nhập gần nhất</dt>
          <dd data-fact="last_login_at">{when(me?.last_login_at)}</dd>
        </div>
        <div>
          <dt>Đổi mật khẩu gần nhất</dt>
          <dd data-fact="password_changed_at">{when(me?.password_changed_at)}</dd>
        </div>
      </dl>
    </div>
  );
}

export function ProfilePanel({
  props,
  me,
  hidden,
  avatar,
}: {
  props: AccountProps;
  me: MyAccount | undefined;
  hidden: boolean;
  avatar: { icon: string; color: string | null; setIcon: (v: string) => void; setColor: (v: string) => void };
}) {
  return (
    <section id="panel-profile" role="tabpanel" aria-labelledby="tab-profile" tabIndex={0} hidden={hidden}>
      <div className="ac-grid">
        <div className="ac-col">
          {/* Disabled until the account has loaded, so nothing typed is overwritten
              by it; then drawn once and kept in step by its own save. */}
          {me ? <Contact key="ready" me={me} /> : <Contact key="loading" me={{}} loading />}
          <EmailCard enabled={!props.firstTime} />
          {props.role === "student" && <PushCard />}
        </div>
        <div className="ac-col">
          <AvatarCard props={props} icon={avatar.icon} color={avatar.color} onIcon={avatar.setIcon} onColor={avatar.setColor} />
          <DisplayCard />
          <Facts props={props} me={me} />
        </div>
      </div>
    </section>
  );
}
