// SCRUM-209, TC2.7: where a participant of the usability test starts. Reached only
// from the link the team sends (/usability?round=N); no menu leads here. The tasks then
// show in the shell's panel on every page (shell/Usability.tsx), one at a time, each goal
// with where to look.
import { useState, type FormEvent } from "react";
import { Icon } from "../ui/Icon";
import { usabilityCall } from "../shell/Usability";

export function UsabilityStart({
  round,
  tasks,
  minutes,
  steps,
  signedIn,
  staff = false,
}: {
  round: number;
  tasks: number;
  minutes: number;
  steps: string[];
  signedIn: boolean;
  staff?: boolean;
}) {
  const [agree, setAgree] = useState(false);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState("");

  const start = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setMsg("Đang bắt đầu…");
    const { ok, data } = await usabilityCall("/start", { round, agree });
    if (!ok) {
      setMsg(typeof data.detail === "string" ? data.detail : "Chưa bắt đầu được, thử lại.");
      setBusy(false);
      return;
    }
    if (data.state === "wrong_role") {
      setMsg("Chỉ dành cho tài khoản sinh viên. Đăng xuất rồi mở lại link.");
      return;
    }
    // A new session: its tasks open their pages afresh, whatever an earlier one left.
    sessionStorage.removeItem("ut-last");
    sessionStorage.removeItem("ut-opened");
    // Signed in without Google: tie Google to this account first (the test takes Google only).
    if (data.state === "google") {
      location.href = "/auth/google/start?mode=link";
      return;
    }
    // Straight to the screen of the first task (sign-up, or the class page).
    const task = data.task as { href?: string } | null;
    location.href = task?.href ?? (signedIn ? "/practice" : "/");
  };

  return (
    <div className="ut-start" data-round={round}>
      <div className="ut-card">
        <header className="ut-hero">
          <div>
            <h1>Thử SpeakUp trong {minutes} phút</h1>
            <p className="ut-lead">
              {tasks} việc ngắn, rồi một phiếu 10 câu. Đánh giá phần mềm, không đánh giá bạn.
            </p>
          </div>
          <img className="ut-mascot" src="/static/art/speakup_mascot.png" alt="" width={112} height={100} />
        </header>

        {steps.length > 0 && (
          <ol className="ut-steps" aria-label="Các việc sẽ làm">
            {steps.map((label) => (
              <li key={label}>{label}</li>
            ))}
            <li className="ut-steps-end">Phiếu 10 câu</li>
          </ol>
        )}

        <p className="ut-how">
          Cần tài khoản Google. Mỗi việc tự mở đúng trang, khung góc màn hình ghi việc cần làm. Kẹt thì bấm <strong>Bỏ qua</strong>.
        </p>

        {staff ? (
          <div className="ut-form ut-staff" role="status">
            <p>
              Thực nghiệm dành cho tài khoản học viên. Bạn đang đăng nhập tài khoản giảng viên hoặc quản trị: đăng xuất rồi mở lại
              trang này.
            </p>
            <button
              type="button"
              onClick={() =>
                void fetch("/api/v1/auth/logout", { method: "POST", credentials: "same-origin" }).finally(() => location.reload())
              }
            >
              Đăng xuất
              <Icon name="logout" />
            </button>
          </div>
        ) : (
        <form id="ut-form" className="ut-form" onSubmit={(e) => void start(e)}>
          <label className="ut-agree">
            <input type="checkbox" id="ut-agree" required checked={agree} onChange={(e) => setAgree(e.target.checked)} />
            <span>
              Tôi đồng ý tham gia
              <small>Ghi thời gian từng việc, phiếu và góp ý, kèm tên và email tài khoản. Bài nói không dùng để huấn luyện mô hình.</small>
            </span>
          </label>
          <button type="submit" id="ut-go" disabled={!agree || busy}>
            Bắt đầu
            <Icon name="arrow-right" />
          </button>
          <p className="ut-msg" id="ut-msg" role="status" aria-live="polite">
            {msg}
          </p>
        </form>
        )}
      </div>
    </div>
  );
}
