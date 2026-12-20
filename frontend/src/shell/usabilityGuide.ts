// The shell and student UI have independent roots. Read the current controls,
// never infer task completion from them: that belongs to the usability API.
export interface Guide {
  goal: string;
  hint?: string;
  target?: string;
  quiet?: boolean;
  recording?: boolean;
}

// Match the activity shown on the lesson card. Keep one action in view at a time.
const speaking: Record<string, string> = {
  read_aloud: "Đọc to đoạn văn",
  repeat: "Nhắc lại câu mẫu",
  look_up: "Ghi nhớ rồi nói lại câu",
  gap: "Điền từ rồi đọc cả câu",
  keywords: "Đặt câu với từ gợi ý",
  starter: "Trả lời theo khung câu",
  picture: "Mô tả tranh",
  outline: "Nói theo dàn ý",
  free: "Nói theo chủ đề",
};

export function screenGuide(path: string): Guide | null {
  const find = (selector: string) => document.querySelector<HTMLElement>(selector);
  if (path === "/signup" || path === "/login") {
    const signup = path === "/signup";
    return {
      goal: signup ? "Tạo tài khoản bằng Google" : "Đăng nhập bằng Google",
      hint: signup
        ? "Không cần điền biểu mẫu. Bấm “Đăng ký bằng Google” bên dưới rồi chọn tài khoản của bạn."
        : "Chọn “Đăng nhập bằng Google” và dùng tài khoản của lần trước.",
      target: ".figma-google-btn",
    };
  }
  if (path === "/my-classes") {
    return {
      goal: "Tham gia lớp học",
      hint: "Dán mã vào ô “Mã lớp giảng viên đưa” rồi bấm “Vào lớp”.",
      target: "#code",
    };
  }
  if (path === "/practice") {
    const start = find(".next-go")?.textContent?.trim();
    return {
      goal: "Học một bài trong lộ trình",
      hint: start
        ? `Bấm “${start}”. Làm đến phần 3 hoặc phần cuối nếu bài ngắn hơn.`
        : "Chọn bài đang mở. Làm đến phần 3 hoặc phần cuối nếu bài ngắn hơn.",
      target: ".next-go, .rm-lesson-link",
    };
  }
  if (path.startsWith("/responses/")) {
    if (path.endsWith("/progress")) {
      if (find("#tb .error")) return { goal: "Kiểm tra thông báo xử lý bài", quiet: true };
      return { goal: "Đang chấm bài nói", hint: "Kết quả sẽ tự mở khi chấm xong.", quiet: true };
    }
    return { goal: "Xem kết quả bài nói", hint: "Chờ khung hiện “Hoàn thành” rồi bấm “Làm tiếp” để mở phiếu.", quiet: true };
  }

  const lesson = path.startsWith("/practice/lessons/");
  if (!lesson && path !== "/") return null;
  if (find('#sb-page[data-phase="choose"]')) {
    const chosen = find("#sb-go:enabled");
    return {
      goal: "Chọn đề cho bài nói",
      hint: chosen ? "Chọn đề bạn thích rồi bấm “Nói về đề này”." : "Chọn một đề trong danh sách.",
      target: chosen ? "#sb-go" : ".task-grid",
    };
  }
  const rail = Array.from(document.querySelectorAll("#step-rail li"));
  const step = rail.findIndex((li) => li.hasAttribute("aria-current")) + 1;
  const limit = Math.min(3, rail.length);
  const prefix = step ? `Phần ${step <= limit ? `${step}/${limit}` : step} · ` : "";
  const kind = find("#step-body")?.dataset.kind ?? "";
  const duration = find("#duration-scale-target")?.textContent?.trim().replace(/(\d)s$/, "$1 giây");
  const rec = find("#rec")?.dataset.state;
  if (rec === "recording") return { goal: "Đang ghi âm", recording: true, hint: "Nói xong, bấm nút hình vuông để dừng ghi âm.", quiet: true };
  if (rec === "submitting") return { goal: "Đang gửi bài nói…", quiet: true };
  if (find('#prep[data-state="running"]:not([hidden])')) {
    return { goal: "Chuẩn bị nói", hint: "Hết giờ, micro sẽ tự bật.", quiet: true };
  }
  if (rec === "submitted") return { goal: "Đã gửi bản ghi", hint: "Chờ hệ thống xử lý. Bạn không cần nộp lại.", quiet: true };
  if (rec === "review") {
    const blocked = find("#rec-submit:disabled");
    const retry = find("#rec-redo")?.textContent?.trim() || "Ghi lại";
    const minimum = Number(find("#rec")?.dataset.floorSeconds);
    if (blocked && find("#rec-review.is-short-take") && minimum > 0) {
      return {
        goal: "Bản ghi quá ngắn",
        hint: `Bấm “${retry}”. Bản ghi cần dài ít nhất ${minimum} giây.`,
        target: "#rec-redo",
      };
    }
    return {
      goal: prefix + (blocked ? "Kiểm tra lại bản ghi" : lesson ? "Nghe lại và nộp lượt nói" : "Nghe lại và nộp bài"),
      hint: blocked
        ? "Kiểm tra thông báo bên dưới bản ghi trước khi thử lại."
        : lesson ? "Nghe lại nếu muốn, rồi bấm “Nộp lượt này”." : "Bấm “Nộp bài và chấm”. Trang kết quả sẽ tự mở.",
      target: blocked ? "#rec-redo" : "#rec-submit",
    };
  }
  if (lesson && find("#step-feedback")) {
    if (step && step >= limit) {
      return {
        goal: "Đã nộp phần cuối của nhiệm vụ",
        hint: "Chờ vài giây để khung xác nhận. Bạn không cần làm thêm phần khác.",
        quiet: true,
      };
    }
    if (find("#next-round")) return { goal: "Tiếp tục lượt nói", hint: "Bấm “Tiếp tục lượt” trong phần phản hồi.", target: "#next-round" };
    return {
      goal: `Đã nộp phần ${step}/${limit}`,
      hint: `Bấm “Bước tiếp” để sang phần ${step + 1}. Bạn có thể đi tiếp dù chưa đạt điểm mong muốn.`,
      target: "#next-step",
    };
  }
  if (rec === "idle") {
    const upload = find('#sb-file-mode[aria-pressed="true"]');
    if (find("#rec-status")?.textContent?.includes("Không truy cập được micro")) {
      return {
        goal: "Chưa bật được micro",
        hint: "Cho phép trang dùng micro trong cài đặt trình duyệt, hoặc chọn tệp âm thanh có sẵn.",
        target: upload ? "#dropzone" : "#sb-file-mode",
      };
    }
    if (lesson && !upload && speaking[kind]) {
      return {
        goal: prefix + speaking[kind],
        hint: "Bấm “Bắt đầu ghi âm”, cho phép dùng micro nếu được hỏi, rồi nói bằng tiếng Anh.",
        target: "#rec-button",
      };
    }
    return {
      goal: prefix + (upload ? "Chọn bản ghi của bạn" : "Ghi âm câu trả lời"),
      hint: upload
        ? "Chọn tệp âm thanh từ máy tính."
        : `Bấm “Bắt đầu ghi âm” rồi trả lời bằng tiếng Anh.${duration ? ` ${duration}.` : ""}`,
      target: upload ? "#dropzone" : "#rec-button",
    };
  }
  return null;
}
