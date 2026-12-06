// Thống kê cấp lớp cho giảng viên. FR-29.
//
// SCRUM-182: màn hình chỉ còn hai khối, số bài của lớp và phân bố band. Khối
// "giảng viên và máy có đồng ý với nhau không" và bảng "theo band của đề" đã bỏ
// khỏi giao diện theo yêu cầu của chủ dự án; API `/api/v1/review/stats` vẫn trả
// `agreement` và `by_prompt_band` cho báo cáo nghiên cứu.
//
// SCRUM-182: một giảng viên dạy nhiều lớp thì xem từng lớp. Ô chọn lớp gọi lại
// API với `?class_id=`; không chọn là cộng mọi lớp tài khoản được xem (giảng
// viên: các lớp mình dạy; quản trị viên: toàn hệ thống). Lớp đang xem nằm trong
// địa chỉ (`?class=`) để tải lại hay gửi link vẫn đúng lớp.
const panel = document.getElementById("stats-panel");
const picker = document.getElementById("stats-class");
const pickerBox = document.getElementById("class-filter");
const isAdmin = panel.dataset.role === "admin";

const BAND_ORDER = ["A1", "A2", "B1", "B2", "C1", "C2"];
const SKELETON = panel.innerHTML;

let classes = []; // the classes this account may read statistics of
let asked = 0; // the newest request wins: a slow answer for another class is dropped

const picked = () => classes.find((c) => c.class_id === picker.value) || null;

// What the numbers on screen are about, in words: the heading and the print stamp.
function scopeName() {
  const one = picked();
  if (one) return one.name;
  if (isAdmin) return "Toàn hệ thống";
  return classes.length === 1 ? classes[0].name : "Tất cả lớp của tôi";
}

function scopeNote() {
  const one = picked() || (!isAdmin && classes.length === 1 ? classes[0] : null);
  if (one) return `${one.members} sinh viên${one.archived ? " · đã lưu trữ" : ""}`;
  // An administrator's total also counts learners who are in no class at all.
  return !isAdmin && classes.length ? `${classes.length} lớp` : "";
}

function fail(title, text, mark) {
  panel.innerHTML =
    `<div class="empty-state"><div class="empty-mark" aria-hidden="true">${mark}</div>` +
    `<h2>${title}</h2><p>${window.escapeHtml(text)}</p></div>`;
}

function load() {
  const mine = ++asked;
  const classId = picker.value;
  panel.setAttribute("aria-busy", "true");
  panel.innerHTML = SKELETON;
  fetch("/api/v1/review/stats" + (classId ? `?class_id=${encodeURIComponent(classId)}` : ""))
    .then((r) => (window.redirectToLoginIfExpired(r) ? null : r.json()))
    .then((d) => {
      if (d === null || mine !== asked) return;
      window.clearBusy(panel);
      if (d.detail) return fail("Không xem được thống kê", String(d.detail), "∅");
      panel.innerHTML = build(d);
      window.wrapTables(panel);
    })
    .catch(() => {
      if (mine !== asked) return;
      window.clearBusy(panel);
      fail("Không kết nối được máy chủ", "Hãy tải lại trang sau ít phút.", "⚠");
    });
}

// A teacher reads the classes still running (D108); an administrator, every class.
function fillClasses(rows) {
  classes = rows
    .filter((c) => isAdmin || !c.archived)
    .sort((a, b) => a.name.localeCompare(b.name, "vi", { numeric: true }));
  picker.options[0].textContent = isAdmin ? "Toàn hệ thống" : "Tất cả lớp của tôi";
  for (const c of classes) {
    const o = document.createElement("option");
    o.value = c.class_id;
    o.textContent = c.archived ? `${c.name} (đã lưu trữ)` : c.name;
    picker.appendChild(o);
  }
  // One class is no choice for its teacher: "all" and that class are the same numbers.
  pickerBox.hidden = classes.length < (isAdmin ? 1 : 2);
  const wanted = new URLSearchParams(location.search).get("class");
  if (!pickerBox.hidden && classes.some((c) => c.class_id === wanted)) picker.value = wanted;
}

picker.addEventListener("change", () => {
  const classId = picker.value;
  history.replaceState(null, "", classId ? `?class=${encodeURIComponent(classId)}` : location.pathname);
  load();
});

fetch("/api/v1/classes")
  .then((r) => (window.redirectToLoginIfExpired(r) ? null : r.ok ? r.json() : []))
  .then((rows) => {
    if (rows === null) return;
    fillClasses(Array.isArray(rows) ? rows : []);
    load();
  })
  // The numbers still show without the list of classes: every class, added up.
  .catch(load);

function build(d) {
  const note = scopeNote();
  let h =
    `<div class="card-head"><h2>${window.escapeHtml(scopeName())}` +
    (note ? ` <span class="count">${window.escapeHtml(note)}</span>` : "") +
    "</h2></div>";

  if (!d.responses) {
    return (
      h +
      '<div class="empty-state"><div class="empty-mark" aria-hidden="true">◎</div>' +
      "<h2>Chưa có bài nào được chấm</h2>" +
      "<p>Thống kê xuất hiện khi lớp bắt đầu nộp bài.</p></div>"
    );
  }

  h += '<div class="stat-grid">';
  h += `<div class="stat"><b>${d.responses}</b><span>bài đã nộp</span></div>`;
  h += `<div class="stat"><b>${d.scored}</b><span>bài máy chấm được</span></div>`;
  h += `<div class="stat"><b>${d.speakers}</b><span>người nộp bài</span></div>`;
  h += `<div class="stat${d.waiting_for_review ? " attention" : ""}"><b>${d.waiting_for_review}</b>` +
    "<span>bài đang chờ duyệt</span></div>";
  h += `<div class="stat"><b>${d.teacher_verified}</b><span>bài đã xác nhận</span></div>`;
  h += "</div>";

  h += '<h2 style="margin-top:var(--sp-6)">Phân bố band</h2>';
  const bands = d.by_band || {};
  const total = Object.values(bands).reduce((a, b) => a + b, 0) || 1;
  // One A1–C2 scale, one colour per band: the same bars on every staff page.
  // Every band keeps its row, so an empty band reads as empty, not missing.
  const most = Math.max(1, ...BAND_ORDER.map((b) => bands[b] || 0));
  h += '<div class="band-bars">';
  for (const b of BAND_ORDER) {
    const n = bands[b] || 0;
    h +=
      `<div class="band-bar" data-band="${b}"><span class="band-chip">${b}</span>` +
      `<span class="band-bar-track"><span class="band-bar-fill" style="width:${((n / most) * 100).toFixed(1)}%"></span></span>` +
      `<span class="band-bar-n"><b>${n}</b><span>${Math.round((n / total) * 100)}%</span></span></div>`;
  }
  h += "</div>";
  return h;
}

// The page prints as it stands: the same numbers, read from the server when the
// page opened. The stamp says when, because paper outlives the screen.
const printButton = document.getElementById("print-stats");
const printStamp = document.getElementById("print-stamp");
if (printButton) {
  printButton.addEventListener("click", () => {
    if (printStamp) {
      printStamp.textContent = `SpeakUp, ${scopeName()}, số liệu lúc ${window.ui.localTime(new Date().toISOString())}`;
    }
    window.print();
  });
}
