// "My responses" screen: submission history (FR-04) and profile export (FR-38).
//
// A list rather than a seven-column table: on a phone the table scrolled
// sideways and its first column was a twelve-character id. Each row now leads
// with what the student recognises -- the task -- and reads as one sentence:
// when, what state, what result.
const escapeHtml = window.escapeHtml;
const listEl = document.getElementById("list");
const listCountEl = document.getElementById("list-count");
const exportBtn = document.getElementById("export");
const exportNoteEl = document.getElementById("export-note");

let allRows = [];
let titles = {};
const stage = window.resultsStage;

// Task titles make the list readable; the task id alone means nothing to a
// student. If the call fails we simply keep showing the id.
function loadTaskTitles() {
  return fetch("/api/v1/tasks")
    .then((r) => (r.ok ? r.json() : []))
    .then((rows) => {
      const byId = {};
      (rows || []).forEach((t) => {
        byId[t.task_id] = t.title;
      });
      return byId;
    })
    .catch(() => ({}));
}

const two = (n) => String(n).padStart(2, "0");

// "27 tháng 11, 2026": the day heading the rows submitted on it.
function dayKey(iso) {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  return `${d.getDate()} tháng ${d.getMonth() + 1}, ${d.getFullYear()}`;
}

function clock(iso) {
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? "" : `${two(d.getHours())}:${two(d.getMinutes())}`;
}

// FR-21: the band of a score the teacher has not verified carries the
// "estimate" label (row() writes it under the number).
function item(r) {
  const when = [clock(r.created_at), `Mã bài ${r.response_id}`].filter(Boolean).join(" · ");
  return stage.row(r, { title: titles[r.task_id] || r.task_id, when, bandText: r.overall_band || "" });
}

function emptyState() {
  return stage.state({
    title: "Bạn chưa nộp bài nói nào",
    body:
      "Ghi âm khoảng một phút trả lời một đề bài, hệ thống sẽ trả về một ước lượng tổng thể " +
      "kèm bằng chứng cụ thể để bạn biết nên luyện tiếp phần nào.",
    actions:
      '<a class="rs-primary" href="/">Nộp bài đầu tiên</a><a class="rs-ghost" href="/practice">Học theo lộ trình trước</a>',
  });
}

function errorState(title) {
  return stage.state({
    kind: "error",
    title,
    body: "Kiểm tra kết nối rồi thử lại.",
    actions: '<button type="button" class="rs-ghost" data-retry>Thử lại</button>',
  });
}

function render() {
  listCountEl.textContent = allRows.length ? `${allRows.length} bài nói` : "";
  if (!allRows.length) {
    listEl.innerHTML = emptyState();
    return;
  }
  // Days in the order the server sends the rows (newest first).
  const days = [];
  for (const r of allRows) {
    const key = dayKey(r.created_at);
    const last = days[days.length - 1];
    if (last && last.key === key) last.rows.push(r);
    else days.push({ key, rows: [r] });
  }
  listEl.innerHTML =
    stage.tableHead() +
    days
      .map(
        (d) =>
          `<div class="rs-day"><span>${escapeHtml(d.key || "Không rõ ngày")}</span><span>${d.rows.length} bài</span></div>` +
          d.rows.map(item).join(""),
      )
      .join("");
}

function load() {
  Promise.all([
    fetch("/api/v1/me/responses").then((r) => {
      if (window.redirectToLoginIfExpired(r)) return null;
      return r.json();
    }),
    loadTaskTitles(),
  ])
    .then(([rows, taskTitles]) => {
      if (rows === null) return;
      window.clearBusy(listEl);
      if (!Array.isArray(rows)) {
        listEl.innerHTML = errorState("Không đọc được danh sách bài");
        return;
      }
      allRows = rows;
      titles = taskTitles;
      render();
    })
    .catch(() => {
      window.clearBusy(listEl);
      listEl.innerHTML = errorState("Không kết nối được máy chủ");
      window.toast("Không kết nối được máy chủ.", "error");
    });
}

// FR-38. The endpoint already sets Content-Disposition, so the browser saves the
// file; going through fetch first lets an expired session send the user to the
// login page instead of downloading an error page.
function exportProfile() {
  exportNoteEl.innerHTML = "";
  exportBtn.disabled = true;
  exportBtn.setAttribute("aria-busy", "true");
  fetch("/api/v1/me/profile.json")
    .then((r) => {
      if (window.redirectToLoginIfExpired(r)) return null;
      if (!r.ok) throw new Error("export failed");
      return r.blob();
    })
    .then((blob) => {
      if (blob === null) return;
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = "speaking_profile.json";
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
      exportNoteEl.innerHTML =
        `<p class="rs-inline success">${window.ui.icon("check-circle")}<span>Đã tải tệp <code>speaking_profile.json</code>. ` +
        "Tệp chỉ gồm những kết quả giảng viên đã xác nhận.</span></p>";
      window.toast("Đã tải tệp speaking_profile.json.", "ok");
    })
    .catch(() => {
      exportNoteEl.innerHTML =
        `<p class="rs-inline error" role="alert">${window.ui.icon("alert")}<span>Không xuất được hồ sơ. Hãy thử lại sau.</span></p>`;
      window.toast("Không xuất được hồ sơ. Hãy thử lại sau.", "error");
    })
    .finally(() => {
      exportBtn.disabled = false;
      exportBtn.removeAttribute("aria-busy");
    });
}

exportBtn.addEventListener("click", exportProfile);
listEl.addEventListener("click", (e) => {
  if (!e.target.closest("[data-retry]")) return;
  listEl.setAttribute("aria-busy", "true");
  listEl.innerHTML = '<div class="rs-skeleton-list"><span></span><span></span><span></span></div>';
  load();
});
load();
