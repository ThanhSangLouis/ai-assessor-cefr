// Who the person is and what SpeakUp may send them (SCRUM-172, one page): the
// avatar (a photo from their machine, or an icon on a colour, D029), the full name
// and the sign-in email with its verification (D071, D079), the study reminder and
// this device's notifications (D079, D088), and the display of this browser.
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useRef, useState, type ChangeEvent, type FormEvent } from "react";
import { notify } from "../../lib/shell";
import { Icon } from "../../ui/Icon";
import { push } from "../legacy";
import { messageOf } from "../stage";
import type { MyAccount, MyEmail } from "../types";
import { AppSelect } from "./AppSelect";
import { AVATAR_SOURCE_LIMIT, avatarUrl, paintShellAvatar, paintShellName, squareJpeg } from "./avatar";
import type { AccountProps } from "./props";
import { Section } from "./Section";
import {
  keys,
  useMyEmail,
  useRemoveAvatar,
  useSaveAvatar,
  useSaveContact,
  useSendCode,
  useSetReminders,
  useUploadAvatar,
  useVerifyEmail,
} from "./queries";

const ICON_NAMES: Record<string, string> = {
  user: "người", star: "ngôi sao", leaf: "chiếc lá", heart: "trái tim", flame: "ngọn lửa", sparkle: "tia sáng",
  trophy: "cúp", target: "hồng tâm", cap: "mũ tốt nghiệp", plane: "máy bay", briefcase: "cặp tài liệu",
  bowl: "bát", chip: "vi mạch", house: "ngôi nhà", news: "tờ báo",
};
const COLOR_NAMES: Record<string, string> = {
  daily: "xanh ngọc", education: "xanh mực", travel: "xanh trời", career: "tím", food: "cam", health: "hồng đỏ",
  technology: "chàm", environment: "xanh lá", people: "nâu đất", society: "xám xanh",
};

function AvatarChoices({ props, icon, color, handlePick }: {
  props: AccountProps;
  icon: string;
  color: string | null;
  handlePick: (icon: string, color: string | null) => void;
}) {
  return (
    <>
        <fieldset className="ac-picker">
          <legend className="visually-hidden">Chọn biểu tượng</legend>
          <div className="icon-picker" id="icon-picker">
            {props.avatarIcons.map((name) => (
              <label key={name} className="pick" title={ICON_NAMES[name] ?? name}>
                <input type="radio" name="avatar-icon" value={name} checked={icon === name} onChange={() => handlePick(name, color)} />
                <span className="pick-face">
                  <Icon name={name} />
                </span>
                <span className="visually-hidden">Biểu tượng {ICON_NAMES[name] ?? name}</span>
              </label>
            ))}
          </div>
        </fieldset>
        <fieldset className="ac-picker">
          <legend className="visually-hidden">Chọn màu</legend>
          <div className="color-picker" id="color-picker">
            {props.avatarColors.map((name) => (
              <label key={name} className={`pick swatch avatar-${name}`} title={COLOR_NAMES[name] ?? name}>
                <input type="radio" name="avatar-color" value={name} checked={color === name} onChange={() => handlePick(icon, name)} />
                <span className="pick-face" aria-hidden="true" />
                <span className="visually-hidden">Màu {COLOR_NAMES[name] ?? name}</span>
              </label>
            ))}
          </div>
        </fieldset>
    </>
  );
}

// ---------------------------------------------------------------- avatar
// A photo saves when it is picked, an icon or a colour when it is chosen: there is
// nothing to confirm. With a photo there is nothing to pick among the icons.
function Avatar({ props, me }: { props: AccountProps; me: MyAccount | undefined }) {
  const save = useSaveAvatar();
  const upload = useUploadAvatar();
  const remove = useRemoveAvatar();
  const [icon, setIcon] = useState(props.avatarIcon || "user");
  const [color, setColor] = useState<string | null>(props.avatarColor);
  const [image, setImage] = useState<string | null>(props.avatarImage);
  const file = useRef<HTMLInputElement>(null);
  const fullName = me ? me.full_name : props.fullName;

  async function handlePick(nextIcon: string, nextColor: string | null) {
    setIcon(nextIcon);
    setColor(nextColor);
    const body: { avatar_icon: string; avatar_color?: string } = { avatar_icon: nextIcon };
    if (nextColor) body.avatar_color = nextColor;
    try {
      const d = await save.mutateAsync(body);
      paintShellAvatar(d.avatar_icon || nextIcon, d.avatar_color ?? nextColor, null);
      notify("Đã lưu ảnh đại diện.", "ok");
    } catch (err) {
      notify(messageOf(err, "Không lưu được."), "error");
    }
  }

  async function handleFile(e: ChangeEvent<HTMLInputElement>) {
    const picked = e.target.files?.[0];
    e.target.value = ""; // the same file may be picked again
    if (!picked) return;
    if (picked.size > AVATAR_SOURCE_LIMIT) {
      notify("Ảnh quá lớn. Hãy chọn ảnh dưới 15 MB.", "error");
      return;
    }
    const photo = await squareJpeg(picked);
    if (!photo) {
      notify("Không đọc được ảnh này. Hãy chọn ảnh png, jpg hoặc webp.", "error");
      return;
    }
    try {
      const d = await upload.mutateAsync(photo);
      setImage(d.avatar_image);
      paintShellAvatar(icon, color, d.avatar_image);
      notify("Đã đổi ảnh đại diện.", "ok");
    } catch (err) {
      notify(messageOf(err, "Không tải được ảnh lên."), "error");
    }
  }

  async function handleRemove() {
    try {
      await remove.mutateAsync();
      setImage(null);
      paintShellAvatar(icon, color, null);
      notify("Đã xoá ảnh, dùng lại biểu tượng.", "ok");
    } catch (err) {
      notify(messageOf(err, "Không xoá được ảnh."), "error");
    }
  }

  return (
    <>
      <div className="ac-avatar">
        <span className={`avatar-lg avatar-${color || "none"}`} id="avatar-preview" aria-hidden="true">
          {image ? <img src={avatarUrl(image)} alt="" /> : <Icon name={icon} />}
        </span>
        {/* The name once it is given; the email is in its own field below and is
            not said twice. */}
        <div className="ac-avatar-side">
          <p className="ac-name" id="ac-name" hidden={!fullName}>
            {fullName}
          </p>
          <p className={fullName ? "rs-muted" : "ac-name"} id="ac-role">
            {props.roleName}
          </p>
          <div className="ac-avatar-actions">
            <button type="button" className="rs-ghost" id="avatar-upload" disabled={upload.isPending} onClick={() => file.current?.click()}>
              <Icon name="upload" />
              <span>Tải ảnh lên</span>
            </button>
            <button type="button" className="rs-ghost" id="avatar-remove" hidden={!image} disabled={remove.isPending} onClick={handleRemove}>
              <Icon name="trash" />
              <span>Xoá ảnh</span>
            </button>
            <input ref={file} type="file" id="avatar-file" accept="image/png,image/jpeg,image/webp" hidden onChange={handleFile} />
          </div>
        </div>
      </div>
      <details className="ac-more" id="avatar-icons" hidden={!!image}>
        <summary>
          <Icon name="chevron-right" />
          <span>Dùng biểu tượng và màu</span>
        </summary>
        <AvatarChoices props={props} icon={icon} color={color} handlePick={handlePick} />
      </details>
    </>
  );
}

// ---------------------------------------------------------------- contact (D071)
// Changing an email the account already signs in with asks for the password;
// adding a first one does not.
function Contact({ me, loading = false }: { me: MyAccount; loading?: boolean }) {
  const save = useSaveContact();
  const [name, setName] = useState(me.full_name || "");
  const [email, setEmail] = useState(me.email || "");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const moving = !!me.email && email.trim().toLowerCase() !== me.email.toLowerCase();

  const changed = name.trim() !== (me.full_name ?? "") || email.trim().toLowerCase() !== (me.email ?? "").toLowerCase();
  const valid = !!name.trim() && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim()) && (!moving || !!password);

  async function handleSave(e: FormEvent) {
    e.preventDefault();
    setError("");
    if (!valid || !changed || save.isPending) return;
    const body: { full_name: string; email: string; current_password?: string } = { full_name: name.trim(), email: email.trim() };
    if (moving) body.current_password = password;
    try {
      const d = await save.mutateAsync(body);
      // The form stays where it is (focus kept); it shows what the server kept.
      setName(d.full_name ?? body.full_name);
      setEmail(d.email ?? body.email);
      setPassword("");
      paintShellName(d.full_name ?? body.full_name);
      notify("Đã lưu họ tên và email.", "ok");
      // The shell's "add an email" banner (shell/Shell.tsx) goes once there is one.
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
        ? "Email đã xác minh."
        : "Email chưa xác minh.";
  return (
    <form id="contact-form" className="ac-form" noValidate onSubmit={handleSave}>
      <div className="ac-fields">
        <div className="ac-field">
          <label htmlFor="contact-name">Họ và tên</label>
          <input id="contact-name" disabled={loading} autoComplete="name" maxLength={80} required value={name} onChange={(e) => setName(e.target.value)} />
        </div>
        <div className="ac-field">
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
          <p className="ac-hint" hidden={moving || !!me.email_verified} id="contact-email-state">
            {state}
          </p>
        </div>
        <div className="ac-field" id="contact-password-row" hidden={!moving}>
          <label htmlFor="contact-password">Mật khẩu hiện tại (để đổi email)</label>
          <input id="contact-password" type="password" autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} />
        </div>
      </div>
      <div className="ac-actions">
        <button type="submit" className="rs-primary" id="contact-save" disabled={loading || save.isPending || !changed || !valid}>
          Lưu thay đổi
        </button>
      </div>
      <div id="contact-message" className="ac-message" aria-live="polite">
        {error && <p className="error">{error}</p>}
      </div>
    </form>
  );
}

// ---------------------------------------------------------------- verify (D079)
// An unverified email is verified here, with a code sent to it.
function VerifyEmail({ d }: { d: MyEmail | undefined }) {
  const send = useSendCode();
  const verify = useVerifyEmail();
  const [code, setCode] = useState("");
  const [message, setMessage] = useState("");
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
      setCode("");
      notify("Đã xác minh email.", "ok");
    } catch (err) {
      fail(err);
    }
  }

  return (
    <form id="verify-form" className="ac-form ac-verify" noValidate hidden={!d?.email || !!d.verified || !d.sending} onSubmit={handleVerify}>
      <label htmlFor="verify-code">Mã 6 số trong email</label>
      <div className="ac-row">
        <input id="verify-code" inputMode="numeric" autoComplete="one-time-code" maxLength={6} value={code} onChange={(e) => setCode(e.target.value)} />
        <button type="submit" className="rs-primary" disabled={verify.isPending}>
          Xác minh
        </button>
        <button type="button" className="rs-ghost" id="verify-send" disabled={send.isPending} onClick={handleSend}>
          Gửi mã
        </button>
      </div>
      <div id="email-message" className="ac-message" aria-live="polite">
        {message && <p className="muted">{message}</p>}
      </div>
    </form>
  );
}

export function ProfileCard({ props, me }: { props: AccountProps; me: MyAccount | undefined }) {
  const { data: email } = useMyEmail(true);
  return (
    <Section id="contact" titleId="contact-h" icon="user" title={props.role === "student" ? "Thông tin cá nhân" : "Hồ sơ"}>
      {props.role !== "student" && <Avatar props={props} me={me} />}
      {/* Disabled until the account has loaded, so nothing typed is overwritten by
          it; then drawn once and kept in step by its own save. */}
      {me ? <Contact key="ready" me={me} /> : <Contact key="loading" me={{}} loading />}
      <VerifyEmail d={email} />
    </Section>
  );
}

// ---------------------------------------------------------------- reminders (D079, D088)
// What SpeakUp may send a learner, and when. Only a learner is reminded, so only a
// learner's page has the card; it shows once there is something to offer.

// "Sáng, 7 giờ": the part of the day first, as people say it.
const hourName = (h: number): string => `${h < 11 ? "Sáng" : h < 14 ? "Trưa" : h < 18 ? "Chiều" : "Tối"}, ${h} giờ`;

// What the browser allows decides what the row says; the work is window.ui.push.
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

function PushRow({ current }: { current: string | undefined }) {
  const qc = useQueryClient();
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
    <div className="ac-setting" id="push-card" hidden={hidden}>
      <span className="ac-setting-text">
        <b>Thông báo trên thiết bị này</b>
        <small id="push-state" aria-live="polite">
          {hidden ? "" : says}
        </small>
      </span>
      <div className="ac-setting-side">
        <button type="button" className="rs-ghost" id="push-toggle" hidden={hidden || !action} disabled={busy} onClick={handleToggle}>
          {action}
        </button>
      </div>
    </div>
  );
}

export function RemindCard() {
  const { data: d } = useMyEmail(true);
  const { data: pushState } = useQuery({ queryKey: keys.push, queryFn: async () => (await push()?.state()) ?? "unavailable" });
  const reminders = useSetReminders();
  // Nothing to offer by email while the deployment sends none, or the account
  // has no address; the card may still show for this device's notifications.
  const byEmail = !!d?.email && !!d.sending;
  const row = byEmail && !!d.verified;
  const need = byEmail && !d.verified;
  const pushOn = !!pushState && pushState !== "unavailable";
  const hours = d?.reminder_hours ?? [];
  const hour = d?.reminder_hour ?? hours[0] ?? 19;

  async function handleSet(on: boolean, at: number, says: (r: { reminders?: boolean; reminder_hour?: number }) => string) {
    try {
      notify(says(await reminders.mutateAsync({ on, hour: at })), "ok");
    } catch (err) {
      notify(messageOf(err, "Thao tác không thành công."), "error", true);
    }
  }

  return (
    <Section id="remind-card" titleId="remind-h" icon="bell" title="Nhắc học" hidden={!(row || need || pushOn)}>
      <div className="ac-setting" id="reminder-row" hidden={!row}>
        <label className="ac-switch" htmlFor="reminders">
          <input
            type="checkbox"
            id="reminders"
            role="switch"
            checked={!!d?.reminders}
            onChange={(e) => handleSet(e.target.checked, hour, (r) => (r.reminders ? "Đã bật email nhắc học." : "Đã tắt email nhắc học."))}
          />
          <span className="ac-switch-track" aria-hidden="true" />
          <span className="ac-setting-text">
            <b>Email nhắc học</b>
            <small>Chỉ gửi khi hôm đó bạn chưa luyện.</small>
          </span>
        </label>
        <div className="ac-setting-side">
          <label htmlFor="reminder-hour" className="visually-hidden">
            Khung giờ nhắc học
          </label>
          <AppSelect
            id="reminder-hour"
            value={String(hour)}
            disabled={!d?.reminders}
            onChange={(e) => handleSet(!!d?.reminders, Number(e.target.value), (r) => `Sẽ nhắc học lúc ${r.reminder_hour} giờ.`)}
          >
            {hours.map((h) => (
              <option key={h} value={h}>
                {hourName(h)}
              </option>
            ))}
          </AppSelect>
        </div>
      </div>
      <p className="ac-hint" id="reminder-need" hidden={!need}>
        Xác minh email ở phần Hồ sơ để bật email nhắc học.
      </p>
      <PushRow current={pushState} />
    </Section>
  );
}

type Portrait = { icon: string; color: string | null; image: string | null };

export function StudentIdentity({ props, me }: { props: AccountProps; me?: MyAccount }) {
  const [portrait, setPortrait] = useState<Portrait>({
    icon: props.avatarIcon || "user", color: props.avatarColor, image: props.avatarImage,
  });
  const [editing, setEditing] = useState(false);
  return (
    <header className="ac-identity">
      <button type="button" id="avatar-edit" aria-label="Chỉnh sửa ảnh đại diện" onClick={() => setEditing(true)}>
        <span className={`avatar-lg avatar-${portrait.color || "none"}`} id="avatar-preview">
          {portrait.image ? <img src={avatarUrl(portrait.image)} alt="" /> : <Icon name={portrait.icon} />}
        </span>
        <Icon name="pencil" />
      </button>
      <div className="ac-identity-copy">
        <h2 id="ac-name">{me?.full_name || props.fullName || me?.email || props.displayName}</h2>
        <div className="ac-meta">
          <span id="ac-role">{props.roleName}</span>
          {me?.email_verified && <span className="ac-verified"><Icon name="check-circle" /> Email đã xác minh</span>}
        </div>
        {me?.full_name && <p>{me.email}</p>}
      </div>
      <img className="ac-bunny" src="/static/art/bunny-student.webp" width={128} height={128} alt="" />
      {editing && <PortraitEditor props={props} original={portrait} onSave={setPortrait} onClose={() => setEditing(false)} />}
    </header>
  );
}

function PortraitEditor({ props, original, onSave, onClose }: {
  props: AccountProps;
  original: Portrait;
  onSave: (portrait: Portrait) => void;
  onClose: () => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const file = useRef<HTMLInputElement>(null);
  const save = useSaveAvatar();
  const upload = useUploadAvatar();
  const remove = useRemoveAvatar();
  const [draft, setDraft] = useState(original);
  const [photo, setPhoto] = useState<{ blob: Blob; url: string } | null>(null);
  const [icons, setIcons] = useState(false);
  const [reading, setReading] = useState(false);
  const [error, setError] = useState("");
  const busy = reading || save.isPending || upload.isPending || remove.isPending;
  const changed = draft.icon !== original.icon || draft.color !== original.color;
  const preview = icons ? null : photo?.url || (original.image && avatarUrl(original.image));

  useEffect(() => {
    dialog.current?.showModal();
  }, []);

  async function pick(e: ChangeEvent<HTMLInputElement>) {
    const selected = e.target.files?.[0];
    e.target.value = "";
    if (!selected) return;
    setError("");
    setPhoto(null);
    if (selected.size > AVATAR_SOURCE_LIMIT) {
      setError("Ảnh quá lớn. Hãy chọn ảnh dưới 15 MB.");
      return;
    }
    setReading(true);
    try {
      const blob = await squareJpeg(selected);
      if (!blob) throw new Error();
      const url = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result));
        reader.onerror = reject;
        reader.readAsDataURL(blob);
      });
      setPhoto({ blob, url });
    } catch {
      setError("Không đọc được ảnh này. Hãy chọn ảnh PNG, JPG hoặc WebP.");
    } finally {
      setReading(false);
    }
  }

  async function commit() {
    if (busy) return;
    setError("");
    try {
      let result = original;
      if (icons) {
        if (changed) await save.mutateAsync({ avatar_icon: draft.icon, avatar_color: draft.color ?? undefined });
        if (original.image) await remove.mutateAsync();
        result = { ...draft, image: null };
      } else if (photo) {
        const data = await upload.mutateAsync(photo.blob);
        result = { ...original, image: data.avatar_image };
      }
      onSave(result);
      paintShellAvatar(result.icon, result.color, result.image);
      dialog.current?.close();
      notify("Đã lưu ảnh đại diện.", "ok");
    } catch (err) {
      setError(messageOf(err, "Không lưu được ảnh đại diện."));
    }
  }

  return (
    <dialog ref={dialog} className="sheet ac-modal ac-editor" aria-labelledby="avatar-title" onClose={onClose}
      onCancel={(event) => { if (busy) event.preventDefault(); }}>
      <h2 id="avatar-title">Chỉnh sửa ảnh đại diện</h2>
      <span className={`avatar-lg avatar-${(icons ? draft : original).color || "none"}`}>
        {preview ? <img src={preview} alt="Ảnh xem trước" /> : <Icon name={icons ? draft.icon : original.icon} />}
      </span>
      <div className="ac-modes">
        <button type="button" disabled={busy} aria-pressed={!icons} onClick={() => { setIcons(false); setError(""); }}>Tải ảnh lên</button>
        <button type="button" disabled={busy} aria-pressed={icons} onClick={() => { setIcons(true); setError(""); }}>Chọn biểu tượng</button>
      </div>
      <div className="ac-upload" hidden={icons}>
        <input ref={file} type="file" id="avatar-file" accept="image/png,image/jpeg,image/webp" hidden onChange={pick} />
        <button type="button" className="rs-ghost" id="avatar-upload" disabled={busy} onClick={() => file.current?.click()}>
          <Icon name="upload" /> Chọn ảnh
        </button>
        {original.image && <button type="button" className="rs-ghost" id="avatar-remove" disabled={busy}
          onClick={() => { setIcons(true); setDraft(original); setError(""); }}>Xóa ảnh</button>}
        <p>PNG, JPG hoặc WebP · Tối đa 15 MB</p>
      </div>
      <div id="avatar-icons" hidden={!icons}>
        <AvatarChoices props={props} icon={draft.icon} color={draft.color} handlePick={(icon, color) => setDraft({ icon, color, image: null })} />
        {original.image && <p>Lưu biểu tượng sẽ thay ảnh hiện tại.</p>}
      </div>
      {error && <p role="alert" className="error">{error}</p>}
      <div className="ac-actions">
        <button type="button" className="rs-ghost" disabled={busy} onClick={() => dialog.current?.close()}>Hủy</button>
        <button type="button" className="rs-primary" id="avatar-save" onClick={commit}
          disabled={busy || (icons ? !original.image && !changed : !photo)}>Lưu thay đổi</button>
      </div>
    </dialog>
  );
}
