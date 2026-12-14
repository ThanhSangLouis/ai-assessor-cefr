// SCRUM-209, TC2.7: where a participant of the usability test starts. Reached only
// from the link the team sends (/usability?round=N); no menu leads here. The tasks then
// show in the shell's panel on every page (shell/Usability.tsx), one at a time, as goals
// only: the test measures whether the screens lead a newcomer without anyone pointing.
import { useState, type FormEvent } from "react";
import { Icon } from "../ui/Icon";
import { usabilityCall } from "../shell/Usability";

export function UsabilityStart({ round, tasks, minutes, signedIn }: { round: number; tasks: number; minutes: number; signedIn: boolean }) {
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
    location.href = signedIn ? "/practice" : "/";
  };

  return (
    <div className="ut-start" data-round={round}>
      <div className="ut-card">
        <p className="ut-eyebrow">Thực nghiệm · vòng {round}</p>
        <h1>Thử SpeakUp trong {minutes} phút</h1>
        <p className="ut-lead">Làm {tasks} việc ngắn, rồi điền phiếu 10 câu.</p>
        <ul className="ut-points">
          <li>
            <Icon name="check" />
            <span>Đánh giá phần mềm, không đánh giá bạn.</span>
          </li>
          <li>
            <Icon name="check" />
            <span>Khung ở góc màn hình ghi việc cần làm. Bạn tự tìm cách.</span>
          </li>
          <li>
            <Icon name="check" />
            <span>
              Kẹt thì bấm <strong>Gợi ý</strong> hoặc <strong>Bỏ qua</strong>.
            </span>
          </li>
        </ul>
        <details className="ut-data">
          <summary>Dữ liệu được ghi</summary>
          <p>
            Thời gian từng việc, phiếu và góp ý, gắn với mã ẩn danh (P01…), không có tên hay email. Bài nói được chấm như
            mọi bài, không dùng để huấn luyện mô hình. Muốn xoá dữ liệu, báo nhóm.
          </p>
        </details>
        <form id="ut-form" className="ut-form" onSubmit={(e) => void start(e)}>
          <label className="ut-agree">
            <input type="checkbox" id="ut-agree" required checked={agree} onChange={(e) => setAgree(e.target.checked)} /> Tôi
            đồng ý tham gia
          </label>
          <button type="submit" id="ut-go" disabled={!agree || busy}>
            Bắt đầu
          </button>
          <p className="ut-msg" id="ut-msg" role="status" aria-live="polite">
            {msg}
          </p>
        </form>
      </div>
    </div>
  );
}
