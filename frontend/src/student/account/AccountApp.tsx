// The account page (D028, D029): profile, security and, for a student, their data.
// Tabs switch without reloading and keep their place in the URL (#security), as on
// the admin page; "#activity", the old address of the history, opens security
// (D068). An account still on a temporary password gets the password form alone.
import { useQueryClient } from "@tanstack/react-query";
import { useEffect, useRef, useState, type FormEvent, type KeyboardEvent } from "react";
import { notify } from "../../lib/shell";
import { Icon } from "../../ui/Icon";
import { downloadJson } from "../results/download";
import { CardTitle, Hero, messageOf, StagePage } from "../stage";
import type { MyAccount } from "../types";
import { ProfilePanel } from "./Profile";
import type { AccountProps } from "./props";
import { keys, useDeleteAccount, useMyAccount } from "./queries";
import { SecurityPanel } from "./Security";

type Tab = "profile" | "security" | "data";
const TAB_LABEL: Record<Tab, [string, string]> = {
  profile: ["user", "Hồ sơ"],
  security: ["shield", "Bảo mật"],
  data: ["file-check", "Dữ liệu"],
};

const tabFromHash = (tabs: Tab[]): Tab => {
  const hash = window.location.hash === "#activity" ? "#security" : window.location.hash;
  return tabs.find((t) => `#${t}` === hash) ?? tabs[0]!;
};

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

function DataPanel({ me, hidden }: { me: MyAccount | undefined; hidden: boolean }) {
  const [busy, setBusy] = useState(false);
  // FR-34: everything the system keeps about the learner, with what each field is for.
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
    <section id="panel-data" role="tabpanel" aria-labelledby="tab-data" tabIndex={0} hidden={hidden}>
      <div className="ac-grid">
        <div className="rs-card" aria-labelledby="export-h">
          <CardTitle icon="download" text="Dữ liệu của tôi" id="export-h" />
          <p className="ac-lede">
            Tải về mọi thứ hệ thống giữ về bạn: các bài đã nộp, bản chép lời, phép đo, điểm và lịch sử duyệt, kèm lời giải thích từng
            trường dùng để làm gì.
          </p>
          <button type="button" className="rs-primary ac-wide" id="export-all" disabled={busy} onClick={handleExport}>
            <Icon name="download" /> Tải toàn bộ dữ liệu (JSON)
          </button>
        </div>
        <DeleteCard me={me} />
      </div>
    </section>
  );
}

export function AccountApp({ props }: { props: AccountProps }) {
  const qc = useQueryClient();
  const { data: me } = useMyAccount();
  const tabs: Tab[] = props.role === "student" ? ["profile", "security", "data"] : ["profile", "security"];
  const [tab, setTab] = useState<Tab>(() => (props.firstTime ? "security" : tabFromHash(tabs)));
  const [icon, setIcon] = useState(props.avatarIcon || "user");
  const [color, setColor] = useState<string | null>(props.avatarColor);
  const buttons = useRef<Partial<Record<Tab, HTMLButtonElement | null>>>({});

  function showTab(next: Tab) {
    setTab(next);
    // Security is read fresh each time it opens: it shows what just happened
    // (a session ended, a sign-in), and "#activity" lands on it (D068).
    if (next === "security") {
      void qc.invalidateQueries({ queryKey: keys.sessions });
      void qc.invalidateQueries({ queryKey: keys.activity });
    }
  }

  // The address bar is the outside world: follow it when the person goes back or
  // opens "#activity" from a link.
  useEffect(() => {
    if (props.firstTime) return;
    const follow = () => showTab(tabFromHash(tabs));
    window.addEventListener("hashchange", follow);
    return () => window.removeEventListener("hashchange", follow);
  });

  function handleShow(next: Tab) {
    window.history.replaceState(null, "", `#${next}`);
    showTab(next);
  }

  function handleKey(e: KeyboardEvent, i: number) {
    const step = e.key === "ArrowRight" ? 1 : e.key === "ArrowLeft" ? -1 : 0;
    if (!step) return;
    e.preventDefault();
    const next = tabs[(i + step + tabs.length) % tabs.length]!;
    buttons.current[next]?.focus();
    handleShow(next);
  }

  const first = me ? !!me.must_change_password : props.firstTime;
  return (
    <StagePage className="ac-page">
      <Hero eyebrow="Cùng nhau luyện nói" title="Tài khoản cá nhân" lede="Quản lý hồ sơ và cài đặt của bạn." />

      <section className="rs-card ac-identity" aria-label="Tài khoản">
        {/* Follows the choice before it is saved, so the person sees what they keep. */}
        <span className={`avatar-lg avatar-${color || "none"}`} id="avatar-preview" aria-hidden="true">
          <Icon name={icon} />
        </span>
        <div>
          <p className="ac-name">{props.displayName}</p>
          <p className="rs-muted">{props.roleName}</p>
        </div>
      </section>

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

      {!props.firstTime && (
        <>
          <div className="ac-tabs" role="tablist" aria-label="Các mục của tài khoản">
            {tabs.map((t, i) => (
              <button
                key={t}
                ref={(el) => {
                  buttons.current[t] = el;
                }}
                type="button"
                id={`tab-${t}`}
                className={tab === t ? "chosen" : undefined}
                data-panel={`panel-${t}`}
                role="tab"
                aria-selected={tab === t}
                aria-controls={`panel-${t}`}
                onClick={() => handleShow(t)}
                onKeyDown={(e) => handleKey(e, i)}
              >
                <Icon name={TAB_LABEL[t][0]} />
                <span>{TAB_LABEL[t][1]}</span>
              </button>
            ))}
          </div>
          <ProfilePanel props={props} me={me} hidden={tab !== "profile"} avatar={{ icon, color, setIcon, setColor }} />
        </>
      )}
      <SecurityPanel props={props} me={me} hidden={!props.firstTime && tab !== "security"} />
      {!props.firstTime && props.role === "student" && <DataPanel me={me} hidden={tab !== "data"} />}
    </StagePage>
  );
}
