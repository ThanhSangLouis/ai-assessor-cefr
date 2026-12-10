// Review queue screen. See docs/sdd/SPEC_WEB.md sections M5 and M6.
//
// Every value below comes from another user: a student chooses their own
// name, and it lands on a teacher's screen. Without escaping, a name
// like `<svg onload=...>` runs script in the teacher's session, with the
// teacher's cookie, and can read every recording and change every score.
//
// Four columns rather than nine: the queue only ever holds responses waiting
// for review, so a status column said the same thing on every row, and the
// action a teacher came for sat in the ninth column, off the edge of a laptop
// screen. "Duyệt bài tiếp theo" opens the oldest response nobody holds.
const escapeHtml = window.escapeHtml;
const listEl = document.getElementById("ds");
const filtersEl = document.getElementById("filters");
const reasonFilterEl = document.getElementById("filter-reason");
const periodEl = document.getElementById("period");
const rangeEl = document.getElementById("range-label");
const customEl = document.getElementById("custom-range");
const fromEl = document.getElementById("range-from");
const toEl = document.getElementById("range-to");
const outsideEl = document.getElementById("outside-note");
const filterCountEl = document.getElementById("filter-count");
const queueCountEl = document.getElementById("queue-count");
const nextEl = document.getElementById("next-review");
const classFilterEl = document.getElementById("filter-class");
const classBoxEl = document.getElementById("class-filter");
const isAdmin = document.getElementById("queue-tools").dataset.role === "admin";

// SCRUM-182: the page asks for the oldest PAGE responses; the server says how
// many wait in all, so a longer queue is told as one.
const PAGE = 200;
let classes = []; // the classes this account reviews
let total = 0; // responses waiting, of which `rows` are the oldest

// The review page of a response, keeping the class picked: "next" stays in it.
function reviewHref(responseId) {
  const picked = classFilterEl.value;
  return `/teach/review/${encodeURIComponent(responseId)}` + (picked ? `?class=${encodeURIComponent(picked)}` : "");
}

let rows = [];
let titles = {};
let bands = {};
// The calendar is the default; the choice is kept per browser. "week" is the
// name an earlier version stored for it.
let view = "calendar";
// SCRUM-172: which days are on screen. `anchor` is the last day of a day or a
// week, and any day of the month shown.
let period = "week";
let anchor = startOfDay(Date.now());
try {
  view = localStorage.getItem("su-queue-view") === "table" ? "table" : "calendar";
  const kept = localStorage.getItem("su-queue-period");
  if (["day", "week", "month", "custom"].includes(kept)) period = kept;
} catch (err) {
  /* no storage: the defaults */
}

// AC-09.2 again: a rejected or failed response shows no score and no band.
const NO_SCORE_STATUSES = ["REJECTED", "FAILED"];

function resultCell(r) {
  if (NO_SCORE_STATUSES.includes(r.status)) return '<span class="muted">Không áp dụng</span>';
  if (r.overall_score == null) return '<span class="muted">Máy chưa chấm</span>';
  return (
    (r.overall_band ? `<span class="band-chip" data-band="${escapeHtml(r.overall_band)}">${escapeHtml(r.overall_band)}</span> ` : "<b>—</b> ") +
    `<span class="muted">${Number(r.overall_score).toFixed(2)}</span>`
  );
}

// How long a response has waited, the number a queue is judged by.
function waited(iso) {
  const ms = Date.now() - new Date(iso).getTime();
  if (!Number.isFinite(ms)) return "";
  const hours = Math.floor(ms / 3600000);
  if (hours < 1) return "vừa nộp";
  if (hours < 24) return `chờ ${hours} giờ`;
  return `chờ ${Math.floor(hours / 24)} ngày`;
}

function reasonCell(r) {
  if (r.reasons === undefined) return '<span class="muted">đang tải…</span>';
  if (!r.reasons || !r.reasons.length) return '<span class="muted">—</span>';
  return r.reasons
    .map((c) => `<span class="badge">${escapeHtml(window.ui.reasonName(c))}</span>`)
    .join(" ");
}

function actionCell(r) {
  const href = reviewHref(r.response_id);
  if (r.locked_by) {
    return (
      `<a class="button small secondary" href="${href}">Xem</a>` +
      `<span class="muted lock-note">Đang được ${escapeHtml(r.locked_by)} duyệt</span>`
    );
  }
  return `<a class="button small" href="${href}">Duyệt</a>`;
}

function renderRows(visible) {
  if (!visible.length) {
    return (
      '<div class="empty-state"><div class="empty-mark" aria-hidden="true">⌕</div>' +
      "<h2>Không có bài nào khớp bộ lọc</h2>" +
      "<p>Chọn khoảng ngày khác hoặc bỏ bộ lọc lý do gắn cờ để thấy thêm bài.</p>" +
      '<div class="button-row">' +
      '<button type="button" class="secondary" id="reset-filters">Bỏ mọi bộ lọc</button>' +
      "</div></div>"
    );
  }
  let h =
    '<table class="queue-table"><thead><tr><th>Bài nộp</th><th>Máy chấm</th>' +
    "<th>Lý do gắn cờ</th><th>Xử lý</th></tr></thead><tbody>";
  visible.forEach((r) => {
    const title = escapeHtml(titles[r.task_id] || "Đề");
    h +=
      `<tr${r.locked_by ? ' class="is-locked"' : ""}>` +
      `<td><b>${r.student_name ? escapeHtml(r.student_name) : "Học viên"}</b>` +
      `<span class="cell-sub">${title}</span>` +
      `<span class="cell-sub">${window.ui.facts([
        `<span title="${escapeHtml(window.ui.localTime(r.created_at))}">${waited(r.created_at)}</span>`,
        `<a class="open-link" href="/responses/${encodeURIComponent(r.response_id)}">Xem báo cáo${window.ui.icon("chevron-right")}</a>`,
      ])}</span></td>` +
      `<td>${resultCell(r)}</td>` +
      `<td>${reasonCell(r)}</td>` +
      `<td class="action-cell">${actionCell(r)}</td></tr>`;
  });
  return h + "</tbody></table>";
}

// ---------------------------------------------------------------- the calendar
// Staff work laid out like the faculty timetable: days as columns, the hours
// of the day ruled down the side, every waiting response a block in its
// prompt's band colour, placed when it arrived and as tall as the recording is
// long. Being reviewed by someone is a dashed outline, waiting over three days
// is hatched: the state is in the form, not only the colour. A month, or a
// custom range over a week, is a grid of days with a count each.
const DAY_MS = 86400000;
const FIRST_HOUR = 6;
const HOURS = 18; // 06:00 to 24:00
const HOUR_PX = () => (window.matchMedia("(max-width: 720px)").matches ? 22 : 26);
const WEEKDAYS = ["CN", "T2", "T3", "T4", "T5", "T6", "T7"];
const PERIOD_UNIT = { day: "ngày", week: "tuần", month: "tháng" };

function startOfDay(d) {
  const x = new Date(d);
  x.setHours(0, 0, 0, 0);
  return x;
}

// A date input's value, in local time (toISOString would shift the day).
function isoDay(d) {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

function dayMonth(d) {
  return `${d.getDate()}/${d.getMonth() + 1}`;
}

// The days on screen, first and last, both at midnight.
function range() {
  if (period === "day") return [anchor, anchor];
  if (period === "month") {
    return [new Date(anchor.getFullYear(), anchor.getMonth(), 1), new Date(anchor.getFullYear(), anchor.getMonth() + 1, 0)];
  }
  if (period === "custom") {
    const a = fromEl.value ? startOfDay(new Date(`${fromEl.value}T00:00`)) : anchor;
    const b = toEl.value ? startOfDay(new Date(`${toEl.value}T00:00`)) : anchor;
    return a <= b ? [a, b] : [b, a];
  }
  return [new Date(anchor.getFullYear(), anchor.getMonth(), anchor.getDate() - 6), anchor];
}

function daysOf([first, last]) {
  const out = [];
  for (let d = new Date(first); d <= last; d = new Date(d.getFullYear(), d.getMonth(), d.getDate() + 1)) out.push(d);
  return out;
}

function inRange(r, [first, last]) {
  const at = startOfDay(new Date(r.created_at)).getTime();
  return at >= first.getTime() && at <= last.getTime();
}

function rangeLabel([first, last]) {
  const today = startOfDay(Date.now()).getTime();
  if (period === "day") {
    return `${first.getTime() === today ? "Hôm nay, " : ""}${WEEKDAYS[first.getDay()]} ${dayMonth(first)}/${first.getFullYear()}`;
  }
  if (period === "month") return `Tháng ${first.getMonth() + 1}/${first.getFullYear()}`;
  return `${dayMonth(first)} – ${dayMonth(last)}/${last.getFullYear()}`;
}

function bandOf(r) {
  return bands[r.task_id] || r.overall_band || "";
}

function blockHtml(r, top, height, now) {
  const band = bandOf(r);
  const late = now - new Date(r.created_at).getTime() > 3 * DAY_MS;
  const cls = ["tt-block", r.locked_by ? "is-held" : "", late ? "is-late" : ""].join(" ").trim();
  const who = r.student_name ? escapeHtml(r.student_name) : "Học viên";
  // Round the whole first, so 59.6 s reads 1:00, not 0:60.
  const secs = r.duration_s ? Math.round(r.duration_s) : 0;
  const len = secs ? `${Math.floor(secs / 60)}:${String(secs % 60).padStart(2, "0")}` : "";
  const first = (r.reasons || [])[0];
  const lines = [
    `<b>${who}</b>`,
    `<span>${escapeHtml(titles[r.task_id] || (band ? `Đề ${band}` : "Đề"))}${len ? `<small class="tt-len">${len}</small>` : ""}</span>`,
    r.locked_by
      ? `<span>${escapeHtml(r.locked_by)} đang duyệt</span>`
      : first
        ? `<span>${escapeHtml(window.ui.reasonName(first))}</span>`
        : "",
  ].join("");
  const label = `${who}, ${titles[r.task_id] || "đề"}, ${waited(r.created_at)}${r.locked_by ? `, ${r.locked_by} đang duyệt` : ""}`;
  return (
    `<a class="${cls}" data-band="${escapeHtml(band)}" href="${reviewHref(r.response_id)}"` +
    ` style="top:${top}px;height:${height}px" aria-label="${escapeHtml(label)}">${lines}</a>`
  );
}

function legend(visible) {
  const used = Array.from(new Set(visible.map(bandOf).filter(Boolean))).sort();
  const held = visible.some((r) => r.locked_by);
  return (
    '<div class="tt-legend">' +
    used.map((b) => `<span class="band-chip" data-band="${escapeHtml(b)}">${escapeHtml(b)}</span>`).join("") +
    '<span class="tt-forms"><span><i class="tt-key is-late"></i>chờ quá 3 ngày</span>' +
    (held ? '<span><i class="tt-key is-held"></i>đang có giảng viên duyệt</span>' : "") +
    "</span></div>"
  );
}

// Up to a week: one column a day, a block at the hour the response arrived.
function renderColumns(visible, days) {
  const now = Date.now();
  const today = startOfDay(now);
  const hour = HOUR_PX();
  const sheetH = HOURS * hour;
  let tallest = sheetH;
  // Blocks are placed by arrival time and pushed down when they would overlap.
  const bodies = days.map((d) => {
    const items = visible
      .filter((r) => startOfDay(new Date(r.created_at)).getTime() === d.getTime())
      .sort((a, b) => new Date(a.created_at) - new Date(b.created_at));
    let floor = 4;
    return items
      .map((r) => {
        const at = new Date(r.created_at);
        const h = Math.min(Math.max(40, 16 + (r.duration_s || 30) * 1.1), 150);
        const want = ((at.getHours() + at.getMinutes() / 60 - FIRST_HOUR) / HOURS) * sheetH;
        const top = Math.max(Math.round(want), floor);
        floor = top + h + 4;
        tallest = Math.max(tallest, floor + 4);
        return blockHtml(r, top, h, now);
      })
      .join("");
  });
  const heads = days
    .map((d) => {
      const isToday = d.getTime() === today.getTime();
      return (
        `<div class="tt-dayhead${isToday ? " is-today" : ""}">${WEEKDAYS[d.getDay()]}` +
        ` <small>${dayMonth(d)}</small>${isToday ? '<em class="today-tag">hôm nay</em>' : ""}</div>`
      );
    })
    .join("");
  const hourMarks = Array.from({ length: HOURS / 2 + 1 }, (_, i) => FIRST_HOUR + i * 2)
    .filter((hh) => hh < 24)
    .map((hh) => `<span style="top:${(hh - FIRST_HOUR) * hour}px">${hh}:00</span>`)
    .join("");
  const nowD = new Date(now);
  const nowTop = ((nowD.getHours() + nowD.getMinutes() / 60 - FIRST_HOUR) / HOURS) * sheetH;
  const showNow = nowTop > 0 && nowTop < sheetH && days.some((d) => d.getTime() === today.getTime());
  const columns = days
    .map((d, i) => {
      const isToday = d.getTime() === today.getTime();
      return (
        `<div class="tt-day${isToday ? " is-today" : ""}">${bodies[i]}` +
        `${isToday && showNow ? `<div class="tt-now" style="top:${Math.round(nowTop)}px"></div>` : ""}</div>`
      );
    })
    .join("");
  const nowLabel = showNow
    ? `<b class="tt-now-label" style="top:${Math.round(nowTop)}px">${String(nowD.getHours()).padStart(2, "0")}:${String(nowD.getMinutes()).padStart(2, "0")}</b>`
    : "";
  return (
    legend(visible) +
    '<div class="tt-scroll" tabindex="0" role="region" aria-label="Bài chờ theo ngày nộp">' +
    `<div class="tt" style="--days:${days.length};--hour:${hour}px;grid-template-rows:auto ${tallest}px">` +
    `<div class="tt-corner"></div>${heads}<div class="tt-hours">${hourMarks}${nowLabel}</div>${columns}</div></div>`
  );
}

// More than a week: a grid of days, Monday first; a day opens as one column.
function renderGrid(visible, days) {
  const today = startOfDay(Date.now()).getTime();
  const lead = (days[0].getDay() + 6) % 7;
  const cells = days
    .map((d) => {
      const items = visible.filter((r) => startOfDay(new Date(r.created_at)).getTime() === d.getTime());
      const chips = Array.from(new Set(items.map(bandOf).filter(Boolean)))
        .sort()
        .map((b) => `<i class="band-dot" data-band="${escapeHtml(b)}" title="${escapeHtml(b)}"></i>`)
        .join("");
      const isToday = d.getTime() === today;
      const label = `${WEEKDAYS[d.getDay()]} ${dayMonth(d)}: ${items.length} bài chờ`;
      return (
        `<button type="button" class="tt-cell${items.length ? " has-items" : ""}${isToday ? " is-today" : ""}"` +
        ` data-day="${isoDay(d)}" aria-label="${label}"${items.length ? "" : " disabled"}>` +
        `<span class="tt-cell-day">${d.getDate()}${isToday ? '<em class="today-tag">hôm nay</em>' : ""}</span>` +
        (items.length ? `<b>${items.length}</b><span class="tt-cell-sub">bài chờ</span><span class="tt-cell-bands">${chips}</span>` : "") +
        "</button>"
      );
    })
    .join("");
  return (
    legend(visible) +
    '<div class="tt-month" role="group" aria-label="Bài chờ theo ngày nộp">' +
    ["T2", "T3", "T4", "T5", "T6", "T7", "CN"].map((w) => `<div class="tt-month-head">${w}</div>`).join("") +
    '<div class="tt-cell-pad"></div>'.repeat(lead) +
    cells +
    "</div>"
  );
}

function renderCalendar(visible, days) {
  if (!visible.length) return renderRows(visible);
  return days.length <= 7 ? renderColumns(visible, days) : renderGrid(visible, days);
}

function keep(key, value) {
  try {
    localStorage.setItem(key, value);
  } catch (err) {
    /* kept for this page only */
  }
}

function paintControls() {
  document.querySelectorAll(".view-switch [data-view]").forEach((b) => {
    b.setAttribute("aria-pressed", String(b.dataset.view === view));
  });
  periodEl.querySelectorAll("[data-period]").forEach((b) => {
    b.setAttribute("aria-checked", String(b.dataset.period === period));
  });
  const custom = period === "custom";
  customEl.hidden = !custom;
  document.getElementById("range-step").hidden = custom;
  const unit = PERIOD_UNIT[period] || "khoảng";
  document.getElementById("range-prev").setAttribute("aria-label", `Lùi một ${unit}`);
  document.getElementById("range-next").setAttribute("aria-label", `Tới một ${unit}`);
}

function setView(next) {
  view = next;
  keep("su-queue-view", view);
  paintControls();
  if (rows.length) apply();
}

function setPeriod(next, day) {
  // A custom range starts as the range that was on screen.
  if (next === "custom" && period !== "custom") {
    const [a, b] = range();
    fromEl.value = isoDay(a);
    toEl.value = isoDay(b);
  }
  period = next;
  if (day) anchor = startOfDay(day);
  keep("su-queue-period", period);
  paintControls();
  if (rows.length) apply();
}

function step(direction) {
  if (period === "month") anchor = new Date(anchor.getFullYear(), anchor.getMonth() + direction, 1);
  else anchor = new Date(anchor.getFullYear(), anchor.getMonth(), anchor.getDate() + direction * (period === "week" ? 7 : 1));
  apply();
}

document.querySelectorAll(".view-switch [data-view]").forEach((b) => b.addEventListener("click", () => setView(b.dataset.view)));
periodEl.querySelectorAll("[data-period]").forEach((b) => b.addEventListener("click", () => setPeriod(b.dataset.period)));
document.getElementById("range-prev").addEventListener("click", () => step(-1));
document.getElementById("range-next").addEventListener("click", () => step(1));
document.getElementById("range-today").addEventListener("click", () => {
  anchor = startOfDay(Date.now());
  apply();
});
[fromEl, toEl].forEach((el) => el.addEventListener("change", () => rows.length && apply()));
listEl.addEventListener("click", (e) => {
  const cell = e.target.closest("[data-day]");
  if (cell) setPeriod("day", new Date(`${cell.dataset.day}T00:00`));
});
outsideEl.addEventListener("click", (e) => {
  const jump = e.target.closest("[data-day]");
  if (jump) setPeriod("day", new Date(`${jump.dataset.day}T00:00`));
});
if (period === "custom") {
  // A reload on "Tùy chọn" starts from the last seven days.
  period = "week";
  setPeriod("custom");
}
paintControls();

function apply() {
  const reason = reasonFilterEl.value;
  const span = range();
  const days = daysOf(span);
  const byReason = rows.filter((r) => !reason || (r.reasons || []).includes(reason));
  const visible = byReason.filter((r) => inRange(r, span));
  rangeEl.textContent = rangeLabel(span);
  listEl.innerHTML = view === "calendar" ? renderCalendar(visible, days) : renderRows(visible);
  // Today is the last column: when the sheet has to scroll, start at today.
  const sheet = listEl.querySelector(".tt-scroll");
  if (sheet) sheet.scrollLeft = sheet.scrollWidth;
  filterCountEl.textContent = `${visible.length} / ${rows.length} bài`;
  // What the range hides is said, with the way to the oldest: nothing waits unseen.
  const hidden = byReason.filter((r) => !inRange(r, span));
  if (hidden.length) {
    const oldest = hidden.reduce((a, b) => (new Date(a.created_at) < new Date(b.created_at) ? a : b));
    const day = startOfDay(new Date(oldest.created_at));
    outsideEl.innerHTML =
      `<span><b>${hidden.length}</b> bài chờ nằm ngoài khoảng này, cũ nhất nộp ${dayMonth(day)}/${day.getFullYear()}.</span>` +
      `<button type="button" class="link-button" data-day="${isoDay(day)}">Xem ngày đó</button>`;
    outsideEl.hidden = false;
  } else {
    outsideEl.hidden = true;
  }
  const reset = document.getElementById("reset-filters");
  if (reset) {
    reset.addEventListener("click", () => {
      reasonFilterEl.value = "";
      anchor = startOfDay(Date.now());
      setPeriod("week");
    });
  }
}

// The oldest response nobody holds. The queue is ordered oldest first.
function paintNext() {
  const free = rows.find((r) => !r.locked_by);
  if (free) {
    nextEl.href = reviewHref(free.response_id);
    nextEl.removeAttribute("aria-disabled");
  } else {
    nextEl.href = "/teach/review";
    nextEl.setAttribute("aria-disabled", "true");
  }
}

nextEl.addEventListener("click", (e) => {
  if (nextEl.getAttribute("aria-disabled") === "true") {
    e.preventDefault();
    window.toast("Không còn bài nào chưa có người duyệt.", "info");
  }
});

function fillOptions(select, values, nameOf) {
  const keep = select.value;
  const first = select.options[0];
  select.innerHTML = "";
  select.appendChild(first);
  Array.from(values)
    .sort()
    .forEach((v) => {
      const o = document.createElement("option");
      o.value = v;
      o.textContent = nameOf(v);
      select.appendChild(o);
    });
  select.value = keep;
}

// SCRUM-182: each row carries its flag reasons, so the filter lists the
// reasons on screen without asking for every response in turn.
function paintReasons() {
  const seen = new Set();
  rows.forEach((r) => (r.reasons || []).forEach((c) => seen.add(c)));
  fillOptions(reasonFilterEl, seen, window.ui.reasonName);
  if (!seen.has(reasonFilterEl.value)) reasonFilterEl.value = "";
  // A filter whose only choice is "Mọi lý do" filters nothing.
  document.getElementById("reason-filter").hidden = seen.size === 0;
}

// The prompt's band ("Đề B1") makes a row readable at a glance (D078).
function loadTitles() {
  return fetch("/api/v1/tasks")
    .then((r) => (r.ok ? r.json() : []))
    .then((list) => {
      (list || []).forEach((t) => {
        titles[t.task_id] = t.title;
        bands[t.task_id] = t.band;
      });
    })
    .catch(() => {});
}

const LEDE = document.getElementById("queue-lede").textContent;

function queueUrl() {
  const picked = classFilterEl.value;
  return `/api/v1/review/queue?limit=${PAGE}` + (picked ? `&class_id=${encodeURIComponent(picked)}` : "");
}

// A teacher reviews the classes still running (D108); an administrator, every class.
function loadClasses() {
  return fetch("/api/v1/classes")
    .then((r) => (r.ok ? r.json() : []))
    .then((list) => {
      classes = (Array.isArray(list) ? list : [])
        .filter((c) => isAdmin || !c.archived)
        .sort((a, b) => a.name.localeCompare(b.name, "vi", { numeric: true }));
      classFilterEl.options[0].textContent = isAdmin ? "Toàn hệ thống" : "Tất cả lớp của tôi";
      classes.forEach((c) => {
        const o = document.createElement("option");
        o.value = c.class_id;
        o.textContent = c.archived ? `${c.name} (đã lưu trữ)` : c.name;
        classFilterEl.appendChild(o);
      });
      // One class is no choice for its teacher: every waiting response is that class's.
      classBoxEl.hidden = classes.length < (isAdmin ? 1 : 2);
      const wanted = new URLSearchParams(location.search).get("class");
      if (!classBoxEl.hidden && classes.some((c) => c.class_id === wanted)) classFilterEl.value = wanted;
    })
    .catch(() => {});
}

classFilterEl.addEventListener("change", () => {
  const picked = classFilterEl.value;
  history.replaceState(null, "", picked ? `?class=${encodeURIComponent(picked)}` : location.pathname);
  reasonFilterEl.value = "";
  load();
});

// `quiet`: a refresh the teacher did not ask for (D086) keeps the list on screen
// until the new one is in, instead of flashing a placeholder.
function load(quiet = false) {
  if (!quiet) window.showSkeleton(listEl, "table");
  Promise.all([
    fetch(queueUrl()).then((r) => {
      if (window.redirectToLoginIfExpired(r)) return null;
      total = Number(r.headers.get("X-Total-Count")) || 0;
      if (r.status === 403) {
        window.clearBusy(listEl);
        listEl.innerHTML =
          '<p class="error">Tài khoản này không có quyền duyệt bài. ' +
          "Chỉ giảng viên và quản trị viên xem được hàng đợi.</p>";
        return null;
      }
      return r.json();
    }),
    loadTitles(),
  ])
    .then(([data]) => {
      if (data === null) return;
      window.clearBusy(listEl);
      if (!Array.isArray(data)) {
        // The class in the address is not one this account reviews any more.
        listEl.innerHTML = `<p class="error">${escapeHtml(String(data.detail || "Không tải được hàng đợi."))}</p>`;
        return;
      }
      rows = data;
      total = Math.max(total, rows.length);
      queueCountEl.textContent = String(total);
      const lede = document.getElementById("queue-lede");
      if (lede) {
        const cut = total > rows.length ? `, đang hiện ${rows.length} bài cũ nhất` : "";
        lede.textContent = rows.length
          ? `${total} bài chờ${cut}, lâu nhất ${waited(rows[0].created_at).replace("chờ ", "")}. Mọi lần sửa được ghi lại kèm lý do.`
          : LEDE;
      }
      paintNext();
      if (!rows.length) {
        const one = classes.find((c) => c.class_id === classFilterEl.value);
        filtersEl.hidden = true;
        listEl.innerHTML =
          '<div class="empty-state"><div class="empty-mark" aria-hidden="true">✓</div>' +
          "<h2>Hàng đợi trống</h2>" +
          (one
            ? `<p>Lớp ${escapeHtml(one.name)} không có bài nào chờ duyệt.</p>`
            : "<p>Không có bài nào chờ duyệt. Bài mới sẽ tự xuất hiện ở đây khi hệ thống " +
              "gắn cờ vì không đủ chắc chắn.</p>") +
          `<div class="button-row"><a class="button secondary" href="/teach/stats${
            one ? `?class=${encodeURIComponent(one.class_id)}` : ""
          }">Xem thống kê lớp</a></div></div>`;
        return;
      }
      filtersEl.hidden = false;
      paintReasons();
      apply();
    })
    .catch(() => {
      window.clearBusy(listEl);
      listEl.innerHTML = '<p class="error">Không kết nối được máy chủ.</p>';
      window.toast("Không kết nối được máy chủ.", "error");
    });
}

reasonFilterEl.addEventListener("change", apply);
document.getElementById("queue-refresh").addEventListener("click", () => load());

// D086: a response flagged, locked, decided or closed by anyone changes this
// queue. Several changes in a row (a teacher saving and moving on) make one
// refresh.
let liveRefresh = null;
document.addEventListener("live:queue.changed", () => {
  clearTimeout(liveRefresh);
  liveRefresh = setTimeout(() => load(true), 800);
});

loadClasses().then(() => load());
