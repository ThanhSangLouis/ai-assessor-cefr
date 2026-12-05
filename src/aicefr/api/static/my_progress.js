// Một người học nhìn kết quả của chính mình theo thời gian. FR-27.
//
// Cái khó của màn hình này không phải vẽ biểu đồ mà là KHÔNG nói quá.
// `ridge_resp_v2` có sai số cỡ nửa điểm trên chính tập kiểm định của nó, nên chênh lệch
// 0,2 điểm giữa hai bài nằm gọn trong sai số của dụng cụ đo. Một mũi tên đi lên
// vẽ trên chênh lệch đó là đang nói với sinh viên rằng họ tiến bộ, trong khi thứ
// duy nhất thay đổi là hôm ghi âm. Vì vậy ngưỡng để gọi là xu hướng do máy chủ
// tính từ chính RMSE của mô hình, và màn hình chỉ hiển thị lại.
//
// Điểm đã được giảng viên xác nhận và điểm máy ước lượng được vẽ khác nhau:
// gộp chung sẽ khiến một con số chưa ai kiểm tra trông như một kết luận.
const panel = document.getElementById("progress-panel");
const rowsCard = document.getElementById("progress-rows");
const stage = window.resultsStage;

const TREND_LABEL = {
  tang: { text: "Có dấu hiệu đi lên", kind: "up", icon: "trend" },
  giam: { text: "Có dấu hiệu đi xuống", kind: "down", icon: "arrow-down" },
  chua_ro: { text: "Chưa kết luận được", kind: "unclear", icon: "info" },
  chua_du_du_lieu: { text: "Chưa đủ dữ liệu", kind: "unclear", icon: "info" },
};

// A card that could not load: its heading stays, a panel says so and offers a reload.
function loadError(card, name, text, title) {
  const h2 = card.querySelector("h2");
  window.clearBusy(card);
  card.innerHTML =
    stage.title(name, text, h2 ? h2.id : "") +
    stage.state({
      kind: "error",
      title,
      body: "Kiểm tra kết nối rồi tải lại trang.",
      actions: '<button type="button" class="rs-ghost" data-reload>Tải lại</button>',
      compact: true,
    });
}
document.addEventListener("click", (e) => {
  if (e.target.closest("[data-reload]")) location.reload();
});

function shortDate(iso) {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso || "—";
  const two = (n) => String(n).padStart(2, "0");
  return `${two(d.getDate())}/${two(d.getMonth() + 1)} ${two(d.getHours())}:${two(d.getMinutes())}`;
}

// Task titles for the table: "P3" means nothing to a student. A failed call
// keeps the ids.
let titles = {};
const loadTitles = fetch("/api/v1/tasks")
  .then((r) => (r.ok ? r.json() : []))
  .then((rows) => {
    (rows || []).forEach((t) => {
      titles[t.task_id] = t.title;
    });
  })
  .catch(() => {});

const progressDone = Promise.all([
  fetch("/api/v1/me/progress").then((r) => (window.redirectToLoginIfExpired(r) ? null : r.json())),
  loadTitles,
])
  .then(([d]) => {
    if (d === null) return;
    window.clearBusy(panel);
    panel.innerHTML = build(d);
    paintRows(d.results || []);
    paintHabits(d.habits || []);
    report.progress = d;
    paintReport();
  })
  .catch(() => loadError(panel, "trend", "Kết quả theo thời gian", "Chưa tải được kết quả"));

const PLACE = { low: "đầu", mid: "giữa", high: "cuối" };
// "3,62 · B1 cuối": the score, the band and the third of it the result sits in (D078).
function bandLabel(r) {
  const p = r.band_position;
  const score = r.overall_0_6 == null ? "" : `${r.overall_0_6.toFixed(2)} · `;
  return `${score}${r.overall_band || "—"}${p ? ` ${PLACE[p.part]}` : ""}`;
}

function build(d) {
  const rows = d.results || [];
  const head = stage.title("trend", "Kết quả theo thời gian", "progress-h");
  if (!rows.length) {
    return (
      head +
      stage.state({
        title: "Chưa có bài nào được chấm",
        body:
          "Sau khi bạn nộp vài bài, màn hình này sẽ vẽ lại kết quả theo thời gian " +
          "để bạn tự thấy mình đang ở đâu.",
        actions: '<a class="rs-primary" href="/">Nộp bài đầu tiên</a>',
      })
    );
  }

  const t = d.trend || {};
  const label = TREND_LABEL[t.direction] || TREND_LABEL.chua_du_du_lieu;
  const last = rows[rows.length - 1];
  const metric = (icon, value, text) =>
    `<div class="rs-metric">${window.ui.icon(icon)}<div><b>${value}</b><span>${text}</span></div></div>`;

  let h = head + '<div class="rs-metrics">';
  h += metric("file-check", rows.length, "Bài đã có điểm");
  h += metric("check-circle", Number(d.verified_count) || 0, "Giảng viên đã xác nhận");
  h += metric(
    "star",
    stage.score(last.overall_0_6),
    `Điểm gần nhất · ${window.escapeHtml(last.overall_band || "—")}` +
      `${last.band_position ? ` ${PLACE[last.band_position.part]}` : ""}`
  );
  h += "</div>";

  h +=
    '<p class="rs-legend"><span class="rs-legend-verified">● Giảng viên đã xác nhận</span>' +
    '<span class="rs-legend-estimate">○ Máy ước lượng</span></p>';
  h += chart(rows, d.band_thresholds || {});
  h +=
    `<div class="rs-notice ${label.kind}">${window.ui.icon(label.icon)}` +
    `<div><b>${label.text}</b><br>${window.escapeHtml(t.note || "")}</div></div>`;
  h +=
    `<p class="rs-muted">${window.escapeHtml(d.note || "")} Mọi điểm ở đây là ước lượng` +
    " phục vụ luyện tập, không phải chứng chỉ CEFR.</p>";
  return h;
}

// "Từng bài": every scored result, newest first, in the rows of the responses tab.
function paintRows(rows) {
  if (!rowsCard || !rows.length) return;
  document.getElementById("progress-rows-body").innerHTML =
    stage.tableHead() +
    [...rows]
      .reverse()
      .map((r) =>
        stage.row(r, {
          title: titles[r.task_id] || r.task_id,
          when: shortDate(r.created_at),
          bandText: `${r.overall_band || "—"}${r.band_position ? ` ${PLACE[r.band_position.part]}` : ""}`,
        })
      )
      .join("");
  rowsCard.hidden = false;
}

// Một biểu đồ SVG viết tay, không kéo thư viện: cả trang chỉ cần đúng một
// đường gấp khúc, và một thư viện vẽ biểu đồ sẽ nặng hơn toàn bộ phần còn lại
// của giao diện. Trục y luôn phủ hết thang 0-6 thay vì co theo dữ liệu — co
// trục là cách dễ nhất để biến dao động 0,2 điểm thành một ngọn núi. D078: bên
// phải ghi band, vạch đứt là ranh giới giữa hai band.
const Y_MIN = 0;
const Y_MAX = 6;
const BANDS = ["A1", "A2", "B1", "B2", "C1", "C2"];
const EDGES = ["A1_A2", "A2_B1", "B1_B2", "B2_C1", "C1_C2"];

function chart(rows, limits) {
  // A phone draws a narrower picture, so the scale does not squash it flat (SCRUM-156).
  const W = window.innerWidth <= 900 ? 360 : 720;
  const H = 240;
  const PAD_L = 34;
  const PAD_R = 30;
  const PAD_T = 14;
  const PAD_B = 28;
  const innerW = W - PAD_L - PAD_R;
  const innerH = H - PAD_T - PAD_B;

  const x = (i) => PAD_L + (rows.length === 1 ? innerW / 2 : (i / (rows.length - 1)) * innerW);
  const y = (v) => PAD_T + innerH - ((v - Y_MIN) / (Y_MAX - Y_MIN)) * innerH;

  const edges = [Y_MIN, ...EDGES.map((k, i) => Number(limits[k] ?? i + 1.75)), Y_MAX];
  let g = "";
  for (let v = Y_MIN; v <= Y_MAX; v += 1) {
    g += `<line class="grid" x1="${PAD_L}" y1="${y(v)}" x2="${W - PAD_R}" y2="${y(v)}"></line>`;
    g += `<text class="axis-label" x="4" y="${y(v) + 4}">${v}</text>`;
  }
  BANDS.forEach((b, i) => {
    if (i) g += `<line class="grid band-edge" x1="${PAD_L}" y1="${y(edges[i]).toFixed(1)}" x2="${W - PAD_R}" y2="${y(edges[i]).toFixed(1)}"></line>`;
    g += `<text class="axis-label" x="${W - 4}" text-anchor="end" y="${(y((edges[i] + edges[i + 1]) / 2) + 4).toFixed(1)}">${b}</text>`;
  });

  const path = rows.map((r, i) => `${i ? "L" : "M"}${x(i).toFixed(1)},${y(r.overall_0_6).toFixed(1)}`).join(" ");
  let dots = "";
  rows.forEach((r, i) => {
    dots +=
      `<circle class="dot${r.teacher_verified ? " verified" : ""}" cx="${x(i).toFixed(1)}"` +
      ` cy="${y(r.overall_0_6).toFixed(1)}" r="4.5"><title>` +
      `${window.escapeHtml(shortDate(r.created_at))} · ${window.escapeHtml(bandLabel(r))}</title></circle>`;
  });

  // Nhãn hai đầu trục hoành. Vẽ đủ mọi mốc thời gian sẽ chồng chữ lên nhau khi
  // có hai chục bài; hai đầu là đủ để đọc được chiều của biểu đồ.
  const ends =
    `<text class="axis-label" x="${PAD_L}" y="${H - 8}">${window.escapeHtml(
      shortDate(rows[0].created_at)
    )}</text>` +
    `<text class="axis-label" x="${W - PAD_R}" y="${H - 8}" text-anchor="end">${window.escapeHtml(
      shortDate(rows[rows.length - 1].created_at)
    )}</text>`;

  return (
    `<svg class="trend-chart" viewBox="0 0 ${W} ${H}" role="img"` +
    ` aria-label="Biểu đồ điểm ${rows.length} bài nói theo thời gian, thang 0 đến 6, band A1 đến C2.` +
    ` Bài gần nhất ${window.escapeHtml(bandLabel(rows[rows.length - 1]))}.">` +
    `${g}<path class="line" d="${path}"></path>${dots}${ends}</svg>`
  );
}

// ---------------------------------------------------------------- habits (D070)
// One small chart per habit, its own scale, the better direction named. The
// movement (first third against last third of the assessments) is the
// server's; from three assessments on, and called a direction, not progress.
function habitChart(h) {
  const W = 480;
  const H = 170;
  const PAD_L = 12;
  const PAD_R = 12;
  const PAD_T = 22;
  const PAD_B = 30;
  const pts = h.points;
  const values = pts.map((p) => p.value);
  let lo = Math.min(...values);
  let hi = Math.max(...values);
  if (hi - lo < 1e-9) {
    lo -= 1;
    hi += 1;
  }
  const innerW = W - PAD_L - PAD_R;
  const innerH = H - PAD_T - PAD_B;
  const x = (i) => PAD_L + (pts.length === 1 ? innerW / 2 : (i / (pts.length - 1)) * innerW);
  const y = (v) => PAD_T + innerH - ((v - lo) / (hi - lo)) * innerH;
  const path = pts.map((p, i) => `${i ? "L" : "M"}${x(i).toFixed(1)},${y(p.value).toFixed(1)}`).join(" ");
  let grid = "";
  for (const f of [0, 0.5, 1]) {
    const gy = (PAD_T + innerH * f).toFixed(1);
    grid += `<line class="grid" x1="${PAD_L}" y1="${gy}" x2="${W - PAD_R}" y2="${gy}"></line>`;
  }
  const dots = pts
    .map(
      (p, i) =>
        `<circle class="dot" cx="${x(i).toFixed(1)}" cy="${y(p.value).toFixed(1)}" r="4">` +
        `<title>${window.escapeHtml(shortDate(p.at))} · ${p.value} ${window.escapeHtml(h.unit)}</title></circle>`
    )
    .join("");
  // "Bài 1 … Bài n" under the points; with many points only some of them.
  const step = Math.ceil(pts.length / 8);
  const ticks = pts
    .map((p, i) =>
      i % step && i !== pts.length - 1
        ? ""
        : `<text class="axis-label" x="${x(i).toFixed(1)}" y="${H - 8}" text-anchor="middle">Bài ${i + 1}</text>`
    )
    .join("");
  const first = pts[0];
  const last = pts[pts.length - 1];
  const ends =
    `<text class="axis-label" x="${x(0).toFixed(1)}" y="${(y(first.value) - 9).toFixed(1)}"` +
    ` text-anchor="${pts.length === 1 ? "middle" : "start"}">${first.value}</text>` +
    (pts.length > 1
      ? `<text class="axis-label" x="${x(pts.length - 1).toFixed(1)}" y="${(y(last.value) - 9).toFixed(1)}" text-anchor="end">${last.value}</text>`
      : "");
  return (
    `<svg class="trend-chart habit-chart" viewBox="0 0 ${W} ${H}" role="img"` +
    ` aria-label="${window.escapeHtml(h.label)} qua ${pts.length} bài, bài gần nhất ${last.value} ${window.escapeHtml(h.unit)}.">` +
    `${grid}<path class="line" d="${path}"></path>${dots}${ticks}${ends}</svg>`
  );
}

function habitMovement(h) {
  const m = h.movement;
  if (!m) return '<p class="rs-muted rs-habit-note">Cần ít nhất 3 bài đánh giá để thấy hướng đi.</p>';
  const n = (v) => String(v).replace(".", ",");
  const went = m.delta > 0 ? "Tăng" : m.delta < 0 ? "Giảm" : "Giữ nguyên";
  const [dir, chip] = m.toward_better
    ? ["up", "Đúng hướng"]
    : m.delta === 0
      ? ["flat", "Chưa đổi"]
      : ["down", "Ngược hướng"];
  return (
    `<p class="rs-habit-move" data-direction="${dir}"><span>${chip}</span> ${went} từ ${n(m.first)} đến ${n(m.last)}` +
    ` ${window.escapeHtml(h.unit)}<small>TB ${m.n} bài đầu so với ${m.n} bài gần nhất</small></p>`
  );
}

function paintHabits(habits) {
  const card = document.getElementById("habits");
  const shown = habits.filter((h) => h.points.length);
  if (!card || !shown.length) return;
  document.getElementById("habits-body").innerHTML = shown
    .map((h) => {
      const last = h.points[h.points.length - 1].value;
      return (
        '<figure class="rs-habit">' +
        `<figcaption><span>${window.escapeHtml(h.label)}<small>${window.escapeHtml(h.unit)}</small></span>` +
        `<strong>${String(last).replace(".", ",")}</strong></figcaption>` +
        `<p class="rs-habit-direction">${h.better === "up" ? "Cao hơn là tốt" : "Thấp hơn là tốt"}</p>` +
        habitChart(h) +
        habitMovement(h) +
        "</figure>"
      );
    })
    .join("");
  card.hidden = false;
}

const printButton = document.getElementById("print-progress");
if (printButton) printButton.addEventListener("click", () => window.print());

// Achievements (D032): effort, not scores. Each tile says what was done and
// how far the next step is; a tile reached since the last visit is marked
// "Mới" once, then marked seen. Nobody else can read this list.
const achPanel = document.getElementById("achievements");

function dayOf(iso) {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso || "—";
  const two = (n) => String(n).padStart(2, "0");
  return `${two(d.getDate())}/${two(d.getMonth() + 1)}/${d.getFullYear()}`;
}

// The 17 pictures of the approved atlas (art/results/achievements-v4.webp),
// 5 per row, in the order of practice/achievements.py's CATALOG. A code the
// atlas does not know yet falls back to its icon.
const ATLAS = [
  "streak_3", "streak_7", "streak_30", "goal_1", "goal_10",
  "comeback", "take_1", "minutes_10", "minutes_60", "lesson_1",
  "lesson_10", "unit_1", "free_1", "retry_1", "review_10",
  "assessment_1", "assessment_5",
];

function medalArt(a) {
  const i = ATLAS.indexOf(a.code);
  if (i < 0) return `<span class="rs-medal-art rs-medal-icon" aria-hidden="true">${window.ui.icon(a.icon)}</span>`;
  const pos = `${(i % 5) * 25}% ${((Math.floor(i / 5) * 100) / 3).toFixed(3)}%`;
  return `<span class="rs-medal-art" aria-hidden="true" style="background-position:${pos}"></span>`;
}

function achievementTile(a) {
  const value = Number(a.value) || 0;
  const target = Math.max(1, Number(a.target) || 1);
  const state = a.unlocked
    ? `<small class="rs-earned">${window.ui.icon("check-circle")}<span class="visually-hidden">Đạt ngày </span>` +
      `${window.escapeHtml(dayOf(a.unlocked_at))}</small>`
    : `<div class="rs-bar" role="progressbar" aria-label="Tiến độ: ${window.escapeHtml(a.title)}"` +
      ` aria-valuemin="0" aria-valuemax="${target}" aria-valuenow="${value}">` +
      `<span style="width:${Math.min(100, Math.round((value / target) * 100))}%"></span></div>` +
      `<small>${value}/${target} ${window.escapeHtml(a.unit)} · chưa đạt</small>`;
  return (
    `<li class="rs-medal ${a.unlocked ? "earned" : "locked"}">` +
    medalArt(a) +
    "<div>" +
    `<b>${window.escapeHtml(a.title)}</b>` +
    `<span class="rs-medal-desc">${window.escapeHtml(a.description)}</span>` +
    state +
    "</div></li>"
  );
}

function achievementList(d) {
  const byGroup = {};
  for (const item of d.items) (byGroup[item.group] = byGroup[item.group] || []).push(item);
  let h =
    stage.title("trophy", "Thành tựu", "ach-title") +
    '<div class="rs-ach-summary"><p>Ghi nhận công sức luyện tập: thời gian nói, số ngày, bài đã xong, ' +
    "những lần thử lại. Không dựa vào điểm, không so với ai và chỉ bạn thấy; đã đạt thì giữ mãi.</p>" +
    `<strong>${Number(d.unlocked)}<span>/${Number(d.total)} đã đạt</span></strong></div>`;
  for (const g of d.groups) {
    const items = byGroup[g.key] || [];
    if (!items.length) continue;
    h += `<div class="rs-ach-group"><h3>${window.escapeHtml(g.name)}</h3>`;
    h += `<ul class="rs-medals">${items.map(achievementTile).join("")}</ul></div>`;
  }
  return h;
}

const achievementsDone = fetch("/api/v1/me/achievements")
  .then((r) => {
    if (window.redirectToLoginIfExpired(r)) return null;
    if (!r.ok) throw new Error(String(r.status));
    return r.json();
  })
  .then((d) => {
    if (!d) return;
    window.clearBusy(achPanel);
    achPanel.innerHTML = achievementList(d);
    report.achievements = d;
    paintReport();
  })
  .catch(() => loadError(achPanel, "trophy", "Thành tựu", "Chưa tải được thành tựu"));

// D039: pronunciation patterns from the learner's own lesson steps.
const pronPanel = document.getElementById("pronunciation");
const pronBody = document.getElementById("pronunciation-body");
fetch("/api/v1/me/pronunciation")
  .then((r) => (window.redirectToLoginIfExpired(r) ? null : r.ok ? r.json() : Promise.reject(r.status)))
  .then((d) => {
    if (!d) return;
    window.clearBusy(pronPanel);
    pronBody.innerHTML = window.ui.pronunciationList(d, { lessonLinks: true });
    report.pronunciation = d;
    paintReport();
  })
  .catch(() => loadError(pronPanel, "volume", "Phát âm cần chú ý", "Chưa tải được phần phát âm"));

// D089: words said again from a recording, not yet clear twice in a row.
fetch("/api/v1/learn/drill")
  .then((r) => (r.ok ? r.json() : null))
  .then((d) => {
    if (d) {
      report.drills = d;
      paintReport();
    }
    if (!d || !d.practised) return;
    const esc = window.escapeHtml;
    const rows = d.open
      .map(
        (w) =>
          '<div class="rs-word"><div class="rs-word-context">' +
          `<a href="/responses/${encodeURIComponent(w.response_id)}/drill" lang="en">${esc(w.word)}</a>` +
          `<small lang="en">${esc(w.phrase)}</small></div>` +
          `<span>${window.ui.icon(w.streak ? "clock" : "refresh")}${w.streak}/${d.pass_streak} lượt rõ liên tiếp</span></div>`,
      )
      .join("");
    // D090: three words or more still open can be read in a passage around them.
    const distinct = new Set(d.open.map((w) => w.word)).size;
    const read =
      distinct >= 3 ? '<a class="rs-detail-action" href="/practice/passage">Đọc đoạn văn có các từ này</a>' : "";
    document.getElementById("drill-words-body").innerHTML = rows
      ? `<p class="rs-muted">Đã luyện lại ${d.practised} từ · ${d.passed} từ máy đã nghe rõ</p>` +
        `<div class="rs-words">${rows}</div>${read}`
      : stage.state({
          kind: "success",
          title: "Đã luyện hết từ đang dở",
          body: `Đã luyện lại ${d.practised} từ; ${d.passed} từ máy đã nghe rõ.`,
          compact: true,
        });
    document.getElementById("drill-words-card").hidden = false;
  })
  .catch(() => {});

// Arriving at #achievements from the practice page: the browser jumped to the
// section before the panel above it had grown, so jump again once both are drawn.
Promise.allSettled([progressDone, achievementsDone]).then(() => {
  if (location.hash === "#achievements") achPanel.scrollIntoView({ block: "start" });
});

// D056: what I said when listening back, newest last, linked to the report.
(async function replayNotes() {
  const r = await fetch("/api/v1/me/replay-labels");
  if (!r.ok) return;
  const notes = await r.json();
  if (!notes.length) return;
  const mmss = window.ui.mmss;
  document.getElementById("replay-notes-body").innerHTML = `<ul class="rs-notes">${notes
    .map(
      (n) =>
        `<li class="rs-note"><a href="/responses/${encodeURIComponent(n.response_id)}">${window.ui.icon("headphones")}` +
        `${new Date(n.created_at).toLocaleDateString("vi-VN")} · đoạn ${mmss(n.start_s)}–${mmss(n.end_s)}</a>` +
        `<p>${window.escapeHtml(n.answer)}</p>` +
        (n.intended
          ? `<blockquote><small>Bạn định nói</small>“${window.escapeHtml(n.intended)}”</blockquote>`
          : "") +
        "</li>",
    )
    .join("")}</ul>`;
  document.getElementById("replay-notes").hidden = false;
})();

// ---------------------------------------------------------------- printed report
// What "In báo cáo" (and Ctrl+P) prints: not the screen, but one page a learner
// or their teacher reads in a minute -- where the learner is, whether it is
// moving, and what to practise next. Built from what this page already loaded;
// style.css hides everything else on paper.
const report = {};
const reportEl = document.getElementById("print-report");
const comma = (v) => String(v).replace(".", ",");
const score = (v) => (v == null ? "—" : comma(Number(v).toFixed(2)));

function reportSummary(d) {
  const rows = d.results || [];
  if (!rows.length) {
    return (
      '<p class="pr-empty">Chưa có bài đánh giá nào được chấm. Nộp bài ở mục <b>Nộp bài</b>; ' +
      "sau vài bài, báo cáo này cho thấy bạn đang ở band nào và có tiến bộ hay không.</p>"
    );
  }
  const first = rows[0];
  const last = rows[rows.length - 1];
  const t = d.trend || {};
  const label = (TREND_LABEL[t.direction] || TREND_LABEL.chua_du_du_lieu).text;
  const where = last.band_position ? `, ${PLACE[last.band_position.part]} band` : "";
  const change = last.overall_0_6 - first.overall_0_6;
  const cell = (k, v, note) =>
    `<div><dt>${k}</dt><dd>${v}</dd>${note ? `<p>${note}</p>` : ""}</div>`;
  let h = '<dl class="pr-facts">';
  h += cell("Band gần nhất", window.escapeHtml(last.overall_band || "—"), `${score(last.overall_0_6)} điểm${where}`);
  h += cell(
    "So với bài đầu",
    rows.length > 1 ? `${change >= 0 ? "+" : "−"}${score(Math.abs(change))}` : "—",
    rows.length > 1
      ? `${window.escapeHtml(first.overall_band || "—")} ${score(first.overall_0_6)} → ${window.escapeHtml(last.overall_band || "—")} ${score(last.overall_0_6)}`
      : "mới có một bài"
  );
  h += cell("Xu hướng", label, window.escapeHtml(t.note || ""));
  h += cell("Giảng viên xác nhận", `${d.verified_count || 0}/${rows.length}`, "bài; còn lại là điểm máy");
  h += "</dl>";
  h += chart(rows, d.band_thresholds || {});
  h += '<table class="pr-table"><thead><tr><th>Ngày</th><th>Đề</th><th>Điểm · band</th><th>Giảng viên</th></tr></thead><tbody>';
  for (const r of [...rows].reverse()) {
    h +=
      `<tr><td>${window.escapeHtml(dayOf(r.created_at))}</td>` +
      `<td>${window.escapeHtml(titles[r.task_id] || r.task_id)}</td>` +
      `<td>${score(r.overall_0_6)} · ${window.escapeHtml(r.overall_band || "—")}` +
      `${r.band_position ? ` ${PLACE[r.band_position.part]}` : ""}</td>` +
      `<td>${r.teacher_verified ? "Đã xác nhận" : "—"}</td></tr>`;
  }
  return h + "</tbody></table>";
}

// What to practise next, from the three places the page knows it: words not
// yet clear, the pronunciation patterns missed most, habits going the wrong way.
function reportNext() {
  const items = [];
  const open = [...new Set(((report.drills || {}).open || []).map((w) => w.word))];
  if (open.length) {
    items.push(
      `<b>Nói lại cho rõ ${open.length} từ:</b> <span lang="en">${open.map(window.escapeHtml).join(", ")}</span>. ` +
        "Mục Tiến độ → Từ cần luyện" + (open.length >= 3 ? ", hoặc đọc đoạn văn có các từ này." : ".")
    );
  }
  const weak = ((report.pronunciation || {}).patterns || [])
    .filter((p) => p.enough && p.rate != null && p.rate >= 0.3)
    .sort((a, b) => b.rate - a.rate)
    .slice(0, 2);
  for (const p of weak) {
    items.push(
      `<b>${window.escapeHtml(p.name)}:</b> máy nghe sai ${p.errors}/${p.opportunities} lần (${Math.round(p.rate * 100)}%). ` +
        window.escapeHtml(p.tip || "")
    );
  }
  for (const h of ((report.progress || {}).habits || [])) {
    const m = h.movement;
    if (!m || m.toward_better || m.delta === 0) continue;
    items.push(
      `<b>${window.escapeHtml(h.label)}:</b> ${m.delta > 0 ? "tăng" : "giảm"} từ ${comma(m.first)}` +
        ` ${m.delta > 0 ? "lên" : "xuống"} ${comma(m.last)} ` +
        `${window.escapeHtml(h.unit)}, trong khi ${h.better === "up" ? "cao hơn" : "thấp hơn"} mới là tốt.`
    );
  }
  if (!items.length) {
    return '<p class="pr-empty">Chưa thấy điều gì cần chú ý thêm. Tiếp tục nộp bài và luyện để có thêm dữ liệu.</p>';
  }
  return `<ol class="pr-next">${items.map((i) => `<li>${i}</li>`).join("")}</ol>`;
}

function reportAchievements(d) {
  const got = (d.items || []).filter((i) => i.unlocked);
  if (!got.length) return `<p class="pr-empty">Chưa đạt thành tựu nào (0/${Number(d.total) || 0}).</p>`;
  return (
    `<p>Đã đạt ${got.length}/${Number(d.total)}: ` +
    got.map((i) => `${window.escapeHtml(i.title)} (${window.escapeHtml(dayOf(i.unlocked_at))})`).join("; ") +
    ".</p>"
  );
}

function paintReport() {
  if (!reportEl || !report.progress) return;
  const rows = report.progress.results || [];
  const span = rows.length
    ? ` · ${rows.length} bài có điểm, ${dayOf(rows[0].created_at)}–${dayOf(rows[rows.length - 1].created_at)}`
    : "";
  let h =
    '<header class="pr-head"><p class="pr-brand">SpeakUp · Báo cáo tiến độ</p>' +
    `<h1>${window.escapeHtml(reportEl.dataset.name || "")}</h1>` +
    `<p class="pr-meta">In ngày ${window.escapeHtml(dayOf(new Date().toISOString()))}${window.escapeHtml(span)}</p></header>`;
  h += `<section><h2>Kết quả</h2>${reportSummary(report.progress)}</section>`;
  h += `<section><h2>Cần luyện tiếp</h2>${reportNext()}</section>`;
  if (report.achievements) h += `<section><h2>Thành tựu</h2>${reportAchievements(report.achievements)}</section>`;
  h +=
    '<p class="pr-foot">Điểm là ước lượng của máy để luyện tập, không phải chứng chỉ CEFR. ' +
    "Chênh lệch nhỏ giữa hai bài nằm trong sai số đo; giảng viên quyết định cuối cùng.</p>";
  reportEl.innerHTML = h;
}
