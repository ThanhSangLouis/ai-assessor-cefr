// Teachers author paths, units and lessons (D025, M16).
//
// A path is visible to students only once published, and a lesson only in its
// last published version; this screen says which is which on every row, so a
// teacher never wonders what the class is seeing.
const escapeHtml = window.escapeHtml;
const root = document.getElementById("teach-paths");
let paths = [];

const STAGE_OF = window.ui.STEP_STAGES;
const criterionName = window.ui.practiceName;
const $ = (id) => document.getElementById(id);
const icon = (name, cls) => window.ui.icon(name, cls);
const TOPICS = window.ui.TOPICS;
const topicOf = window.ui.topicOf;
const NO_RIGHTS =
  '<p class="error">Tài khoản này không có quyền soạn bài. <a href="/">Về trang của bạn</a>.</p>';

// One place for the request, the session check and the error message.
async function api(method, url, body) {
  const r = await fetch(url, {
    method,
    headers: body === undefined ? {} : { "Content-Type": "application/json" },
    body: body === undefined ? undefined : typeof body === "string" ? body : JSON.stringify(body),
  });
  if (window.redirectToLoginIfExpired(r)) throw new Error("expired");
  const d = await r.json().catch(() => ({}));
  if (!r.ok) {
    const msg = typeof d.detail === "string" ? d.detail : "Không lưu được. Kiểm tra lại các ô đã nhập.";
    const err = new Error(msg);
    err.status = r.status;
    // A 403 on reading means no rights, and the page says so.
    if (r.status !== 403 || method !== "GET") window.toast(msg.charAt(0).toUpperCase() + msg.slice(1), "error");
    throw err;
  }
  return d;
}

function ladder(kinds) {
  return (
    '<span class="mini-ladder" aria-hidden="true">' +
    kinds.map((k) => `<i class="${escapeHtml(STAGE_OF[k] || "model")}"></i>`).join("") +
    "</span>"
  );
}

// ---------------------------------------------------------------- what is folded
// A path and a unit open and close; the page remembers which, so a teacher
// with several paths comes back to the one they were working on.
const FOLD_KEY = "teach-paths-open";
let folds = { paths: null, units: [] }; // paths: null = never chosen, the first one opens

try {
  const kept = JSON.parse(localStorage.getItem(FOLD_KEY) || "null");
  if (kept && Array.isArray(kept.units)) folds = { paths: Array.isArray(kept.paths) ? kept.paths : null, units: kept.units };
} catch (err) {
  /* nothing kept: the defaults */
}

function keepFolds() {
  try {
    localStorage.setItem(FOLD_KEY, JSON.stringify(folds));
  } catch (err) {
    /* kept for this page only */
  }
}

const pathOpen = (id) => (folds.paths || []).includes(id);
const unitOpen = (id) => folds.units.includes(id);

function setOpen(kind, id, on) {
  const list = (kind === "path" ? folds.paths || [] : folds.units).filter((x) => x !== id);
  if (on) list.push(id);
  if (kind === "path") folds.paths = list;
  else folds.units = list;
  keepFolds();
}

// A small menu of the rarer actions of a row.
function menu(label, items) {
  return (
    `<details class="row-menu"><summary class="button small secondary icon-only" aria-label="${label}">${icon("more")}</summary>` +
    `<div class="row-menu-list">${items.filter(Boolean).join("")}</div></details>`
  );
}

const menuItem = (action, id, glyph, text, more = "") =>
  `<button type="button" data-action="${action}" data-id="${id}"${more}>${icon(glyph)}<span>${text}</span></button>`;

function lessonRow(l) {
  const id = encodeURIComponent(l.lesson_id);
  const lid = escapeHtml(l.lesson_id);
  const name = escapeHtml(l.title);
  const state = !l.published_version
    ? '<span class="badge state-off">Nháp</span>'
    : l.draft_changed
      ? `<span class="badge state-warn">Có sửa đổi chưa xuất bản (v${Number(l.published_version)})</span>`
      : `<span class="badge state-on">Đã xuất bản v${Number(l.published_version)}</span>`;
  return (
    '<li class="t-lesson">' +
    `<a class="t-lesson-link" href="/teach/lessons/${id}">${name}</a>` +
    `<span class="t-steps">${ladder(l.kinds)}<span>${Number(l.steps)} bước</span></span>` +
    `<span class="t-state">${state}</span>` +
    '<span class="t-row-actions">' +
    `<a class="button small secondary" href="/practice/lessons/${id}?preview=1">${icon("eye")}Xem thử</a>` +
    menu(
      `Thao tác khác với bài ${name}`,
      [
        menuItem("lesson-up", lid, "arrow-up", "Đưa lên trên"),
        menuItem("lesson-down", lid, "arrow-down", "Đưa xuống dưới"),
        menuItem("archive-lesson", lid, "archive", "Lưu trữ", ` data-name="${name}"`),
      ],
    ) +
    "</span></li>"
  );
}

function unitBlock(u) {
  const uid = escapeHtml(u.unit_id);
  const name = escapeHtml(u.title);
  const isOpen = unitOpen(u.unit_id);
  const live = u.lessons.filter((l) => l.published_version).length;
  const facts = [
    TOPICS[u.topic] ? escapeHtml(TOPICS[u.topic][0]) : "",
    u.lessons.length ? `${live}/${u.lessons.length} bài đã xuất bản` : "chưa có bài",
  ].filter(Boolean);
  const body =
    (u.communicative_function ? `<p class="muted t-unit-function">${escapeHtml(u.communicative_function)}</p>` : "") +
    (u.lessons.length
      ? `<ul class="t-lessons">${u.lessons.map(lessonRow).join("")}</ul>`
      : '<p class="muted t-empty">Chặng này chưa có bài học.</p>');
  return (
    `<div class="t-unit${isOpen ? " is-open" : ""}" id="unit-${uid}">` +
    '<div class="t-unit-head">' +
    `<h3><button type="button" class="t-fold" data-action="fold-unit" data-id="${uid}" aria-expanded="${isOpen}" aria-controls="unit-body-${uid}">` +
    `${icon("chevron-right", "icon t-fold-mark")}` +
    (u.band ? `<span class="band-chip" data-band="${escapeHtml(u.band)}">${escapeHtml(u.band)}</span>` : "") +
    `<span class="t-fold-title">${name}</span></button></h3>` +
    `<span class="t-unit-meta">${window.ui.facts(facts)}</span>` +
    '<div class="t-actions">' +
    `<button type="button" class="small secondary" data-action="add-lesson" data-id="${uid}" data-band="${escapeHtml(u.band || "")}">${icon("plus")}<span>Thêm bài học</span></button>` +
    menu(
      `Thao tác khác với chặng ${name}`,
      [
        menuItem("edit-unit", uid, "pencil", "Sửa chặng"),
        menuItem("unit-up", uid, "arrow-up", "Đưa lên trên"),
        menuItem("unit-down", uid, "arrow-down", "Đưa xuống dưới"),
        u.lessons.length ? "" : menuItem("delete-unit", uid, "trash", "Xoá chặng", ` data-name="${name}"`),
      ],
    ) +
    "</div></div>" +
    `<div class="t-unit-body" id="unit-body-${uid}"${isOpen ? "" : " hidden"}>${body}</div>` +
    "</div>"
  );
}

function pathCard(p, i) {
  const all = p.units.flatMap((u) => u.lessons);
  const live = all.filter((l) => l.published_version).length;
  const published = p.status === "published";
  const pid = escapeHtml(p.path_id);
  const isOpen = pathOpen(p.path_id);
  const facts = [
    p.band_from && p.band_to ? `${escapeHtml(p.band_from)} → ${escapeHtml(p.band_to)}` : "",
    `${p.units.length} chặng`,
    `${live}/${all.length} bài đã xuất bản`,
  ].filter(Boolean);
  const someOpen = p.units.some((u) => unitOpen(u.unit_id));
  return (
    `<section class="card t-path${isOpen ? " is-open" : ""}" aria-labelledby="path-h-${i}">` +
    '<div class="t-path-head">' +
    `<h2 id="path-h-${i}"><button type="button" class="t-fold" data-action="fold-path" data-id="${pid}" aria-expanded="${isOpen}" aria-controls="path-body-${i}">` +
    `${icon("chevron-right", "icon t-fold-mark")}<span class="t-fold-title">${escapeHtml(p.title)}</span></button></h2>` +
    '<p class="t-path-meta">' +
    (published
      ? '<span class="badge state-on">Đang xuất bản</span>'
      : '<span class="badge state-off">Nháp</span>') +
    `${window.ui.facts(facts)}</p>` +
    '<div class="t-actions">' +
    `<button type="button" class="small secondary" data-action="add-unit" data-id="${pid}">${icon("plus")}<span>Thêm chặng</span></button>` +
    `<button type="button" class="small secondary" data-action="edit-path" data-id="${pid}">${icon("pencil")}<span>Sửa</span></button>` +
    (published
      ? `<button type="button" class="small secondary" data-action="toggle-path" data-id="${pid}">${icon("eye-off")}<span>Gỡ xuất bản</span></button>`
      : `<button type="button" class="small" data-action="toggle-path" data-id="${pid}">${icon("upload")}<span>Xuất bản</span></button>`) +
    "</div></div>" +
    `<div class="t-path-body" id="path-body-${i}"${isOpen ? "" : " hidden"}>` +
    (p.description ? `<p class="muted t-path-about">${escapeHtml(p.description)}</p>` : "") +
    (p.units.length > 1
      ? `<div class="t-path-tools"><button type="button" class="link-button" data-action="fold-units" data-id="${pid}">${someOpen ? "Thu gọn mọi chặng" : "Mở mọi chặng"}</button></div>`
      : "") +
    (p.units.length ? p.units.map(unitBlock).join("") : '<p class="muted t-empty">Lộ trình chưa có chặng nào.</p>') +
    "</div></section>"
  );
}

function render() {
  window.clearBusy(root);
  if (!paths.length) {
    root.innerHTML =
      '<div class="card"><div class="empty-state"><div class="empty-mark" aria-hidden="true">' +
      icon("layers") +
      "</div><h2>Chưa có lộ trình nào</h2><p>Tạo lộ trình đầu tiên rồi thêm chặng và bài học.</p>" +
      '<div class="button-row"><button type="button" data-action="new-path">Tạo lộ trình</button></div></div></div>';
    return;
  }
  // First visit: the first path is open, the others are folded.
  if (folds.paths === null) folds.paths = [paths[0].path_id];
  root.innerHTML = paths.map(pathCard).join("");
  fillUnitChoice();
}

async function load() {
  try {
    paths = await api("GET", "/api/v1/teach/paths");
    render();
  } catch (err) {
    window.clearBusy(root);
    if (err.status === 403) root.innerHTML = NO_RIGHTS;
    else if (err.message !== "expired") root.innerHTML = '<p class="error">Không tải được danh sách lộ trình.</p>';
  }
}

const findUnit = (id) => paths.flatMap((p) => p.units).find((u) => u.unit_id === id);

// ---------------------------------------------------------------- dialogs
let editingPath = null;
let unitTarget = { path: null, unit: null };
let lessonUnit = null;

document.querySelectorAll("[data-close]").forEach((b) =>
  b.addEventListener("click", () => $(b.dataset.close).close())
);

function openPath(id) {
  editingPath = id;
  const p = id ? paths.find((x) => x.path_id === id) : null;
  $("path-dialog-h").textContent = p ? "Sửa thông tin lộ trình" : "Lộ trình mới";
  $("path-title").value = p ? p.title : "";
  $("path-description").value = p ? p.description || "" : "";
  $("path-band-from").value = (p && p.band_from) || "A1";
  $("path-band-to").value = (p && p.band_to) || "C2";
  $("path-dialog").showModal();
}

$("path-form").addEventListener("submit", async (e) => {
  e.preventDefault();
  const body = {
    title: $("path-title").value.trim(),
    description: $("path-description").value.trim(),
    band_from: $("path-band-from").value,
    band_to: $("path-band-to").value,
  };
  try {
    if (editingPath) await api("PATCH", `/api/v1/teach/paths/${encodeURIComponent(editingPath)}`, body);
    else {
      const made = await api("POST", "/api/v1/teach/paths", body);
      if (made && made.path_id) setOpen("path", made.path_id, true);
    }
    $("path-dialog").close();
    window.toast(editingPath ? "Đã lưu lộ trình." : "Đã tạo lộ trình. Thêm chặng đầu tiên cho nó.", "ok");
    load();
  } catch (err) {
    /* the message is already on screen */
  }
});

// A unit's band stays inside its path's bands (D074 composes a learner's path
// from them); a new unit starts at the band of the path's last unit.
const BAND_ORDER = ["A1", "A2", "B1", "B2", "C1", "C2"];

function openUnit(pathId, unitId) {
  unitTarget = { path: pathId, unit: unitId };
  const u = unitId ? findUnit(unitId) : null;
  const p = paths.find((x) => (u ? x.units.includes(u) : x.path_id === pathId));
  const lo = BAND_ORDER.indexOf((p && p.band_from) || "A1");
  const hi = BAND_ORDER.indexOf((p && p.band_to) || "C2");
  [...$("unit-band").options].forEach((o) => {
    const i = BAND_ORDER.indexOf(o.value);
    o.disabled = o.hidden = i < lo || i > hi;
  });
  const last = p && p.units.length ? p.units[p.units.length - 1].band : null;
  $("unit-dialog-h").textContent = u ? "Sửa chặng" : "Chặng mới";
  $("unit-title").value = u ? u.title : "";
  $("unit-function").value = u ? u.communicative_function || "" : "";
  $("unit-band").value = (u && u.band) || last || BAND_ORDER[lo];
  $("unit-topic").value = (u && u.topic) || "";
  $("unit-dialog").showModal();
}

$("unit-form").addEventListener("submit", async (e) => {
  e.preventDefault();
  const body = {
    title: $("unit-title").value.trim(),
    communicative_function: $("unit-function").value.trim(),
    band: $("unit-band").value,
    topic: $("unit-topic").value || null,
  };
  try {
    if (unitTarget.unit) await api("PATCH", `/api/v1/teach/units/${encodeURIComponent(unitTarget.unit)}`, body);
    else {
      const made = await api("POST", `/api/v1/teach/paths/${encodeURIComponent(unitTarget.path)}/units`, body);
      setOpen("path", unitTarget.path, true);
      if (made && made.unit_id) setOpen("unit", made.unit_id, true);
    }
    $("unit-dialog").close();
    window.toast("Đã lưu chặng.", "ok");
    load();
  } catch (err) {
    /* shown */
  }
});

// The units a lesson can go to, for the dialog opened from the page head.
function fillUnitChoice() {
  $("lesson-unit").innerHTML = paths
    .filter((p) => p.units.length)
    .map(
      (p) =>
        `<optgroup label="${escapeHtml(p.title)}">` +
        p.units
          .map((u) => `<option value="${escapeHtml(u.unit_id)}">${escapeHtml(u.title)}${u.band ? ` (${escapeHtml(u.band)})` : ""}</option>`)
          .join("") +
        "</optgroup>",
    )
    .join("");
}

function lessonPlace() {
  const u = findUnit(lessonUnit);
  if (u && u.band) $("lesson-band").value = u.band;
  $("lesson-where").innerHTML = u
    ? `<span>Chặng ${escapeHtml(u.title)}</span>` +
      (u.band ? `<span class="band-chip" data-band="${escapeHtml(u.band)}">${escapeHtml(u.band)}</span>` : "")
    : "";
}

// From a unit's "Thêm bài học" the unit is known; from "Soạn bài bằng AI" in
// the page head the teacher picks it, and the caret starts in the AI box.
function openLesson(unitId) {
  $("lesson-form").reset();
  const choose = !unitId;
  $("lesson-unit-field").hidden = !choose;
  if (choose) {
    if (!$("lesson-unit").options.length) {
      window.toast("Tạo một lộ trình và một chặng trước khi soạn bài.", "error");
      return;
    }
    const kept = folds.units.find((id) => findUnit(id));
    if (kept) $("lesson-unit").value = kept;
  }
  lessonUnit = unitId || $("lesson-unit").value;
  lessonPlace();
  $("lesson-dialog").showModal();
  offerDraft().then(() => {
    if (choose && !$("ai-draft").hidden) $("ai-draft-topic").focus();
  });
}

$("lesson-unit").addEventListener("change", () => {
  lessonUnit = $("lesson-unit").value;
  lessonPlace();
});

// ---------------------------------------------------------------- AI draft (D075)
// The language model writes the form's fields from a few words; the teacher
// reads and corrects them before creating the lesson. Paid from the teacher's
// own runs on a metered deployment, like a learner's upgraded answer.
let draftOffer = null;

async function draftState() {
  if (!draftOffer) {
    draftOffer = fetch("/api/v1/teach/lessons/draft")
      .then((r) => (r.ok ? r.json() : { available: false }))
      .catch(() => ({ available: false }));
  }
  return draftOffer;
}

async function offerDraft() {
  draftOffer = null; // the day's count moves: read it again each time
  const d = await draftState();
  $("ai-draft").hidden = !d.available;
  // D107: free for the teacher, a few a day.
  if (d.available && d.daily) {
    $("ai-draft-hint").textContent =
      `Miễn phí, hôm nay còn ${d.daily_left}/${d.daily} bản nháp. Bạn đọc lại và sửa trước khi tạo.`;
  }
}

// The head's button exists only where the model does.
draftState().then((d) => {
  $("ai-lesson").hidden = !d.available;
  // One filled button in the head: the AI draft where there is one.
  $("new-path").classList.toggle("secondary", Boolean(d.available));
});
$("ai-lesson").addEventListener("click", () => openLesson(null));

$("ai-draft-go").addEventListener("click", async () => {
  const topic = $("ai-draft-topic").value.trim();
  if (topic.length < 3) {
    window.toast("Hãy viết vài chữ về chủ đề của bài.", "error");
    $("ai-draft-topic").focus();
    return;
  }
  const button = $("ai-draft-go");
  button.disabled = true;
  button.setAttribute("aria-busy", "true");
  try {
    const d = await api("POST", "/api/v1/teach/lessons/draft", {
      band: $("lesson-band").value,
      criterion: null,
      topic,
    });
    $("lesson-title").value = d.title;
    $("lesson-summary").value = d.summary;
    $("lesson-text").value = d.model_text;
    $("lesson-keywords").value = d.keywords.join(", ");
    $("lesson-prompt").value = d.free_prompt;
    window.toast("AI đã viết nháp. Đọc lại và sửa trước khi tạo bài.", "ok");
  } catch (err) {
    /* the toast of api() says why */
  } finally {
    button.disabled = false;
    button.removeAttribute("aria-busy");
  }
});

$("lesson-form").addEventListener("submit", async (e) => {
  e.preventDefault();
  const submit = e.target.querySelector('button[type="submit"]');
  submit.disabled = true;
  const body = {
    title: $("lesson-title").value.trim(),
    band: $("lesson-band").value,
    criterion: null,
    summary: $("lesson-summary").value.trim(),
    model_text: $("lesson-text").value.trim(),
    keywords: $("lesson-keywords")
      .value.split(",")
      .map((w) => w.trim())
      .filter(Boolean),
    free_prompt: $("lesson-prompt").value.trim(),
  };
  try {
    const d = await api("POST", `/api/v1/teach/units/${encodeURIComponent(lessonUnit)}/lessons`, body);
    location.href = `/teach/lessons/${encodeURIComponent(d.lesson_id)}`;
  } catch (err) {
    submit.disabled = false;
  }
});

// ---------------------------------------------------------------- actions
function fold(kind, id) {
  setOpen(kind, id, !(kind === "path" ? pathOpen(id) : unitOpen(id)));
  render();
  const again = root.querySelector(`[data-action="fold-${kind}"][data-id="${CSS.escape(id)}"]`);
  if (again) again.focus();
}

async function act(button) {
  const id = button.dataset.id;
  const action = button.dataset.action;
  if (action === "new-path") return openPath(null);
  if (action === "edit-path") return openPath(id);
  if (action === "add-unit") return openUnit(id, null);
  if (action === "edit-unit") return openUnit(null, id);
  if (action === "add-lesson") return openLesson(id);
  if (action === "fold-path") return fold("path", id);
  if (action === "fold-unit") return fold("unit", id);
  if (action === "fold-units") {
    const units = paths.find((x) => x.path_id === id).units.map((u) => u.unit_id);
    const closing = units.some(unitOpen);
    folds.units = folds.units.filter((x) => !units.includes(x)).concat(closing ? [] : units);
    keepFolds();
    return render();
  }

  button.disabled = true;
  try {
    if (action === "toggle-path") {
      const p = paths.find((x) => x.path_id === id);
      const publish = p.status !== "published";
      // ui.confirm writes its title with textContent: the name needs no escaping.
      const name = p.title;
      const sure = await window.ui.confirm(
        publish
          ? {
              title: `Xuất bản «${name}»?`,
              message: "Sinh viên sẽ thấy các bài đã xuất bản trong lộ trình.",
              ok: "Xuất bản",
              icon: "upload",
            }
          : {
              title: `Gỡ xuất bản «${name}»?`,
              message: "Sinh viên sẽ không thấy lộ trình này nữa. Các lượt luyện đã có vẫn được giữ.",
              ok: "Gỡ xuất bản",
              danger: true,
              icon: "eye-off",
            },
      );
      if (!sure) return;
      await api("PATCH", `/api/v1/teach/paths/${encodeURIComponent(id)}`, { status: publish ? "published" : "draft" });
      window.toast(publish ? "Đã xuất bản lộ trình." : "Đã gỡ xuất bản lộ trình.", "ok");
    } else if (action === "unit-up" || action === "unit-down") {
      await api("POST", `/api/v1/teach/units/${encodeURIComponent(id)}/move`, { direction: action === "unit-up" ? -1 : 1 });
    } else if (action === "lesson-up" || action === "lesson-down") {
      await api("POST", `/api/v1/teach/lessons/${encodeURIComponent(id)}/move`, { direction: action === "lesson-up" ? -1 : 1 });
    } else if (action === "delete-unit") {
      const sure = await window.ui.confirm({
        title: `Xoá chặng «${button.dataset.name}»?`,
        message: "Chặng trống sẽ bị xoá khỏi lộ trình.",
        ok: "Xoá chặng",
        danger: true,
        icon: "trash",
      });
      if (!sure) return;
      await api("DELETE", `/api/v1/teach/units/${encodeURIComponent(id)}`);
      window.toast("Đã xoá chặng.", "ok");
    } else if (action === "archive-lesson") {
      const sure = await window.ui.confirm({
        title: `Lưu trữ bài «${button.dataset.name}»?`,
        message: "Sinh viên sẽ không thấy bài này nữa. Các lượt luyện đã có vẫn được giữ.",
        ok: "Lưu trữ",
        danger: true,
        icon: "archive",
      });
      if (!sure) return;
      await api("DELETE", `/api/v1/teach/lessons/${encodeURIComponent(id)}`);
      window.toast("Đã lưu trữ bài học.", "ok");
    }
    await load();
  } catch (err) {
    /* shown by api() */
  } finally {
    button.disabled = false;
  }
}

root.addEventListener("click", (e) => {
  const button = e.target.closest("[data-action]");
  if (!button) return;
  const held = button.closest("details.row-menu");
  if (held) held.open = false;
  act(button);
});
// One menu open at a time; a click elsewhere or Esc closes it.
document.addEventListener("click", (e) => {
  root.querySelectorAll("details.row-menu[open]").forEach((d) => {
    if (!d.contains(e.target)) d.open = false;
  });
});
document.addEventListener("keydown", (e) => {
  if (e.key !== "Escape") return;
  const shown = root.querySelector("details.row-menu[open]");
  if (!shown) return;
  shown.open = false;
  shown.querySelector("summary").focus();
});
$("new-path").addEventListener("click", () => openPath(null));

load();
