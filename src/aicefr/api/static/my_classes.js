// "Lớp của tôi" (D109): the classes a student is in, the invitations waiting
// for an answer, and the join code box. Joining, accepting and leaving are the
// student's own acts: a class's teachers see its members' work.
//
// SCRUM-157, the approved design: each answer stays where it was asked -- the
// join box says why a code failed, a row says why an invitation could not be
// answered (with a retry), and the leave dialog keeps its error inside it.
// The dialog opens on "Ở lại", Escape closes it until the request is sent,
// and both buttons lock while it is on its way.
const escapeHtml = window.escapeHtml;
const stage = window.resultsStage;
const icon = (name) => window.ui.icon(name);
const base = (id) => `/api/v1/me/classes/${encodeURIComponent(id)}`;
const $ = (id) => document.getElementById(id);

// A request whose answer the page shows itself: { ok, data, error }, or null
// when the session has ended (the shared helper already left for /login).
async function call(url, body) {
  let r;
  try {
    r = await fetch(url, {
      method: body === undefined ? "GET" : "POST",
      headers: body === undefined ? {} : { "Content-Type": "application/json" },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
  } catch {
    return { ok: false, error: "Không kết nối được máy chủ. Hãy thử lại." };
  }
  if (window.redirectToLoginIfExpired(r)) return null;
  const data = await r.json().catch(() => ({}));
  if (r.ok) return { ok: true, data };
  if (r.status === 429) return { ok: false, error: "Thử quá nhiều lần. Hãy đợi một phút rồi thử lại." };
  return {
    ok: false,
    error: typeof data.detail === "string" ? data.detail : "Thao tác không thành công. Hãy thử lại.",
  };
}

let state = { classes: [], invitations: [] };
const busy = new Map(); // class_id -> "accept" | "decline"
const rowErrors = {}; // class_id -> message
let generation = 0; // a reload makes older answers stale

const teachersOf = (c) =>
  (c.teachers || []).map((t) => escapeHtml(t.name)).join(", ") || "chưa có giảng viên";

function row(c, invite) {
  const id = escapeHtml(c.class_id);
  const doing = busy.get(c.class_id);
  const lock = doing ? " disabled" : "";
  const buttons = invite
    ? `<button type="button" class="rs-ghost" data-decline="${id}"${lock}>${doing === "decline" ? "Đang từ chối…" : "Từ chối"}</button>` +
      `<button type="button" class="rs-primary" data-accept="${id}"${lock}>${doing === "accept" ? "Đang vào lớp…" : "Vào lớp"}</button>`
    : `<button type="button" class="rs-ghost cl-leave" data-leave="${id}" data-name="${escapeHtml(c.name)}">Rời lớp</button>`;
  const error = rowErrors[c.class_id]
    ? `<p class="cl-row-error" role="alert">${escapeHtml(rowErrors[c.class_id])}` +
      `<button type="button" class="rs-ghost" data-retry="${id}">Thử lại</button></p>`
    : "";
  return (
    `<article class="cl-row"${doing ? ' aria-busy="true"' : ""}>` +
    `<div class="cl-mark" aria-hidden="true">${icon("users")}</div>` +
    `<div class="cl-copy"><h3>${escapeHtml(c.name)}</h3><p class="cl-meta">Giảng viên: ${teachersOf(c)}</p>` +
    `${c.archived ? `<span class="cl-ended">${icon("clock")}Đã kết thúc</span>` : ""}</div>` +
    `<div class="cl-buttons">${buttons}</div>${error}</article>`
  );
}

function render() {
  const { classes, invitations } = state;
  $("invites-card").hidden = !invitations.length;
  $("invites-total").textContent = invitations.length || "";
  $("invites").innerHTML = invitations.map((c) => row(c, true)).join("");
  const mine = $("mine");
  mine.removeAttribute("aria-busy");
  mine.innerHTML = classes.length
    ? classes.map((c) => row(c, false)).join("")
    : stage.state({
        title: "Chưa có lớp tham gia",
        body: "Nhập mã giảng viên đưa hoặc chấp nhận lời mời để vào lớp.",
        actions: '<button type="button" class="rs-ghost" data-focus-code>Nhập mã lớp</button>',
      });
}

async function load() {
  const token = ++generation;
  const r = await call("/api/v1/me/classes");
  if (r === null || token !== generation) return;
  if (!r.ok) {
    const mine = $("mine");
    mine.removeAttribute("aria-busy");
    mine.innerHTML = stage.state({
      kind: "error",
      title: "Chưa tải được danh sách lớp",
      body: "Kiểm tra kết nối rồi thử lại.",
      actions: '<button type="button" class="rs-ghost" data-reload>Thử lại</button>',
    });
    return;
  }
  state = { classes: r.data.classes || [], invitations: r.data.invitations || [] };
  render();
}

function refreshBadges() {
  window.ui?.refreshBadges?.();
}

async function answer(action, classId) {
  if (busy.has(classId)) return;
  busy.set(classId, action);
  delete rowErrors[classId];
  render();
  const r = await call(`${base(classId)}/${action}`, {});
  busy.delete(classId);
  if (r === null) return;
  // Always answered for this row, even when another answer reloaded the
  // list meanwhile: otherwise the row would stay locked with no message.
  if (!r.ok) {
    rowErrors[classId] = r.error;
    render();
    const again = document.querySelector(`[data-retry="${CSS.escape(classId)}"]`);
    if (again) again.focus();
    return;
  }
  window.toast(action === "accept" ? "Đã vào lớp." : "Đã từ chối lời mời.", "ok");
  refreshBadges();
  await load();
  (document.querySelector("[data-accept]") || $("code")).focus();
}

// ------------------------------------------------------------------ join
const form = $("join-form");
const code = $("code");
const submit = $("join-submit");
function feedback(text, kind = "") {
  const el = $("join-feedback");
  el.textContent = text;
  el.className = `cl-feedback ${kind}`;
  code.setAttribute("aria-invalid", kind === "error" ? "true" : "false");
}
let joining = false;
form.addEventListener("submit", async (e) => {
  e.preventDefault();
  if (joining) return;
  const value = code.value.trim();
  if (!value) {
    feedback("Hãy nhập mã lớp.", "error");
    code.focus();
    return;
  }
  joining = true;
  code.disabled = submit.disabled = true;
  submit.textContent = "Đang vào lớp…";
  feedback("Đang kiểm tra mã lớp…");
  const r = await call("/api/v1/me/classes/join", { code: value });
  joining = false;
  code.disabled = submit.disabled = false;
  submit.textContent = "Vào lớp";
  if (r === null) return;
  if (!r.ok) {
    feedback(r.error, "error");
    code.focus();
    return;
  }
  const name = r.data.class ? r.data.class.name : "";
  feedback(r.data.joined ? `Đã vào lớp “${name}”.` : `Bạn đã ở trong lớp “${name}”.`, "success");
  form.reset();
  refreshBadges();
  await load();
  code.focus();
});

// ------------------------------------------------------------------ leave
const dialog = $("leave-dialog");
const stay = $("stay");
const confirmLeave = $("confirm-leave");
let leaving = null; // { id, trigger }
function openLeave(button) {
  leaving = { id: button.dataset.leave, trigger: button };
  $("leave-title").textContent = `Rời lớp “${button.dataset.name}”?`;
  $("leave-error").textContent = "";
  stay.disabled = confirmLeave.disabled = false;
  confirmLeave.textContent = "Rời lớp";
  dialog.showModal();
  stay.focus();
}
stay.addEventListener("click", () => dialog.close());
// Escape closes the dialog, but not once the request is on its way.
dialog.addEventListener("cancel", (e) => {
  if (confirmLeave.disabled) e.preventDefault();
});
dialog.addEventListener("close", () => {
  if (leaving && leaving.trigger.isConnected) leaving.trigger.focus();
  leaving = null;
});
confirmLeave.addEventListener("click", async () => {
  if (!leaving || confirmLeave.disabled) return;
  const id = leaving.id;
  stay.disabled = confirmLeave.disabled = true;
  confirmLeave.textContent = "Đang rời lớp…";
  const r = await call(`${base(id)}/leave`, {});
  if (r === null) return;
  stay.disabled = confirmLeave.disabled = false;
  confirmLeave.textContent = "Rời lớp";
  if (!r.ok) {
    $("leave-error").textContent = r.error;
    return;
  }
  leaving = null; // the row is gone: focus goes to the list's heading
  dialog.close();
  window.toast("Đã rời lớp.", "ok");
  refreshBadges();
  await load();
  $("mine-h").focus();
});

document.addEventListener("click", (e) => {
  const b = e.target.closest("button");
  if (!b) return;
  if (b.dataset.accept) answer("accept", b.dataset.accept);
  else if (b.dataset.decline) answer("decline", b.dataset.decline);
  else if (b.dataset.leave) openLeave(b);
  else if (b.dataset.retry) {
    delete rowErrors[b.dataset.retry];
    render();
    const again = document.querySelector(`[data-accept="${CSS.escape(b.dataset.retry)}"]`);
    if (again) again.focus();
  } else if (b.hasAttribute("data-reload")) load();
  else if (b.hasAttribute("data-focus-code")) code.focus();
});

load();
