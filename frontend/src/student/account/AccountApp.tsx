// The account page (D028, D029; one page without tabs since SCRUM-172): profile,
// the study reminder, the password, Google when the deployment has it, display
// and, for a student, their data. An account still on a temporary password gets
// the password form alone: every other call would be refused by the server.
import { useEffect, useState, type FormEvent } from "react";
import { notify } from "../../lib/shell";
import { Icon } from "../../ui/Icon";
import { downloadJson } from "../results/download";
import { CardTitle, messageOf, StagePage } from "../stage";
import type { MyAccount } from "../types";
import { DisplayCard, ProfileCard, RemindCard } from "./Profile";
import type { AccountProps } from "./props";
import { useDeleteAccount, useMyAccount } from "./queries";
import { GoogleCard, PasswordCard } from "./Security";

// "#security" and "#activity" are addresses older pages and emails link to: both
// now mean the password card.
const HASH_TARGET: Record<string, string> = { "#security": "security", "#activity": "security", "#data": "data" };

function followHash() {
  const id = HASH_TARGET[window.location.hash];
  if (id) document.getElementById(id)?.scrollIntoView({ block: "start" });
}

// D101: the learner deletes their own account and data. The button wakes only when
// the sign-in email is typed again exactly (spaces and capitals aside).
function DeleteCard({ me }: { me: MyAccount | undefined }) {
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
    <div className="rs-card ac-danger" aria-labelledby="delete-h">
      <CardTitle icon="alert" text="Xoá tài khoản" id="delete-h" />
      <p className="ac-lede">Xoá vĩnh viễn tài khoản, bài nói, bản ghi âm và tiến độ học. Không khôi phục được; lượt đã mua cũng mất.</p>
      <form id="delete-form" className="ac-form" noValidate onSubmit={handleDelete}>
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
        <button type="submit" className="ac-delete ac-wide" id="delete-button" disabled={!ready || remove.isPending}>
          Xoá vĩnh viễn
        </button>
        <div id="delete-message" className="ac-message" aria-live="polite">
          {error && <p className="notice notice-danger">{error}</p>}
        </div>
      </form>
    </div>
  );
}

// FR-34: everything the system keeps about the learner, with what each field is for.
function ExportCard() {
  const [busy, setBusy] = useState(false);
  async function handleExport() {
    setBusy(true);
    try {
      await downloadJson("/api/v1/me/export.json", "du-lieu-cua-toi.json");
      notify("Đã tải dữ liệu của bạn.", "ok");
    } catch {
      notify("Không tải được dữ liệu. Hãy thử lại sau.", "error");
    } finally {
      setBusy(false);
    }
  }
  return (
    <div className="rs-card" aria-labelledby="export-h">
      <CardTitle icon="download" text="Dữ liệu của tôi" id="export-h" />
      <p className="ac-lede">
        Tải về mọi thứ hệ thống giữ về bạn: các bài đã nộp, bản chép lời, phép đo, điểm và lịch sử duyệt, kèm lời giải thích từng trường
        dùng để làm gì.
      </p>
      <button type="button" className="rs-primary ac-wide" id="export-all" disabled={busy} onClick={handleExport}>
        <Icon name="download" /> Tải toàn bộ dữ liệu (JSON)
      </button>
    </div>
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
    <StagePage className="ac-page">
      <header className="ac-head">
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
        <div className="ac-grid ac-single">
          <div className="ac-col">
            <PasswordCard props={props} me={me} />
          </div>
        </div>
      ) : (
        <>
          {/* Two columns of about the same height: a learner has the reminder card
              on the first, so their display card goes to the second. */}
          <div className="ac-grid">
            <div className="ac-col">
              <ProfileCard props={props} me={me} />
              {student ? <RemindCard /> : <DisplayCard />}
            </div>
            <div className="ac-col">
              <PasswordCard props={props} me={me} />
              {props.googleEnabled && <GoogleCard me={me} />}
              {student && <DisplayCard />}
            </div>
          </div>
          {student && (
            <div className="ac-grid" id="data">
              <ExportCard />
              <DeleteCard me={me} />
            </div>
          )}
        </>
      )}
    </StagePage>
  );
}
