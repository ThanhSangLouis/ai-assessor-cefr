// The account page (D028, D029; one page without tabs since SCRUM-172): profile,
// the study reminder, the password, Google when the deployment has it, display
// and, for a student, their data. An account still on a temporary password gets
// the password form alone: every other call would be refused by the server.
import { useEffect, useRef, useState, type FormEvent } from "react";
import { Icon } from "../../ui/Icon";
import { messageOf, StagePage } from "../stage";
import type { MyAccount } from "../types";
import { StudentIdentity, ProfileCard, RemindCard } from "./Profile";
import type { AccountProps } from "./props";
import { useDeleteAccount, useMyAccount } from "./queries";
import { Section } from "./Section";
import { GoogleCard, PasswordCard } from "./Security";

// "#security" and "#activity" are addresses older pages and emails link to: both
// now mean the password card.
const HASH_TARGET: Record<string, string> = { "#security": "security", "#activity": "security" };

function followHash() {
  const id = HASH_TARGET[window.location.hash];
  if (id) document.getElementById(id)?.scrollIntoView({ block: "start" });
}

// D101: the learner deletes their own account and data. The button wakes only when
// the sign-in email is typed again exactly (spaces and capitals aside).
function DeleteCard({ me }: { me: MyAccount | undefined }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const remove = useDeleteAccount();
  const [typed, setTyped] = useState("");
  const [error, setError] = useState("");
  const expected = (me?.email || "").trim().toLowerCase();
  const ready = !!expected && typed.trim().toLowerCase() === expected;

  async function handleDelete(e: FormEvent) {
    e.preventDefault();
    if (!ready || remove.isPending) return;
    setError("");
    try {
      await remove.mutateAsync(typed);
      window.location.replace("/?deleted=1");
    } catch (err) {
      setError(messageOf(err, "Không xoá được tài khoản. Hãy thử lại sau."));
    }
  }

  return (
    <Section titleId="delete-h" icon="alert" title="Xóa tài khoản" danger>
      <p className="ac-lede">Xóa vĩnh viễn dữ liệu học tập và lượt đã mua. Thao tác này không thể hoàn tác.</p>
      <button type="button" className="ac-delete-open" onClick={() => dialog.current?.showModal()}>Xóa tài khoản</button>
      <dialog className="sheet ac-modal" ref={dialog} aria-labelledby="delete-title"
        onCancel={(e) => { if (remove.isPending) e.preventDefault(); }}
        onClose={() => { setTyped(""); setError(""); }}>
      <h2 id="delete-title">Xóa tài khoản vĩnh viễn?</h2>
      <p className="ac-lede">Xoá vĩnh viễn tài khoản, bài nói, bản ghi âm và tiến độ học. Không khôi phục được; lượt đã mua cũng mất.</p>
      <form id="delete-form" className="ac-form" noValidate onSubmit={handleDelete}>
        <div className="ac-field">
          <label htmlFor="delete-confirm" id="delete-label">
            Gõ lại email đăng nhập để xác nhận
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
        <div className="ac-actions">
          <button type="button" className="rs-ghost" disabled={remove.isPending} onClick={() => dialog.current?.close()}>Hủy</button>
          <button type="submit" className="ac-delete" id="delete-button" disabled={!ready || remove.isPending}>
            Xoá vĩnh viễn
          </button>
        </div>
        <div id="delete-message" className="ac-message" aria-live="polite">
          {error && <p className="notice notice-danger">{error}</p>}
        </div>
      </form>
      </dialog>
    </Section>
  );
}

export function AccountApp({ props }: { props: AccountProps }) {
  const { data: me } = useMyAccount();
  const student = props.role === "student";
  const first = me ? !!me.must_change_password : props.firstTime;

  // The address bar is the outside world: go to the card it names when the page
  // opens, and when the person follows a link to another one.
  useEffect(() => {
    followHash();
    window.addEventListener("hashchange", followHash);
    return () => window.removeEventListener("hashchange", followHash);
  }, []);

  return (
    <StagePage className={student && !props.firstTime ? "ac-page ac-student" : "ac-page"}>
      <header className={student && !props.firstTime ? "visually-hidden" : "ac-head"}>
        <h1>Tài khoản</h1>
      </header>

      <div className="ac-notice danger" id="first-time" role="alert" hidden={!first}>
        <Icon name="alert" />
        <p>
          <b>Bạn đang dùng mật khẩu tạm do quản trị viên cấp.</b> Hãy đặt mật khẩu của riêng bạn ngay bây giờ; các trang khác sẽ mở sau khi
          đổi xong.
        </p>
      </div>
      {props.googleNote && (
        <div className={`ac-notice ${props.googleOk ? "ok" : "danger"}`} role="status">
          <Icon name={props.googleOk ? "check-circle" : "alert"} />
          <p>{props.googleNote}</p>
        </div>
      )}

      {props.firstTime ? (
        <div className="ac-sheet">
          <PasswordCard props={props} me={me} />
        </div>
      ) : student ? (
        <>
          <StudentIdentity props={props} me={me} />
          <div className="ac-columns">
            <ProfileCard props={props} me={me} />
            <PasswordCard props={props} me={me} />
          </div>
          <RemindCard />
          {props.googleEnabled && <GoogleCard me={me} />}
          <DeleteCard me={me} />
        </>
      ) : (
        <div className="ac-sheet">
          <ProfileCard props={props} me={me} />
          <PasswordCard props={props} me={me} />
          {props.googleEnabled && <GoogleCard me={me} />}
        </div>
      )}
    </StagePage>
  );
}
