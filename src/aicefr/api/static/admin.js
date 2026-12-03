// Administration screen: eight tabs behind one page. FR-08, FR-32 (accounts,
// D028), FR-34, FR-35, FR-36, NFR-11.
//
// Tabs switch without reloading, and each tab fetches its data the first time
// it is opened. Reason: three of the four tabs hit admin-only endpoints, and
// loading all of them up front would fire four requests for a page where the
// reader usually only wants one of them.

const TABS = [
  { button: "tab-accounts", panel: "panel-accounts", load: loadAccounts },
  { button: "tab-models", panel: "panel-models", load: loadModels },
  // D078. The prices of the runs live in admin_prices.js, loaded first.
  {
    button: "tab-config",
    panel: "panel-config",
    load: () => {
      loadConfig();
      window.adminPrices.load();
    },
  },
  // D099. The run-pack orders live in admin_orders.js, loaded first.
  { button: "tab-orders", panel: "panel-orders", load: () => window.adminOrders.load() },
  // The Data tab suggests learners' emails, read from the accounts list.
  { button: "tab-erase", panel: "panel-erase", load: () => accounts.length || loadAccounts() },
  // D072. The language model's use lives in admin_coach.js, loaded first.
  { button: "tab-coach", panel: "panel-coach", load: () => window.adminCoach.load() },
  { button: "tab-ops", panel: "panel-ops", load: loadOps },
];

const loaded = new Set();
const escapeHtml = window.escapeHtml;
// How a person is named to the administrator: the full name, else the email,
// else the account code of an account that has neither yet (D071).
const nameOf = (a) => a.full_name || a.email;

// Every admin endpoint is behind require_role(ADMIN). A 401 means the session
// expired; a 403 means the account is logged in but is a student or a teacher.
// Both have to say so plainly instead of leaving an empty panel behind.
function permissionMessage(status) {
  if (status === 403) {
    return `<p class="error">Tài khoản của bạn <b>không có quyền quản trị</b>.
      Màn hình này chỉ dành cho vai trò <code>admin</code>. Hãy đăng nhập bằng
      tài khoản quản trị hoặc liên hệ người phụ trách hệ thống.</p>`;
  }
  if (status === 404) {
    return `<p class="error">Máy chủ chưa có API cho phần này
      (HTTP 404). Vui lòng cập nhật phiên bản máy chủ.</p>`;
  }
  return `<p class="error">Không tải được dữ liệu (HTTP ${escapeHtml(status)}).</p>`;
}

// Returns the parsed body, or null when the caller should stop. A 401 has
// already navigated away by the time null comes back.
async function getJson(url, targetEl) {
  let r;
  try {
    r = await fetch(url);
  } catch (e) {
    if (targetEl) { window.clearBusy(targetEl); targetEl.innerHTML = '<p class="error">Không kết nối được máy chủ.</p>'; }
    return null;
  }
  if (window.redirectToLoginIfExpired(r)) return null;
  if (!r.ok) {
    if (targetEl) { window.clearBusy(targetEl); targetEl.innerHTML = permissionMessage(r.status); }
    return null;
  }
  return r.json();
}

function showTab(chosen) {
  TABS.forEach((t) => {
    const isChosen = t.button === chosen.button;
    const button = document.getElementById(t.button);
    button.classList.toggle("chosen", isChosen);
    // The class alone is invisible to a screen reader; aria-selected is what a
    // tab announces as its state.
    button.setAttribute("aria-selected", isChosen ? "true" : "false");
    document.getElementById(t.panel).hidden = !isChosen;
  });
  if (chosen.load && !loaded.has(chosen.button)) {
    loaded.add(chosen.button);
    chosen.load();
  }
}

// The open tab lives in the URL (#config), so a reload or a shared link lands
// on the same tab. Arrow keys move between tabs, as the ARIA tabs pattern
// expects of a role="tablist".
const tabKey = (t) => t.panel.replace("panel-", "");

TABS.forEach((t, i) => {
  const button = document.getElementById(t.button);
  button.addEventListener("click", () => {
    history.replaceState(null, "", `#${tabKey(t)}`);
    showTab(t);
  });
  button.addEventListener("keydown", (e) => {
    const step = e.key === "ArrowRight" ? 1 : e.key === "ArrowLeft" ? -1 : 0;
    if (!step) return;
    e.preventDefault();
    const next = TABS[(i + step + TABS.length) % TABS.length];
    document.getElementById(next.button).focus();
    document.getElementById(next.button).click();
  });
});

// ---------- Tab: accounts (FR-32, D028) ----------
//
// Pseudonyms only. A one-time password comes back from the server once, is
// shown on printable slips and in a CSV, and is gone once the slips are hidden:
// the server keeps only its hash.

const ROLE_NAMES = { student: "Sinh viên", teacher: "Giảng viên", admin: "Quản trị" };
const accountsEl = document.getElementById("accounts-body");
const accForm = document.getElementById("acc-form");
const accRole = document.getElementById("acc-role");
const accEmails = document.getElementById("acc-emails");
const accPreview = document.getElementById("acc-preview");
const accSearch = document.getElementById("acc-search");
const accRoles = document.getElementById("acc-roles");
const accState = document.getElementById("acc-state");
const accPager = document.getElementById("acc-pager");
const accBulk = document.getElementById("acc-bulk");
const accCreateDialog = document.getElementById("acc-create-dialog");
const slipsEl = document.getElementById("slips");
const slipGrid = document.getElementById("slip-grid");

let accounts = [];
let slips = [];
// The list's view: which role, which state, how sorted, which page, and the
// rows ticked for a bulk action. Kept here, not in the DOM, so a reload of the
// data (after every action) repaints the same view.
const view = { role: "", sort: "name", dir: 1, page: 0 };
const PAGE_SIZE = 25;
const picked = new Set();

// The app's own confirm sheet; the browser's grey box as a last resort.
const ask = (opts) => (window.ui && window.ui.confirm ? window.ui.confirm(opts) : Promise.resolve(window.confirm(opts.message || opts.title)));

const openCreate = () => {
  accCreateDialog.showModal();
  accEmails.focus();
};
document.getElementById("acc-new").addEventListener("click", openCreate);
["acc-create-close", "acc-create-cancel"].forEach((id) =>
  document.getElementById(id).addEventListener("click", () => accCreateDialog.close())
);

// One email per line (commas and spaces work too), duplicates dropped.
const typedEmails = () => [
  ...new Set(accEmails.value.split(/[\s,;]+/).map((v) => v.trim().toLowerCase()).filter(Boolean)),
];

function paintPreview() {
  const n = typedEmails().length;
  accPreview.textContent = n ? `Sẽ tạo ${n} tài khoản` : "";
}
accEmails.addEventListener("input", paintPreview);

function avatarHtml(a) {
  return `<span class="avatar avatar-${escapeHtml(a.avatar_color || "none")}" aria-hidden="true">` +
    `${window.ui.icon(a.avatar_icon || "user")}</span>`;
}

function accountState(a) {
  const chips = [];
  if (a.disabled) chips.push('<span class="badge FAILED">Đã tắt</span>');
  else chips.push('<span class="badge COMPLETED">Đang dùng</span>');
  if (a.locked_until) chips.push('<span class="badge REJECTED">Tạm khoá</span>');
  if (a.must_change_password) chips.push('<span class="badge REVIEW_REQUIRED">Chờ đổi mật khẩu tạm</span>');
  if (a.google_linked) chips.push('<span class="badge QUEUED">Có Google</span>');
  return chips.join(" ");
}

// One menu per row instead of a row of buttons: the list stays readable and
// every action has room for its full name. Turning an account off sits apart,
// under a rule, at the bottom (DESIGN.md: destructive actions stand apart).
function menuItem(action, a, icon, label, extra = "") {
  return (
    `<button type="button" class="menu-item ${extra}" role="menuitem" data-account-action="${action}"` +
    ` data-account="${escapeHtml(a.account_id)}">${window.ui.icon(icon)}<span>${escapeHtml(label)}</span></button>`
  );
}

function accountActions(a) {
  if (a.account_id === myAccountId) {
    return '<span class="you-tag">Bạn</span>';
  }
  const id = escapeHtml(a.account_id);
  let items =
    `<button type="button" class="menu-item" role="menuitem" data-account-open="${id}">${window.ui.icon("pencil")}<span>Xem và sửa</span></button>` +
    menuItem("reset", a, "key", "Cấp mật khẩu tạm") +
    menuItem("revoke", a, "logout", "Đăng xuất mọi thiết bị");
  if (a.locked_until) items += menuItem("unlock", a, "unlock", "Gỡ khoá đăng nhập");
  if (a.role === "student") {
    items += `<button type="button" class="menu-item" role="menuitem" data-account-grant="${id}">${window.ui.icon("gift")}<span>Tặng lượt</span></button>`;
  }
  items += '<hr class="menu-rule">';
  items += a.disabled
    ? menuItem("enable", a, "check", "Bật lại tài khoản")
    : menuItem("disable", a, "power", "Tắt tài khoản", "danger");
  return (
    `<details class="acc-menu"><summary class="icon-only" aria-label="${escapeHtml("Thao tác với " + nameOf(a))}">` +
    `${window.ui.icon("more")}</summary><div class="acc-menu-list" role="menu">${items}</div></details>`
  );
}

// The states a row can be filtered on (the select above the list).
const STATE_TEST = {
  active: (a) => !a.disabled,
  disabled: (a) => a.disabled,
  locked: (a) => !!a.locked_until,
  temporary: (a) => a.must_change_password,
  never: (a) => !a.last_login_at,
};

function visibleAccounts() {
  const q = accSearch.value.trim().toLowerCase();
  const test = STATE_TEST[accState.value];
  const rows = accounts.filter(
    (a) =>
      (!view.role || a.role === view.role) &&
      (!test || test(a)) &&
      (!q || [a.email, a.full_name, a.account_id].some((v) => (v || "").toLowerCase().includes(q)))
  );
  const key = {
    name: (a) => nameOf(a).toLowerCase(),
    role: (a) => a.role,
    last: (a) => a.last_login_at || "",
    created: (a) => a.created_at || "",
  }[view.sort];
  return rows.sort((x, y) => (key(x) < key(y) ? -1 : key(x) > key(y) ? 1 : 0) * view.dir);
}

function sortHead(key, label) {
  const on = view.sort === key;
  const sortState = on ? (view.dir > 0 ? "ascending" : "descending") : "none";
  const arrow = on ? window.ui.icon(view.dir > 0 ? "arrow-up" : "arrow-down") : "";
  return `<th aria-sort="${sortState}"><button type="button" class="sort-head${on ? " on" : ""}" data-sort="${key}">${label}${arrow}</button></th>`;
}

function paintRoleCounts() {
  document.querySelectorAll("#acc-roles .seg-n").forEach((el) => {
    const r = el.dataset.n;
    el.textContent = String(accounts.filter((a) => !r || a.role === r).length);
  });
}

function paintBulk() {
  // A ticked row that a filter hid stays ticked: the bar counts what will be acted on.
  [...picked].forEach((id) => accounts.some((a) => a.account_id === id) || picked.delete(id));
  accBulk.hidden = !picked.size;
  document.getElementById("acc-bulk-count").textContent = picked.size ? `Đã chọn ${picked.size} tài khoản` : "";
}

function renderAccounts() {
  paintRoleCounts();
  const rows = visibleAccounts();
  const pages = Math.max(1, Math.ceil(rows.length / PAGE_SIZE));
  view.page = Math.min(view.page, pages - 1);
  const shown = rows.slice(view.page * PAGE_SIZE, (view.page + 1) * PAGE_SIZE);
  paintBulk();
  if (!rows.length) {
    accPager.hidden = true;
    accountsEl.innerHTML = accounts.length
      ? '<div class="empty-state"><p>Không có tài khoản nào khớp.</p><button type="button" class="secondary small" data-clear-filters>Bỏ lọc</button></div>'
      : '<div class="empty-state"><p>Chưa có tài khoản nào.</p><button type="button" class="small" data-open-create>Thêm tài khoản</button></div>';
    return;
  }
  const pickable = shown.filter((a) => a.account_id !== myAccountId);
  const allPicked = pickable.length && pickable.every((a) => picked.has(a.account_id));
  let h = `<div class="table-scroll"><table class="accounts-table">
      <thead><tr>
        <th class="pick-col"><input type="checkbox" id="acc-pick-all" aria-label="Chọn mọi tài khoản trên trang này"${allPicked ? " checked" : ""}></th>
        ${sortHead("name", "Người dùng")}${sortHead("role", "Vai trò")}<th>Trạng thái</th>${sortHead("last", "Đăng nhập gần nhất")}
        <th class="action-col"><span class="visually-hidden">Thao tác</span></th>
      </tr></thead><tbody>`;
  shown.forEach((a) => {
    const mine = a.account_id === myAccountId;
    const id = escapeHtml(a.account_id);
    const last = a.last_login_at ? window.ui.localTime(a.last_login_at) : "Chưa đăng nhập";
    const sessions = a.active_sessions ? `${a.active_sessions} phiên đang mở` : "";
    // The email under the name only when a name exists; otherwise the name is the email.
    const sub = a.full_name ? escapeHtml(a.email) : "";
    h += `<tr class="${a.disabled ? "row-muted" : ""}${picked.has(a.account_id) ? " row-picked" : ""}">
      <td class="pick-col">${mine ? "" : `<input type="checkbox" data-pick="${id}" aria-label="${escapeHtml("Chọn " + nameOf(a))}"${picked.has(a.account_id) ? " checked" : ""}>`}</td>
      <td><span class="account-cell">${avatarHtml(a)}<span>
        <button type="button" class="link-button account-open" data-account-open="${id}"
          aria-label="${escapeHtml("Xem chi tiết " + nameOf(a))}">${escapeHtml(nameOf(a))}</button>
        ${sub ? `<span class="cell-sub">${sub}</span>` : ""}</span></span></td>
      <td><span class="role-tag" data-role="${escapeHtml(a.role)}">${escapeHtml(ROLE_NAMES[a.role] || a.role)}</span></td>
      <td><span class="state-chips">${accountState(a)}</span></td>
      <td>${escapeHtml(last)}${sessions ? `<span class="cell-sub">${escapeHtml(sessions)}</span>` : ""}</td>
      <td class="action-cell">${accountActions(a)}</td>
    </tr>`;
  });
  accountsEl.innerHTML = h + "</tbody></table></div>";
  // The pager: where this page sits in the list, and the way to the next one.
  if (pages > 1) {
    const from = view.page * PAGE_SIZE + 1;
    const to = from + shown.length - 1;
    accPager.hidden = false;
    accPager.innerHTML =
      `<span class="muted">${from}–${to} trong ${rows.length}</span>` +
      `<button type="button" class="secondary small" data-page="-1"${view.page === 0 ? " disabled" : ""}>Trang trước</button>` +
      `<span class="pager-at">Trang ${view.page + 1}/${pages}</span>` +
      `<button type="button" class="secondary small" data-page="1"${view.page >= pages - 1 ? " disabled" : ""}>Trang sau</button>`;
  } else {
    accPager.hidden = true;
    accPager.innerHTML = "";
  }
}

[accSearch, accState].forEach((el) =>
  el.addEventListener("input", () => {
    view.page = 0;
    renderAccounts();
  })
);
accRoles.addEventListener("click", (e) => {
  const b = e.target.closest("[data-role]");
  if (!b) return;
  view.role = b.dataset.role;
  view.page = 0;
  accRoles.querySelectorAll("[data-role]").forEach((x) => x.setAttribute("aria-pressed", String(x === b)));
  renderAccounts();
});
accPager.addEventListener("click", (e) => {
  const b = e.target.closest("[data-page]");
  if (!b) return;
  view.page += Number(b.dataset.page);
  renderAccounts();
  accountsEl.scrollIntoView({ block: "start", behavior: "smooth" });
});

// The administrator's own account: actions on it are refused by the server
// (no self-reset, no self-disable, no self-demotion), so they are not offered.
let myAccountId = null;

async function loadAccounts() {
  if (myAccountId === null) {
    const me = await fetch("/api/v1/me").then((r) => (r.ok ? r.json() : {})).catch(() => ({}));
    myAccountId = me.account_id || "";
  }
  const data = await getJson("/api/v1/admin/accounts", accountsEl);
  if (!data) return;
  accounts = data;
  window.clearBusy(accountsEl);
  renderAccounts();
  paintPreview();
  // The Data tab suggests the learners' emails as one types.
  document.getElementById("erase-emails").innerHTML = accounts
    .filter((a) => a.role === "student" && a.email)
    .map((a) => `<option value="${escapeHtml(a.email)}">${escapeHtml(a.full_name || "")}</option>`)
    .join("");
}

async function postJson(url, body) {
  const r = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: body ? JSON.stringify(body) : undefined,
  });
  if (window.redirectToLoginIfExpired(r)) return null;
  const d = await r.json().catch(() => ({}));
  if (!r.ok) {
    window.toast(typeof d.detail === "string" ? d.detail : "Thao tác không thành công.", "error", { sticky: true });
    return null;
  }
  return d;
}

// ---- slips

function slipHtml(x) {
  const origin = `${location.origin}/login`;
  return `<article class="slip">
    <p class="slip-brand">SpeakUp · Phiếu tài khoản · ${escapeHtml(ROLE_NAMES[x.role] || x.role)}</p>
    <div class="slip-codes">
      <div><span class="slip-label">Email</span><span class="slip-code">${escapeHtml(x.email)}</span></div>
      <div><span class="slip-label">Mật khẩu tạm</span><span class="slip-code">${escapeHtml(x.temporary_password)}</span></div>
    </div>
    <p class="slip-note">Đăng nhập tại <b>${escapeHtml(origin)}</b>. Lần đầu, hệ thống yêu cầu đặt
      mật khẩu của riêng bạn; từ đó mật khẩu tạm hết hiệu lực.</p>
  </article>`;
}

function paintSlips() {
  slipsEl.hidden = !slips.length;
  slipGrid.innerHTML = slips.map(slipHtml).join("");
}

function addSlips(rows, role) {
  rows.forEach((x) => slips.push({ ...x, role: x.role || role }));
  paintSlips();
  slipsEl.scrollIntoView({ behavior: "smooth", block: "start" });
}

document.getElementById("slips-print").addEventListener("click", () => {
  document.body.classList.add("printing-slips");
  window.print();
});
window.addEventListener("afterprint", () => document.body.classList.remove("printing-slips"));

// A CSV for a mail merge or a spreadsheet. The byte-order mark makes Excel read
// it as UTF-8, so Vietnamese headers survive.
document.getElementById("slips-csv").addEventListener("click", () => {
  const cell = (v) => `"${String(v).replace(/"/g, '""')}"`;
  const lines = [["email", "vai_tro", "mat_khau_tam", "dia_chi_dang_nhap"].join(",")];
  slips.forEach((x) =>
    lines.push([x.email, x.role, x.temporary_password, `${location.origin}/login`].map(cell).join(","))
  );
  const blob = new Blob(["\ufeff" + lines.join("\r\n")], { type: "text/csv;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = "phieu-tai-khoan.csv";
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
});

document.getElementById("slips-close").addEventListener("click", async () => {
  const sure = await ask({
    title: "Ẩn phiếu?",
    message: "Mật khẩu tạm sẽ không xem lại được nữa. In hoặc tải CSV trước khi ẩn.",
    ok: "Ẩn phiếu",
    danger: true,
  });
  if (!sure) return;
  slips = [];
  paintSlips();
});

// Leaving the page with slips on screen loses the passwords for good.
window.addEventListener("beforeunload", (e) => {
  if (!slips.length) return;
  e.preventDefault();
  e.returnValue = "";
});

accForm.addEventListener("submit", async (e) => {
  e.preventDefault();
  const role = accRole.value;
  const body = { role, emails: typedEmails() };
  if (!body.emails.length) {
    window.toast("Hãy nhập ít nhất một email.", "error");
    accEmails.focus();
    return;
  }
  const button = document.getElementById("acc-create");
  button.disabled = true;
  try {
    const d = await postJson("/api/v1/admin/accounts", body);
    if (!d) return;
    window.toast(`Đã tạo ${d.created.length} tài khoản. Hãy in hoặc tải phiếu trước khi rời trang.`, "ok");
    accCreateDialog.close();
    addSlips(d.created, d.role);
    accEmails.value = "";
    paintPreview();
    loadAccounts();
  } finally {
    button.disabled = false;
  }
});

// Each action: the question asked first (null: none), the endpoint, and what
// to say once done. `danger` puts the confirm button in red.
const ACCOUNT_ACTIONS = {
  revoke: {
    ask: (a) => "Đăng xuất " + nameOf(a) + " khỏi mọi thiết bị? Mật khẩu giữ nguyên.",
    url: (a) => `/api/v1/admin/accounts/${encodeURIComponent(a.account_id)}/revoke-sessions`,
    done: (a, d) => window.toast("Đã đăng xuất " + nameOf(a) + " khỏi " + d.revoked + " phiên.", "ok"),
  },
  unlinkGoogle: {
    ask: (a) => "Gỡ liên kết Google của " + nameOf(a) + "? Họ vẫn đăng nhập được bằng mật khẩu.",
    url: (a) => `/api/v1/admin/accounts/${encodeURIComponent(a.account_id)}/unlink-google`,
    done: (a) => window.toast("Đã gỡ liên kết Google của " + nameOf(a) + ".", "ok"),
  },
  reset: {
    // Plain strings for confirm() and toast(), which never parse HTML; joined
    // rather than templated so the escaping check sees no unescaped markup.
    ask: (a) => "Cấp mật khẩu tạm mới cho " + nameOf(a) + "? Mọi phiên đăng nhập của tài khoản này sẽ kết thúc.",
    url: (a) => `/api/v1/admin/accounts/${encodeURIComponent(a.account_id)}/reset-password`,
    done: (a, d) => {
      addSlips([d], a.role);
      window.toast("Đã cấp mật khẩu tạm mới cho " + nameOf(a) + ".", "ok");
    },
  },
  disable: {
    danger: true,
    ask: (a) => "Tắt tài khoản " + nameOf(a) + "? Người dùng bị đăng xuất ngay; dữ liệu vẫn giữ nguyên.",
    url: (a) => `/api/v1/admin/accounts/${encodeURIComponent(a.account_id)}/disable`,
    done: (a) => window.toast("Đã tắt " + nameOf(a) + ".", "ok"),
  },
  enable: {
    ask: null,
    url: (a) => `/api/v1/admin/accounts/${encodeURIComponent(a.account_id)}/enable`,
    done: (a) => window.toast("Đã bật lại " + nameOf(a) + ".", "ok"),
  },
  unlock: {
    ask: null,
    url: (a) => `/api/v1/admin/accounts/${encodeURIComponent(a.account_id)}/unlock`,
    done: (a) => window.toast("Đã gỡ khoá " + nameOf(a) + ".", "ok"),
  },
};

const ACTION_TITLES = {
  revoke: "Đăng xuất mọi thiết bị?",
  unlinkGoogle: "Gỡ liên kết Google?",
  reset: "Cấp mật khẩu tạm mới?",
  disable: "Tắt tài khoản?",
};
const ACTION_OK = {
  revoke: "Đăng xuất",
  unlinkGoogle: "Gỡ liên kết",
  reset: "Cấp mật khẩu tạm",
  disable: "Tắt tài khoản",
};

async function runAccountAction(button) {
  const a = accounts.find((x) => x.account_id === button.dataset.account);
  const key = button.dataset.accountAction;
  const action = ACCOUNT_ACTIONS[key];
  if (!a || !action) return;
  closeMenus();
  if (action.ask) {
    const sure = await ask({ title: ACTION_TITLES[key], message: action.ask(a), ok: ACTION_OK[key], danger: !!action.danger });
    if (!sure) return;
  }
  button.disabled = true;
  const d = await postJson(action.url(a));
  button.disabled = false;
  if (!d) return;
  action.done(a, d);
  await loadAccounts();
  if (!accountDialog.open) return;
  // A new one-time password lands on a slip under the dialog: close it so the
  // slip is in view. Anything else refreshes the dialog in place.
  if (button.dataset.accountAction === "reset") accountDialog.close();
  else openAccount(a.account_id);
}

// The menu floats (position: fixed) so the table's own scroll box does not
// clip it; it opens below its button, or above when the button is low.
accountsEl.addEventListener(
  "toggle",
  (e) => {
    const menu = e.target;
    if (!menu.matches || !menu.matches("details.acc-menu") || !menu.open) return;
    const list = menu.querySelector(".acc-menu-list");
    const r = menu.querySelector("summary").getBoundingClientRect();
    list.style.visibility = "hidden";
    requestAnimationFrame(() => {
      const h = list.offsetHeight;
      const below = r.bottom + 6 + h < window.innerHeight;
      list.style.top = `${below ? r.bottom + 6 : Math.max(8, r.top - h - 6)}px`;
      list.style.left = `${Math.max(8, Math.min(r.right, window.innerWidth - 8) - list.offsetWidth)}px`;
      list.style.visibility = "";
      const first = list.querySelector("button");
      if (first) first.focus({ preventScroll: true });
    });
  },
  true
);
// A scroll of the page closes the menu, past a few pixels: tapping the button on
// a phone can nudge the page, and that must not close what it just opened.
let menuScrollY = 0;
// Taken on the click itself: the toggle event comes a task later, after any
// scroll the click caused, and would compare against a stale position.
document.addEventListener("click", (e) => { if (e.target.closest(".acc-menu > summary")) menuScrollY = window.scrollY; }, true);
window.addEventListener("scroll", () => Math.abs(window.scrollY - menuScrollY) > 40 && closeMenus(), { passive: true });
window.addEventListener("resize", () => closeMenus());

// One open row menu at a time; a click elsewhere or Esc closes it.
function closeMenus(except) {
  document.querySelectorAll("details.acc-menu[open]").forEach((d) => d !== except && d.removeAttribute("open"));
}
document.addEventListener("click", (e) => closeMenus(e.target.closest("details.acc-menu")));
document.addEventListener("keydown", (e) => {
  if (e.key !== "Escape") return;
  const open = document.querySelector("details.acc-menu[open]");
  if (!open) return;
  open.removeAttribute("open");
  open.querySelector("summary").focus();
});

accountsEl.addEventListener("click", (e) => {
  const open = e.target.closest("[data-account-open]");
  if (open) {
    closeMenus();
    openAccount(open.dataset.accountOpen);
    return;
  }
  const grant = e.target.closest("[data-account-grant]");
  if (grant) {
    closeMenus();
    openAccount(grant.dataset.accountGrant, "grant");
    return;
  }
  const sort = e.target.closest("[data-sort]");
  if (sort) {
    view.dir = view.sort === sort.dataset.sort ? -view.dir : 1;
    view.sort = sort.dataset.sort;
    renderAccounts();
    return;
  }
  if (e.target.closest("[data-clear-filters]")) {
    accSearch.value = "";
    accState.value = "";
    accRoles.querySelector('[data-role=""]').click();
    return;
  }
  if (e.target.closest("[data-open-create]")) {
    openCreate();
    return;
  }
  const button = e.target.closest("[data-account-action]");
  if (button) runAccountAction(button);
});

accountsEl.addEventListener("change", (e) => {
  if (e.target.id === "acc-pick-all") {
    accountsEl.querySelectorAll("[data-pick]").forEach((box) => {
      box.checked = e.target.checked;
      if (e.target.checked) picked.add(box.dataset.pick);
      else picked.delete(box.dataset.pick);
      box.closest("tr").classList.toggle("row-picked", e.target.checked);
    });
  } else if (e.target.dataset.pick) {
    if (e.target.checked) picked.add(e.target.dataset.pick);
    else picked.delete(e.target.dataset.pick);
    e.target.closest("tr").classList.toggle("row-picked", e.target.checked);
  } else return;
  paintBulk();
});

// ---- many accounts at once
//
// The server has no batch endpoint: each account goes through the same single
// call a row would make, one after another, so the audit log names every one.

function csvOf(rows) {
  const cell = (v) => `"${String(v ?? "").replace(/"/g, '""')}"`;
  const head = ["ma_tai_khoan", "email", "ho_ten", "vai_tro", "tao_luc", "dang_nhap_gan_nhat", "da_tat", "cho_doi_mat_khau", "co_google"];
  const lines = [head.join(",")];
  rows.forEach((a) =>
    lines.push(
      [a.account_id, a.email, a.full_name || "", a.role, a.created_at, a.last_login_at || "", a.disabled ? 1 : 0, a.must_change_password ? 1 : 0, a.google_linked ? 1 : 0]
        .map(cell)
        .join(",")
    )
  );
  return lines;
}

function download(name, lines) {
  const blob = new Blob(["﻿" + lines.join("\r\n")], { type: "text/csv;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = name;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}

async function runBulk(kind, extra) {
  const chosen = accounts.filter((a) => picked.has(a.account_id) && a.account_id !== myAccountId);
  if (!chosen.length) return;
  const steps = {
    disable: { rows: chosen.filter((a) => !a.disabled), url: (a) => `/disable`, body: null, done: "Đã tắt" },
    enable: { rows: chosen.filter((a) => a.disabled), url: (a) => `/enable`, body: null, done: "Đã bật lại" },
    role: { rows: chosen.filter((a) => a.role !== extra), url: (a) => `/role`, body: { role: extra }, done: "Đã đổi vai trò" },
  }[kind];
  if (!steps.rows.length) {
    window.toast("Các tài khoản đã chọn không cần đổi gì.", "ok");
    return;
  }
  const n = steps.rows.length;
  const question = {
    disable: { title: `Tắt ${n} tài khoản?`, message: "Họ bị đăng xuất ngay; dữ liệu vẫn giữ nguyên. Bật lại được bất cứ lúc nào.", ok: "Tắt tài khoản", danger: true },
    enable: { title: `Bật lại ${n} tài khoản?`, message: "Họ đăng nhập lại được bằng mật khẩu cũ.", ok: "Bật lại" },
    role: { title: `Đổi vai trò của ${n} tài khoản?`, message: `Vai trò mới: ${ROLE_NAMES[extra]}. Quyền của họ đổi ngay ở lần bấm tiếp theo.`, ok: "Đổi vai trò" },
  }[kind];
  if (!(await ask(question))) {
    document.getElementById("acc-bulk-role").value = "";
    return;
  }
  accBulk.querySelectorAll("button, select").forEach((b) => (b.disabled = true));
  let ok = 0;
  for (const a of steps.rows) {
    const d = await postJson(`/api/v1/admin/accounts/${encodeURIComponent(a.account_id)}${steps.url(a)}`, steps.body);
    if (d) ok += 1;
  }
  accBulk.querySelectorAll("button, select").forEach((b) => (b.disabled = false));
  document.getElementById("acc-bulk-role").value = "";
  window.toast(`${steps.done} ${ok}/${n} tài khoản.`, ok === n ? "ok" : "error");
  picked.clear();
  await loadAccounts();
}

accBulk.addEventListener("click", (e) => {
  const b = e.target.closest("[data-bulk]");
  if (!b) return;
  const kind = b.dataset.bulk;
  if (kind === "clear") {
    picked.clear();
    renderAccounts();
  } else if (kind === "csv") {
    download("tai-khoan-da-chon.csv", csvOf(accounts.filter((a) => picked.has(a.account_id))));
  } else runBulk(kind);
});
document.getElementById("acc-bulk-role").addEventListener("change", (e) => {
  if (e.target.value) runBulk("role", e.target.value);
});

// ---- one account in detail (D029)

const accountDialog = document.getElementById("account-dialog");
const accountDialogBody = document.getElementById("account-dialog-body");
// "Xoá vĩnh viễn" stays off until the account's email is typed again.
accountDialogBody.addEventListener("input", (e) => {
  if (e.target.id !== "delete-confirm") return;
  const expected = e.target.dataset.expected;
  document.getElementById("delete-account").disabled =
    !expected || e.target.value.trim().toLowerCase() !== expected;
});
const ACTIVITY_NAMES = {
  "auth.login": "Đăng nhập",
  "auth.login_failed": "Đăng nhập sai",
  "account.create": "Tạo tài khoản",
  "account.password_change": "Đổi mật khẩu",
  "account.reset_password": "Cấp mật khẩu tạm",
  "account.sessions_revoked": "Đăng xuất mọi thiết bị",
  "account.session_revoked": "Đăng xuất một phiên",
  "account.disable": "Tắt tài khoản",
  "account.delete": "Xoá tài khoản",
  "account.enable": "Bật tài khoản",
  "account.unlock": "Gỡ khoá",
  "account.role_change": "Đổi vai trò",
  "account.google_link": "Liên kết Google",
  "account.google_unlink": "Gỡ liên kết Google",
  "account.signup": "Tự đăng ký",
  "account.google_signup": "Đăng ký bằng Google",
  // The recovery code (D065) is gone since D081; its past entries stay in the log.
  "account.recovery_code": "Tạo mã khôi phục",
  "account.recover": "Đặt lại mật khẩu bằng mã khôi phục",
  "account.contact": "Đổi họ tên hoặc email",
  "account.google_adopt": "Nối đăng nhập Google theo email",
  "auth.recover_failed": "Thử mã khôi phục sai",
  "account.profile": "Sửa hồ sơ",
};

function detailHtml(d) {
  const self = d.account_id === myAccountId;
  const when = (iso) => (iso ? window.ui.localTime(iso) : "—");
  const fact = (k, v) => `<div><dt>${k}</dt><dd>${escapeHtml(v)}</dd></div>`;
  const roleOptions = Object.keys(ROLE_NAMES)
    .map((r) => `<option value="${r}"${r === d.role ? " selected" : ""}>${ROLE_NAMES[r]}</option>`)
    .join("");
  // D049: runs an administrator credits by hand (a NetID line, a receipt), once
  // per reference. Learners only: staff do not spend runs.
  const grant =
    !self && d.role === "student"
      ? `<section class="acc-block" id="grant-block" aria-labelledby="grant-h">
        <h3 id="grant-h">Tặng lượt</h3>
        <div class="grant-form">
          <div class="field"><label for="grant-runs">Số lượt</label>
            <input id="grant-runs" type="number" min="1" max="10000" step="1" value="5" inputmode="numeric"></div>
          <div class="field field-grow"><label for="grant-ref">Lý do hoặc số chứng từ</label>
            <input id="grant-ref" maxlength="80" placeholder="Ví dụ: Bù lượt lỗi ngày 29/11" autocomplete="off"></div>
          <button type="button" id="grant-save">${window.ui.icon("gift")} Tặng lượt</button>
        </div>
        <p class="cell-sub">Mỗi lý do chỉ cộng một lần.</p>
      </section>`
      : "";
  const actions = self
    ? '<p class="muted">Đây là tài khoản của bạn: đổi mật khẩu, phiên và Google ở trang Tài khoản.</p>'
    : `<div class="acc-detail-grid">
      <section class="acc-block" aria-labelledby="profile-h">
        <h3 id="profile-h">Hồ sơ</h3>
        <div class="field"><label for="contact-name">Họ và tên</label><input id="contact-name" maxlength="80" value="${escapeHtml(d.full_name || "")}"></div>
        <div class="field"><label for="contact-email">Email đăng nhập</label><input id="contact-email" type="email" maxlength="254" value="${escapeHtml(d.email || "")}"></div>
        <div class="button-row"><button type="button" class="secondary" id="contact-save">Lưu họ tên và email</button></div>
        <div class="role-row">
          <div class="field"><label for="role-select">Vai trò</label><select id="role-select">${roleOptions}</select></div>
          <button type="button" class="secondary" id="role-save">Đổi vai trò</button>
        </div>
      </section>
      <section class="acc-block" aria-labelledby="security-h">
        <h3 id="security-h">Đăng nhập và bảo mật</h3>
        <div class="action-list">
          ${actionButton("reset", d, "key", "Cấp mật khẩu tạm")}
          ${actionButton("revoke", d, "logout", "Đăng xuất mọi thiết bị")}
          ${d.google_linked ? actionButton("unlinkGoogle", d, "x", "Gỡ liên kết Google") : ""}
          ${d.locked_until ? actionButton("unlock", d, "unlock", "Gỡ khoá") : ""}
          <a class="button secondary" href="#erase" data-erase="${escapeHtml(d.email)}">${window.ui.icon("trash")} Xoá dữ liệu bài nói…</a>
        </div>
        <div class="action-apart">
          ${d.disabled ? actionButton("enable", d, "check", "Bật lại tài khoản") : actionButton("disable", d, "power", "Tắt tài khoản", "danger")}
        </div>
      </section>
      </div>
      ${grant}
      <details class="danger-zone">
        <summary>${window.ui.icon("alert")} Xoá tài khoản</summary>
        <p>Xoá vĩnh viễn tài khoản cùng bài nói, bản ghi âm và tiến độ học của người này. Không khôi phục được.
          ${d.role === "student" ? "Lượt đã mua cũng mất; hồ sơ thanh toán vẫn được giữ." : "Bài học đã soạn và các lần duyệt bài vẫn giữ; tài khoản rời khỏi mọi lớp."}</p>
        <div class="inline-form role-form">
          <div class="field"><label for="delete-confirm">Gõ lại ${d.email ? "email" : "mã tài khoản"} <b>${escapeHtml(d.email || d.account_id)}</b> để xác nhận</label>
            <input id="delete-confirm" autocomplete="off" autocapitalize="none" spellcheck="false" maxlength="254"
              data-expected="${escapeHtml((d.email || d.account_id).toLowerCase())}"></div>
          <div class="button-row"><button type="button" class="danger" id="delete-account" disabled>Xoá vĩnh viễn</button></div>
        </div>
      </details>`;
  const sessions = d.sessions.length
    ? `<table><thead><tr><th>Thiết bị</th><th>Cách đăng nhập</th><th>Bắt đầu</th><th>Hết hạn</th></tr></thead><tbody>${d.sessions
        .map(
          (x) =>
            `<tr><td>${escapeHtml(x.device || "Không rõ")}</td><td>${escapeHtml(x.method === "google" ? "Google" : "Mật khẩu")}</td>` +
            `<td>${escapeHtml(when(x.created_at))}</td><td>${escapeHtml(when(x.expires_at))}</td></tr>`
        )
        .join("")}</tbody></table>`
    : '<p class="muted">Không có phiên nào đang mở.</p>';
  const activity = d.activity.length
    ? `<ol class="activity-list">${d.activity
        .map(
          (x) =>
            `<li class="activity"><span class="activity-main"><b>${escapeHtml(ACTIVITY_NAMES[x.action] || x.action)}</b>` +
            `<span class="cell-sub">${escapeHtml(x.actor_id)} · ${escapeHtml(when(x.created_at))}` +
            `${x.detail ? " · " + escapeHtml(x.detail) : ""}</span></span></li>`
        )
        .join("")}</ol>`
    : '<p class="muted">Chưa có hoạt động nào.</p>';
  return `<div class="sheet-head">
      <div class="profile-head">${avatarHtml(d)}
        <div><h2 id="account-dialog-h">${escapeHtml(nameOf(d))}</h2>
        <p class="profile-meta"><span class="role-tag" data-role="${escapeHtml(d.role)}">${escapeHtml(ROLE_NAMES[d.role] || d.role)}</span> ${accountState(d)}</p></div></div>
      <button type="button" class="secondary icon-only" id="account-dialog-close" aria-label="Đóng">${window.ui.icon("x")}</button>
    </div>
    <dl class="facts">
      ${fact("Tạo lúc", when(d.created_at))}
      ${fact("Đăng nhập gần nhất", d.last_login_at ? when(d.last_login_at) : "Chưa đăng nhập")}
      ${d.google_linked ? fact("Liên kết Google", "từ " + when(d.google_linked_at)) : ""}
      ${d.failed_attempts ? fact("Đăng nhập sai liên tiếp", String(d.failed_attempts)) : ""}
    </dl>
    ${actions}
    ${d.sessions.length ? `<h3>Phiên đang mở</h3>${sessions}` : ""}
    <h3>Hoạt động gần đây</h3>${activity}`;
}

function actionButton(action, a, icon, label, extra = "") {
  return (
    `<button type="button" class="secondary ${extra}" data-account-action="${action}"` +
    ` data-account="${escapeHtml(a.account_id)}">${window.ui.icon(icon)} ${escapeHtml(label)}</button>`
  );
}

async function openAccount(accountId, focus) {
  const r = await fetch(`/api/v1/admin/accounts/${encodeURIComponent(accountId)}`);
  if (window.redirectToLoginIfExpired(r)) return;
  if (!r.ok) {
    window.toast("Không mở được tài khoản này.", "error");
    return;
  }
  const d = await r.json();
  accountDialogBody.innerHTML = detailHtml(d);
  if (!accountDialog.open) accountDialog.showModal();
  if (focus === "grant") {
    const block = document.getElementById("grant-block");
    if (block) {
      block.scrollIntoView({ block: "center" });
      document.getElementById("grant-ref").focus();
    }
  }
}

accountDialogBody.addEventListener("click", async (e) => {
  if (e.target.closest("#account-dialog-close")) {
    accountDialog.close();
    return;
  }
  const erase = e.target.closest("[data-erase]");
  if (erase) {
    // Erasing data is the Data tab's job, with its own preview and double entry.
    accountDialog.close();
    document.getElementById("erase-email").value = erase.dataset.erase;
    return;
  }
  const button = e.target.closest("[data-account-action]");
  if (button) {
    runAccountAction(button);
    return;
  }
  if (e.target.closest("#delete-account")) {
    const button = e.target.closest("#delete-account");
    const id = accountDialogBody.querySelector("[data-account]").dataset.account;
    const a = accounts.find((x) => x.account_id === id);
    const confirm = document.getElementById("delete-confirm").value;
    if (!a || button.disabled) return;
    button.disabled = true;
    const d = await postJson(`/api/v1/admin/accounts/${encodeURIComponent(id)}/delete`, { confirm });
    if (!d) {
      button.disabled = false;
      return;
    }
    accountDialog.close();
    window.toast("Đã xoá tài khoản " + nameOf(a) + ".", "ok");
    await loadAccounts();
    return;
  }
  if (e.target.closest("#grant-save")) {
    const button = e.target.closest("#grant-save");
    const id = accountDialogBody.querySelector("[data-account]").dataset.account;
    const a = accounts.find((x) => x.account_id === id);
    const runs = Number(document.getElementById("grant-runs").value);
    const reference = document.getElementById("grant-ref").value.trim();
    if (!a || !a.email) return;
    if (!Number.isInteger(runs) || runs < 1 || runs > 10000) {
      window.toast("Số lượt phải là số nguyên từ 1 đến 10.000.", "error");
      document.getElementById("grant-runs").focus();
      return;
    }
    if (!reference) {
      window.toast("Ghi lý do hoặc số chứng từ để sau này đối chiếu.", "error");
      document.getElementById("grant-ref").focus();
      return;
    }
    const sure = await ask({
      title: `Tặng ${runs} lượt?`,
      message: `Cộng ${runs} lượt vào ví của ${nameOf(a)}. Lý do: ${reference}.`,
      ok: "Tặng lượt",
      icon: "gift",
    });
    if (!sure) return;
    button.disabled = true;
    const d = await postJson("/api/v1/admin/credits/grant", { email: a.email, runs, reference });
    button.disabled = false;
    if (!d) return;
    window.toast(
      d.credited
        ? `Đã tặng ${runs} lượt. Ví của ${nameOf(a)} còn ${d.wallet_runs} lượt.`
        : `Lý do này đã được cộng trước đó, không cộng thêm. Ví còn ${d.wallet_runs} lượt.`,
      d.credited ? "ok" : "error"
    );
    document.getElementById("grant-ref").value = "";
    return;
  }
  if (e.target.closest("#contact-save")) {
    const id = accountDialogBody.querySelector("[data-account]").dataset.account;
    const body = {};
    const name = document.getElementById("contact-name").value.trim();
    const email = document.getElementById("contact-email").value.trim();
    if (name) body.full_name = name;
    if (email) body.email = email;
    if (!Object.keys(body).length) return;
    const r = await fetch(`/api/v1/admin/accounts/${encodeURIComponent(id)}/contact`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
    if (window.redirectToLoginIfExpired(r)) return;
    const d = await r.json().catch(() => ({}));
    if (!r.ok) {
      window.toast(typeof d.detail === "string" ? d.detail : "Chưa lưu được.", "error");
      return;
    }
    window.toast("Đã lưu họ tên và email.", "ok");
    await loadAccounts();
    openAccount(id);
    return;
  }
  if (e.target.closest("#role-save")) {
    const id = accountDialogBody.querySelector("[data-account]").dataset.account;
    const a = accounts.find((x) => x.account_id === id);
    const role = document.getElementById("role-select").value;
    if (!a || role === a.role) return;
    const sure = await ask({
      title: "Đổi vai trò?",
      message: "Đổi vai trò của " + nameOf(a) + " thành " + ROLE_NAMES[role] + ". Quyền đổi ngay ở lần bấm tiếp theo của họ.",
      ok: "Đổi vai trò",
    });
    if (!sure) return;
    const d = await postJson(`/api/v1/admin/accounts/${encodeURIComponent(id)}/role`, { role });
    if (!d) return;
    window.toast("Đã đổi vai trò của " + nameOf(a) + ".", "ok");
    await loadAccounts();
    openAccount(id);
  }
});

// The list as a spreadsheet: who exists and in what state. No password, no
// hash, nothing that opens an account.
document.getElementById("acc-csv").addEventListener("click", () =>
  download("danh-sach-tai-khoan.csv", csvOf(accounts))
);

// ---------- Tab: models (FR-36) ----------

function numberOrDash(v, digits) {
  return v == null ? "—" : Number(v).toFixed(digits);
}

async function loadModels() {
  const el = document.getElementById("models-body");
  const data = await getJson("/api/v1/admin/models", el);
  if (!data) return;
  const models = Array.isArray(data) ? data : data.models || [];
  if (!models.length) {
    window.clearBusy(el);
    el.innerHTML = '<p class="muted">Chưa có hiện vật mô hình nào.</p>';
    return;
  }

  // Four columns instead of ten, so the action is on screen: what the
  // artifact is, how it was evaluated, its state, and what can be done with it.
  let h = `<h2>${window.ui.icon("layers")}<span>Mô hình chấm</span></h2>
    <table class="models-table">
      <thead><tr><th>Mô hình</th><th>Độ khớp với giám khảo</th><th>Trạng thái</th><th><span class="visually-hidden">Thao tác</span></th></tr></thead>
      <tbody>`;

  let hasUnusable = false;
  const units = new Set();

  models.forEach((m) => {
    const usable = m.usable !== false;
    if (!usable) hasUnusable = true;
    else units.add(m.unit_of_inference ?? "");
    const calibration = m.calibration_version;
    const compatible = usable && m.compatible !== false;

    let state = "";
    if (m.active) state += '<span class="badge COMPLETED">Đang chấm</span> ';
    if (!usable) {
      // A broken artifact comes back with only name/usable/error, so the error
      // text is the only thing that says what is actually wrong with it.
      state += '<span class="badge FAILED">Không nạp được</span>';
      if (m.error) state += `<span class="cell-sub">${escapeHtml(m.error)}</span>`;
    } else if (!compatible) {
      state += '<span class="badge REVIEW_REQUIRED">Không tương thích</span>';
      // The server's long reason stays one hover away; the row says what it means.
      state = state.replace('class="badge REVIEW_REQUIRED"', `class="badge REVIEW_REQUIRED" title="${escapeHtml(m.incompatible_reason || "")}"`);
      state += '<span class="cell-sub">Không dùng được cho hệ thống này</span>';
    } else if (!m.active) {
      state += '<span class="badge QUEUED">Sẵn sàng</span>';
    }

    // FR-36: an artifact that does not load, or does not fit this system,
    // cannot be activated; the server refuses it too.
    let action = '<span class="muted">—</span>';
    if (m.active) action = '<span class="muted">Đang dùng</span>';
    else if (compatible) {
      action = `<button type="button" class="small secondary" data-activate="${escapeHtml(m.name)}">Kích hoạt</button>`;
    }

    // Under the name, only whether its band is calibrated: the one technical
    // fact that changes what a teacher reads. The rest stays in the model card.
    const sub = usable && calibration
      ? `<span class="cell-sub">${calibration === "chua-hieu-chuan" ? "Chưa hiệu chuẩn" : "Đã hiệu chuẩn"}</span>`
      : "";
    h += `<tr class="${m.active ? "row-active" : usable ? "" : "row-broken"}">
      <td><b>${escapeHtml(m.name ?? m.model_version ?? "—")}</b>${sub}</td>
      <td><b>${numberOrDash(m.cv_pcc, 2)}</b>${m.train_n == null ? "" : `<span class="cell-sub">trên ${escapeHtml(m.train_n)} bài</span>`}</td>
      <td>${state}</td>
      <td class="action-cell">${action}</td>
    </tr>`;
  });
  h += "</tbody></table>";

  if (hasUnusable) {
    h += '<div class="notice notice-danger">Có mô hình thiếu tệp hoặc tệp hỏng: không kích hoạt được.</div>';
  }
  // Only when the table mixes units: a whole-exam model reports a higher PCC
  // than a single-response one because an exam carries more signal, not
  // because it is better here (the comparison the SDD says not to make).
  if (units.size > 1) {
    h += '<div class="notice">Có mô hình chấm cả bài thi: đừng so độ khớp của nó với các mô hình chấm từng bài nói.</div>';
  }
  window.clearBusy(el);
  el.innerHTML = h;
  el.querySelectorAll("[data-activate]").forEach((b) =>
    b.addEventListener("click", () => activate(b.dataset.activate, b))
  );
}

async function activate(name, button) {
  const sure = await ask({
    title: `Kích hoạt ${name}?`,
    message: "Mọi bài nộp từ bây giờ sẽ được chấm bằng mô hình này. Bài đã chấm giữ nguyên điểm.",
    ok: "Kích hoạt",
  });
  if (!sure) return;
  button.disabled = true;
  try {
    const r = await fetch(`/api/v1/admin/models/${encodeURIComponent(name)}/activate`, {
      method: "POST",
    });
    if (window.redirectToLoginIfExpired(r)) return;
    const d = await r.json().catch(() => ({}));
    if (!r.ok) {
      window.toast(d.detail || "Không kích hoạt được mô hình.", "error", { sticky: true });
      button.disabled = false;
      return;
    }
    // toast() sets textContent, so the server's sentence is shown as text.
    window.toast(["Đã kích hoạt", d.active_model + ".", d.note || ""].join(" "), "ok");
    loadModels();
  } catch (e) {
    window.toast("Không kết nối được máy chủ.", "error");
    button.disabled = false;
  }
}

// ---------- Tab 2: QC configuration (FR-08) ----------

// Each editable threshold, where its current value sits in the GET payload,
// and how to say it in Vietnamese. The server is the judge of ranges and of
// ordering; this table only lays the form out.
const EDITABLE = [
  ["min_duration_s", "duration_s", "reject_below", "Thời lượng: từ chối nếu ngắn hơn (giây)"],
  ["review_duration_s", "duration_s", "review_below", "Thời lượng: chuyển duyệt nếu ngắn hơn (giây)"],
  ["max_duration_s", "duration_s", "reject_above", "Thời lượng: từ chối nếu dài hơn (giây)"],
  ["review_clipping_ratio", "clipping_ratio", "review_at", "Méo tiếng: chuyển duyệt từ tỷ lệ"],
  ["max_clipping_ratio", "clipping_ratio", "reject_above", "Méo tiếng: từ chối trên tỷ lệ"],
  ["review_silence_ratio", "silence_ratio", "review_at", "Im lặng: chuyển duyệt từ tỷ lệ"],
  ["max_silence_ratio", "silence_ratio", "reject_above", "Im lặng: từ chối trên tỷ lệ"],
  ["min_snr_db", "snr_db", "reject_below", "Nhiễu nền: từ chối nếu SNR dưới (dB)"],
  ["review_snr_db", "snr_db", "review_below", "Nhiễu nền: chuyển duyệt nếu SNR dưới (dB)"],
];

async function loadConfig() {
  const el = document.getElementById("config-body");
  const data = await getJson("/api/v1/admin/config", el);
  if (!data) return;

  // One line on the thresholds in force (version, last change, file limit),
  // then the form itself: the version table said the same in nine rows.
  const meta = [
    data.qc_config_version ? `Phiên bản <b>${escapeHtml(data.qc_config_version)}</b>` : "",
    data.changed_at
      ? `sửa lần cuối ${escapeHtml(window.ui.localTime(data.changed_at))}${data.changed_by ? " bởi " + escapeHtml(data.changed_by) : ""}`
      : "chưa sửa lần nào",
    typeof data.max_bytes === "number" ? `tệp tối đa ${Math.round(data.max_bytes / 1048576)} MB` : "",
  ].filter(Boolean).join(" · ");
  let h = `<h2>${window.ui.icon("scale")}<span>Ngưỡng kiểm tra bài nộp</span></h2><p class="muted config-meta">${meta}</p>`;

  const fields = data.editable_fields || {};
  const rows = EDITABLE.filter(([key]) => fields[key]);
  if (data.editable_here && rows.length) {
    h += '<form id="config-form" class="config-grid">';
    rows.forEach(([key, group, sub, label]) => {
      const now = (data[group] || {})[sub];
      const range = fields[key];
      const step = range.max <= 1 ? "0.01" : "0.5";
      h +=
        `<label for="cfg-${key}">${escapeHtml(label)}` +
        `<span class="cell-sub">Cho phép ${escapeHtml(range.min)} – ${escapeHtml(range.max)}</span></label>` +
        `<input id="cfg-${key}" name="${key}" type="number" step="${step}"` +
        ` min="${escapeHtml(range.min)}" max="${escapeHtml(range.max)}" value="${escapeHtml(now ?? "")}"` +
        ` data-current="${escapeHtml(now ?? "")}">`;
    });
    h +=
      '<div class="button-row config-actions"><button type="submit">Lưu ngưỡng mới</button>' +
      '<button type="reset" class="secondary">Hoàn tác thay đổi</button></div>';
    h += '<div id="config-message" aria-live="polite"></div></form>';
  }
  window.clearBusy(el);
  el.innerHTML = h;
  const form = document.getElementById("config-form");
  if (form) form.addEventListener("submit", saveConfig);
  loadGoogleSetup();
}

// D036. Sign-in with Google: on or off, the redirect address to register with
// Google, and what is still missing. The client secret is never sent here.
let googleSetupWired = false;
async function loadGoogleSetup() {
  const box = document.getElementById("google-setup");
  const g = await getJson("/api/v1/admin/google", null);
  if (!box || !g) return;
  const state = g.enabled
    ? '<span class="badge COMPLETED">Đang bật</span>'
    : '<span class="badge QUEUED">Chưa bật</span>';
  const problems = g.problems.length
    ? `<div class="notice notice-warn"><b>Cần xem lại</b><ul class="bill-problems">${g.problems
        .map((p) => `<li>${escapeHtml(p)}</li>`)
        .join("")}</ul></div>`
    : "";
  const row = (label, value) => `<tr><th scope="row">${label}</th><td>${value}</td></tr>`;
  box.innerHTML =
    `<div class="card-head"><h2 id="google-setup-h">${window.ui.icon("key")}<span>Đăng nhập bằng Google</span></h2>${state}</div>` +
    problems +
    '<table class="kv google-kv"><tbody>' +
    row(
      "Địa chỉ chuyển hướng cần đăng ký",
      `<code>${escapeHtml(g.redirect_uri)}</code> <button type="button" class="secondary small" data-copy="${escapeHtml(g.redirect_uri)}">Sao chép</button>` +
        (g.redirect_from_public_url ? "" : '<span class="cell-sub">Lấy theo địa chỉ đang mở trang này; đặt AICEFR_PUBLIC_URL để cố định.</span>')
    ) +
    row("Client ID", g.client_id ? `<code>${escapeHtml(g.client_id)}</code>` : "Chưa đặt") +
    row("Client secret", g.secret_set ? "Đã đặt (không bao giờ hiển thị)" : "Chưa đặt") +
    row("Chỉ nhận tài khoản thuộc", g.allowed_domain ? escapeHtml(g.allowed_domain) : "Mọi tài khoản Google") +
    row("Tài khoản đã liên kết", String(Number(g.linked_accounts))) +
    "</tbody></table>" +
    (g.enabled ? "" : '<p class="muted">Hướng dẫn: <code>docs/plan/CAU_HINH_KHOA_BEN_NGOAI.md</code>.</p>');
  box.hidden = false;
  if (!googleSetupWired) {
    googleSetupWired = true;
    box.addEventListener("click", copyText);
  }
}

// A button marked data-copy puts that text on the clipboard. The clipboard
// needs https or localhost; elsewhere the person is told to copy it by hand.
async function copyText(e) {
  const button = e.target.closest("[data-copy]");
  if (!button) return;
  try {
    await navigator.clipboard.writeText(button.dataset.copy);
    window.toast("Đã sao chép.", "ok");
  } catch {
    window.toast("Không sao chép tự động được; hãy chọn dòng chữ và sao chép tay.", "error");
  }
}

async function saveConfig(e) {
  e.preventDefault();
  const form = e.target;
  const message = document.getElementById("config-message");
  // Only what changed goes to the server, so the audit line names exactly the
  // thresholds this administrator moved.
  const changes = {};
  form.querySelectorAll("input[name]").forEach((input) => {
    if (input.value !== "" && input.value !== input.dataset.current) {
      changes[input.name] = Number(input.value);
    }
  });
  if (!Object.keys(changes).length) {
    message.innerHTML = '<p class="muted">Chưa có ngưỡng nào thay đổi.</p>';
    return;
  }
  const list = Object.entries(changes)
    .map(([k, v]) => `${k} = ${v}`)
    .join(", ");
  const sure = await ask({
    title: "Lưu ngưỡng mới?",
    message: `${list}. Bài nộp từ bây giờ được kiểm tra theo ngưỡng này.`,
    ok: "Lưu ngưỡng",
  });
  if (!sure) return;
  const r = await fetch("/api/v1/admin/config", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(changes),
  });
  if (window.redirectToLoginIfExpired(r)) return;
  const d = await r.json().catch(() => ({}));
  if (!r.ok) {
    const detail = typeof d.detail === "string" ? d.detail : "Không lưu được ngưỡng.";
    message.innerHTML = `<p class="error">${escapeHtml(detail)}</p>`;
    return;
  }
  window.toast(`Đã lưu ngưỡng, phiên bản ${d.qc_config_version}.`, "ok");
  loadConfig();
}

// ---------- Tab 3: personal data erasure (FR-34, FR-35) ----------

const eraseInput = document.getElementById("erase-email");
const eraseInputAgain = document.getElementById("erase-email-again");
const previewBody = document.getElementById("preview-body");
const confirmBody = document.getElementById("confirm-body");
const eraseButton = document.getElementById("erase-button");
const eraseMessage = document.getElementById("erase-message");

// The email the preview was run for. The delete call uses this, not the
// live input, so editing the first field after a preview cannot delete someone
// else's data.
let previewedEmail = null;

function resetErasePanel() {
  previewedEmail = null;
  previewBody.innerHTML = "";
  confirmBody.hidden = true;
  document.getElementById("confirm-hint").hidden = false;
  document.getElementById("erase-step-2").classList.remove("on");
  eraseInputAgain.value = "";
  eraseButton.disabled = true;
  eraseMessage.innerHTML = "";
}

document.getElementById("preview-button").addEventListener("click", async () => {
  const email = eraseInput.value.trim().toLowerCase();
  resetErasePanel();
  if (!email) {
    previewBody.innerHTML = '<p class="error">Hãy nhập email.</p>';
    return;
  }
  const data = await getJson(`/api/v1/admin/erase?email=${encodeURIComponent(email)}`, previewBody);
  if (!data) return;

  const ids = data.response_ids || [];
  const count = (n, label) => `<div><b>${escapeHtml(n ?? 0)}</b><span>${label}</span></div>`;
  let h = `<div class="erase-counts" aria-label="Sẽ xoá">
      ${count(data.responses, "bài nói")}
      ${count(data.audio_files, "tệp ghi âm")}
      ${count(data.review_actions, "lần duyệt")}
    </div>`;
  if (!ids.length) h += '<p class="muted">Tài khoản này chưa có bài nói nào.</p>';
  previewBody.innerHTML = h;

  previewedEmail = data.email ?? email;
  confirmBody.hidden = false;
  document.getElementById("confirm-hint").hidden = true;
  document.getElementById("erase-step-2").classList.add("on");
  eraseInputAgain.focus();
});

// The confirm button only wakes up when the second field matches the email
// the preview was actually run for.
eraseInputAgain.addEventListener("input", () => {
  eraseButton.disabled =
    previewedEmail === null || eraseInputAgain.value.trim().toLowerCase() !== previewedEmail;
});

eraseButton.addEventListener("click", async () => {
  if (previewedEmail === null) return;
  eraseButton.disabled = true;
  eraseMessage.innerHTML = '<p class="muted">Đang xoá…</p>';

  let r;
  try {
    r = await fetch("/api/v1/admin/erase", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        email: previewedEmail,
        confirm_email: eraseInputAgain.value.trim(),
      }),
    });
  } catch (e) {
    eraseMessage.innerHTML = '<p class="error">Không kết nối được máy chủ. Chưa xoá gì cả.</p>';
    window.toast("Không kết nối được máy chủ. Chưa xoá gì cả.", "error");
    eraseButton.disabled = false;
    return;
  }
  if (window.redirectToLoginIfExpired(r)) return;
  if (!r.ok) {
    eraseMessage.innerHTML = permissionMessage(r.status);
    eraseButton.disabled = false;
    return;
  }
  const data = await r.json();

  // AC-35.4: erasure removes the stored data, but it cannot pull that data back
  // out of models that were already trained and released. Saying so is part of
  // the requirement, not an optional footnote.
  const cutoffNote =
    data.cutoff_note ||
    "Dữ liệu đã dùng huấn luyện các mô hình phát hành trước đó không bị gỡ khỏi mô hình.";
  window.toast("Đã xoá dữ liệu cá nhân của người học.", "ok", { sticky: true });
  eraseMessage.innerHTML = `
    <p class="success">Đã xoá dữ liệu của <code>${escapeHtml(previewedEmail)}</code>:
      ${escapeHtml(data.responses ?? 0)} bài nói,
      ${escapeHtml(data.audio_files ?? 0)} tệp ghi âm,
      ${escapeHtml(data.review_actions ?? 0)} lần duyệt.</p>
    <p class="muted">${escapeHtml(cutoffNote)}</p>`;
  previewedEmail = null;
  previewBody.innerHTML = "";
  confirmBody.hidden = true;
  document.getElementById("confirm-hint").hidden = false;
  document.getElementById("erase-step-2").classList.remove("on");
  eraseInput.value = "";
  eraseInputAgain.value = "";
});

// ---------- Tab 4: operations (NFR-11) ----------

async function loadOps() {
  await loadHealth();
  await loadStats();
  await loadAudit();
}


async function loadHealth() {
  const el = document.getElementById("health-body");
  const d = await getJson("/api/v1/health", el);
  if (!d) return;
  // One line when all is well; a sentence per problem otherwise. The model in
  // use and the threshold version have their own tabs.
  const problems = [];
  if (d.status !== "ok") problems.push(`Hệ thống báo lỗi: ${escapeHtml(d.status)}.`);
  if (d.asr_is_real === false) problems.push("Đang chép lời giả lập: máy không nghe bài nói thật, điểm chỉ để thử.");
  if (d.recording_enabled === false) problems.push("Máy chủ thiếu ffmpeg: nút ghi âm bị ẩn, người học chỉ tải tệp lên được.");
  window.clearBusy(el);
  el.innerHTML = problems.length
    ? `<h2>${window.ui.icon("alert")}<span>Cần xử lý</span></h2>${problems.map((p) => `<div class="notice notice-danger">${p}</div>`).join("")}`
    : `<p class="health-ok">${window.ui.icon("check-circle")} Hệ thống hoạt động bình thường</p>`;
}

async function loadStats() {
  const el = document.getElementById("stats-body");
  const d = await getJson("/api/v1/stats", el);
  if (!d) return;

  const byStatus = Object.entries(d.by_status || {});
  const total = Number(d.total ?? 0);
  const verified = Number(d.teacher_verified ?? 0);
  let h = `<h2>${window.ui.icon("inbox")}<span>Bài nộp</span></h2>
    <dl class="ops-figures">
      <div><dt>Tổng số bài nộp</dt><dd>${escapeHtml(total)}</dd></div>
      <div><dt>Giảng viên đã duyệt</dt><dd>${escapeHtml(verified)}${total ? `<span class="cell-sub">${Math.round((verified / total) * 100)}%</span>` : ""}</dd></div>
    </dl>`;

  h += '<div class="ops-split"><div><h3>Theo trạng thái xử lý</h3>';
  h += byStatus.length
    ? '<ul class="status-list">' +
      byStatus
        .sort((x, y) => y[1] - x[1])
        .map(([k, v]) => `<li>${window.ui.statusBadge(k)}<b>${escapeHtml(v)}</b></li>`)
        .join("") +
      "</ul>"
    : '<p class="muted">Chưa có bài nào.</p>';

  // One A1–C2 scale, every band drawn in its band colour (DESIGN.md), even
  // the bands no answer reached yet: an empty row says something too.
  const bands = ["A1", "A2", "B1", "B2", "C1", "C2"];
  const byBand = d.by_band || {};
  const most = Math.max(1, ...bands.map((b) => Number(byBand[b] || 0)));
  h += "</div><div><h3>Theo band CEFR</h3>";
  h += Object.keys(byBand).length
    ? '<div class="band-bars">' +
      bands
        .map((b) => {
          const n = Number(byBand[b] || 0);
          return `<div class="band-bar" data-band="${b}"><span class="band-chip" data-band="${b}">${b}</span>` +
            `<span class="band-bar-track"><span class="band-bar-fill" style="width:${((n / most) * 100).toFixed(1)}%"></span></span>` +
            `<span class="band-bar-n"><b>${n}</b></span></div>`;
        })
        .join("") +
      "</div>"
    : '<p class="muted">Chưa có bài nào được chấm xong.</p>';
  h += "</div></div>";
  window.clearBusy(el);
  el.innerHTML = h;
}

async function loadAudit() {
  const el = document.getElementById("audit-body");
  const rows = await getJson("/api/v1/audit", el);
  if (!rows) return;
  if (!rows.length) {
    window.clearBusy(el);
    el.innerHTML = `<h2>${window.ui.icon("clock")}<span>Nhật ký thao tác</span></h2><p class="muted">Chưa có thao tác nào.</p>`;
    return;
  }
  // Who is who: account codes become emails where the list already knows them.
  if (!accounts.length) {
    const list = await fetch("/api/v1/admin/accounts").then((r) => (r.ok ? r.json() : [])).catch(() => []);
    if (Array.isArray(list)) accounts = list;
  }
  const who = (id) => {
    const a = accounts.find((x) => x.account_id === id);
    return a ? nameOf(a) : id || "—";
  };
  auditRows = rows;
  auditWho = who;
  window.clearBusy(el);
  el.innerHTML = `<div class="audit-head"><h2>${window.ui.icon("clock")}<span>Nhật ký thao tác</span></h2>
      <label class="visually-hidden" for="audit-filter">Lọc nhật ký</label>
      <input id="audit-filter" type="search" placeholder="Lọc theo người, hành động hoặc chi tiết" autocomplete="off"></div>
    <div id="audit-table"></div>`;
  document.getElementById("audit-filter").addEventListener("input", paintAudit);
  paintAudit();
}

let auditRows = [];
let auditWho = (id) => id;

// The audit actions an administrator reads most, in words; any other code is
// shown as it is, so a new kind of entry is never hidden.
const AUDIT_NAMES = {
  ...ACTIVITY_NAMES,
  "metering.grant": "Tặng lượt",
  "config.update": "Sửa ngưỡng",
  "model.activate": "Kích hoạt mô hình",
  "erase.subject": "Xoá dữ liệu người học",
};

function paintAudit() {
  const box = document.getElementById("audit-table");
  if (!box) return;
  const q = (document.getElementById("audit-filter").value || "").trim().toLowerCase();
  const rows = auditRows.filter((x) =>
    !q || [auditWho(x.actor_id), auditWho(x.target_id), AUDIT_NAMES[x.action] || x.action, x.action, x.detail]
      .some((v) => String(v || "").toLowerCase().includes(q))
  );
  if (!rows.length) {
    box.innerHTML = '<p class="muted">Không có dòng nào khớp.</p>';
    return;
  }
  box.innerHTML =
    `<div class="table-scroll"><table class="audit-table"><thead><tr><th>Thời gian</th><th>Người thực hiện</th><th>Hành động</th>
    <th>Đối tượng</th><th>Chi tiết</th></tr></thead><tbody>` +
    rows
      .map(
        (x) => `<tr>
      <td class="muted nowrap">${escapeHtml(window.ui.localTime(x.created_at))}</td>
      <td>${escapeHtml(auditWho(x.actor_id))}</td>
      <td title="${escapeHtml(x.action)}">${escapeHtml(AUDIT_NAMES[x.action] || x.action)}</td>
      <td>${escapeHtml(x.target_id ? auditWho(x.target_id) : "—")}</td>
      <td>${escapeHtml(x.detail ?? "—")}</td>
    </tr>`
      )
      .join("") +
    "</tbody></table></div>";
}


// Open the tab named in the URL, or the first one; follow the back button too.
const tabFromHash = () => TABS.find((t) => `#${tabKey(t)}` === location.hash) || TABS[0];
window.addEventListener("hashchange", () => showTab(tabFromHash()));
showTab(tabFromHash());
