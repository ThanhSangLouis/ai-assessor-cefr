// "Classes" (D054, D071, D075): the classes, one class's teachers and members
// by name; D074: the bands each student studies, grouped by target, and a path
// for each group. Classes set no assessments any more (D075). An
// administrator sees every class and assigns its teachers.
// D109: a teacher invites students by email or gives out the class's join
// code; the student joins by their own act. An administrator adds directly.
const escapeHtml = window.escapeHtml;
const root = document.getElementById("classes-root");
const classId = root.dataset.classId;
const isAdmin = root.dataset.role === "admin";
const teacherNames = (c) => (c.teachers || []).map((t) => escapeHtml(t.name)).join(", ");

// ---------------------------------------------------------------- people as tags (SCRUM-182)
// A person is picked, not typed: an administrator searches the accounts of one
// role by name or email and each pick becomes a tag. An email typed or pasted in
// full becomes a tag too, at a comma or Enter, so a class list still pastes in
// one go. A teacher has no directory of accounts: for them only the typed emails.
// The forms send emails, as the API has always read them.
const EMAIL = /^[^\s@,;]+@[^\s@,;]+\.[^\s@,;]+$/;
const fold = (text) =>
  String(text || "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/đ/gi, "d")
    .toLowerCase();
let directory = null;
function peopleOf(role) {
  if (!isAdmin) return Promise.resolve([]);
  directory = directory || window.apiJson("/api/v1/admin/accounts").then((rows) => rows || []);
  return directory.then((rows) =>
    rows
      .filter((a) => a.role === role && a.email && !a.disabled)
      .map((a) => ({ id: a.account_id, email: a.email, name: a.full_name || a.email })),
  );
}

const ROLE_WORDS = { teacher: "giảng viên", student: "sinh viên" };
const pickers = {};

function pickerMarkup(id, label, placeholder) {
  return `<div class="field people-field">
    <span id="${id}-label">${label}</span>
    <div class="people-picker" id="${id}-box">
      <ul class="people-tags" id="${id}-tags" aria-label="Đã chọn"></ul>
      <input id="${id}" type="text" role="combobox" aria-labelledby="${id}-label" aria-autocomplete="list"
             aria-expanded="false" aria-controls="${id}-list" autocomplete="off" spellcheck="false" placeholder="${placeholder}">
      <ul class="people-list" id="${id}-list" role="listbox" aria-labelledby="${id}-label" hidden></ul>
    </div>
  </div>`;
}

// `role`: whose accounts an administrator searches. `skip`: account ids already
// in the class, left out of the suggestions. `free`: an email nobody was found
// for may still be a tag (a class list pasted in); without it only picks count.
function wirePicker(id, { role, skip = [], free = true }) {
  const input = document.getElementById(id);
  const box = document.getElementById(`${id}-box`);
  const tags = document.getElementById(`${id}-tags`);
  const listEl = document.getElementById(`${id}-list`);
  const skipped = new Set(skip);
  const chosen = []; // { email, name }
  let people = [];
  let shown = [];
  let active = -1;
  peopleOf(role).then((rows) => {
    people = rows.filter((p) => !skipped.has(p.id));
    if (document.activeElement === input) suggest();
  });

  const has = (email) => chosen.some((c) => c.email.toLowerCase() === email.toLowerCase());
  function drawTags() {
    tags.innerHTML = chosen
      .map(
        (c, i) => `<li class="people-tag" title="${escapeHtml(c.email)}"><span>${escapeHtml(c.name)}</span>
          <button type="button" data-drop="${i}" aria-label="Bỏ ${escapeHtml(c.name)}">${window.ui.icon("x")}</button></li>`,
      )
      .join("");
  }
  function add(person) {
    if (!has(person.email)) chosen.push(person);
    drawTags();
  }
  function close() {
    listEl.hidden = true;
    input.setAttribute("aria-expanded", "false");
    input.removeAttribute("aria-activedescendant");
    active = -1;
  }
  function mark() {
    listEl.querySelectorAll('[role="option"]').forEach((li, i) => li.setAttribute("aria-selected", i === active ? "true" : "false"));
    if (active >= 0) {
      input.setAttribute("aria-activedescendant", `${id}-opt-${active}`);
      document.getElementById(`${id}-opt-${active}`)?.scrollIntoView({ block: "nearest" });
    } else input.removeAttribute("aria-activedescendant");
  }
  function suggest() {
    // The list belongs to the box in use: it never stays open under a box the focus has left.
    if (document.activeElement !== input) return close();
    const q = fold(input.value.trim());
    const left = people.filter((p) => !has(p.email));
    shown = (q ? left.filter((p) => fold(p.name).includes(q) || fold(p.email).includes(q)) : left).slice(0, 8);
    active = shown.length && q ? 0 : -1;
    let rows = shown
      .map(
        (p, i) => `<li role="option" id="${id}-opt-${i}" data-pick="${i}" aria-selected="false"><b>${escapeHtml(p.name)}</b>${
          p.name !== p.email ? `<span class="cell-sub">${escapeHtml(p.email)}</span>` : ""
        }</li>`,
      )
      .join("");
    if (!rows && q)
      rows = free && EMAIL.test(input.value.trim())
        ? `<li class="people-none">Nhấn Enter để thêm ${escapeHtml(input.value.trim())}</li>`
        : `<li class="people-none">${isAdmin ? `Không có ${ROLE_WORDS[role]} nào khớp.` : "Nhập đủ email rồi nhấn Enter."}</li>`;
    listEl.innerHTML = rows;
    listEl.hidden = !rows;
    input.setAttribute("aria-expanded", rows ? "true" : "false");
    mark();
  }
  // Every full email in the text becomes a tag; what is left stays in the box.
  function takeEmails(text) {
    const rest = [];
    text
      .split(/[,;\s]+/)
      .filter(Boolean)
      .forEach((token) => {
        if (!EMAIL.test(token)) return rest.push(token);
        const known = people.find((p) => p.email.toLowerCase() === token.toLowerCase());
        if (!known && !free) return rest.push(token);
        add(known || { email: token, name: token });
      });
    return rest.join(" ");
  }
  function pick(i) {
    add(shown[i]);
    input.value = "";
    suggest();
  }

  input.addEventListener("input", () => {
    if (/[,;]/.test(input.value)) input.value = takeEmails(input.value);
    suggest();
  });
  input.addEventListener("paste", (e) => {
    const text = e.clipboardData?.getData("text") || "";
    if (!/@/.test(text)) return;
    e.preventDefault();
    input.value = takeEmails(`${input.value} ${text}`);
    suggest();
  });
  input.addEventListener("focus", suggest);
  input.addEventListener("blur", () => {
    input.value = takeEmails(input.value);
    close();
  });
  input.addEventListener("keydown", (e) => {
    if (e.key === "ArrowDown" || e.key === "ArrowUp") {
      if (listEl.hidden) suggest();
      if (!shown.length) return;
      e.preventDefault();
      active = (active + (e.key === "ArrowDown" ? 1 : -1) + shown.length) % shown.length;
      mark();
    } else if (e.key === "Enter") {
      // Enter picks or makes a tag; on an empty box it is left to send the form.
      if (active >= 0) {
        e.preventDefault();
        pick(active);
      } else if (input.value.trim()) {
        e.preventDefault();
        input.value = takeEmails(input.value);
        suggest();
      }
    } else if (e.key === "Escape" && !listEl.hidden) {
      e.stopPropagation();
      close();
    } else if (e.key === "Backspace" && !input.value && chosen.length) {
      chosen.pop();
      drawTags();
      suggest();
    }
  });
  // A press on a suggestion must not take the focus away from the box first.
  listEl.addEventListener("mousedown", (e) => e.preventDefault());
  listEl.addEventListener("click", (e) => {
    const li = e.target.closest("[data-pick]");
    if (li) pick(Number(li.dataset.pick));
  });
  tags.addEventListener("click", (e) => {
    const b = e.target.closest("[data-drop]");
    if (!b) return;
    chosen.splice(Number(b.dataset.drop), 1);
    drawTags();
    input.focus();
  });
  box.addEventListener("mousedown", (e) => {
    if (e.target === box || e.target === tags) {
      e.preventDefault();
      input.focus();
    }
  });

  pickers[id] = {
    // The emails to send, or null when something typed is neither picked nor an email.
    emails() {
      input.value = takeEmails(input.value);
      if (input.value.trim()) {
        window.toast(
          !isAdmin
            ? "Hãy nhập đủ email của từng sinh viên."
            : free
              ? `Hãy chọn ${ROLE_WORDS[role]} trong danh sách hoặc nhập đủ email.`
              : `Hãy chọn ${ROLE_WORDS[role]} trong danh sách.`,
          "error",
        );
        input.focus();
        return null;
      }
      return chosen.map((c) => c.email);
    },
  };
}

const BAND_ORDER = ["A1", "A2", "B1", "B2", "C1", "C2"];
const post = (url, body) =>
  window.apiJson(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });

// ---------------------------------------------------------------- bands (D074)
// Each learner chooses the bands they study; the class shows them grouped by
// the band they aim for, and a teacher composes a path for a group or assigns
// a published one to it. Assigning replaces each learner's own path.
function bandText(b) {
  if (!b) return '<span class="muted">chưa chọn</span>';
  const chip = (x) => `<span class="band-chip" data-band="${escapeHtml(x)}">${escapeHtml(x)}</span>`;
  const range = b.band_from === b.band_to ? chip(b.band_from) : `${chip(b.band_from)} → ${chip(b.band_to)}`;
  return b.assigned_by ? `${range} <span class="muted small">giảng viên giao</span>` : range;
}

function groupsOf(c) {
  const groups = {};
  c.members.forEach((m) => {
    if (!m.bands || !m.bands.band_to) return;
    const g = (groups[m.bands.band_to] = groups[m.bands.band_to] || { target: m.bands.band_to, from: m.bands.band_from, people: [] });
    if (BAND_ORDER.indexOf(m.bands.band_from) < BAND_ORDER.indexOf(g.from)) g.from = m.bands.band_from;
    g.people.push(m);
  });
  return BAND_ORDER.filter((b) => groups[b]).map((b) => groups[b]);
}

function bandGroups(c) {
  const groups = groupsOf(c);
  const none = c.members.filter((m) => !m.bands).length;
  if (!c.members.length) return "";
  const rows = groups
    .map(
      (g) => `<div class="band-group" data-target="${escapeHtml(g.target)}">
        <span class="band-badge">${escapeHtml(g.target)}</span>
        <div class="who"><b>${g.people.length} sinh viên</b> nhắm tới ${escapeHtml(g.target)}, đang từ ${escapeHtml(g.from)}
          <div class="muted small">${g.people.map((p) => escapeHtml(p.name)).join(", ")}</div></div>
        <a class="button secondary small" href="/teach?compose=1&band_from=${encodeURIComponent(g.from)}&band_to=${encodeURIComponent(g.target)}">Soạn lộ trình cho nhóm</a>
        <label class="visually-hidden" for="assign-${escapeHtml(g.target)}">Lộ trình giao cho nhóm ${escapeHtml(g.target)}</label>
        <select id="assign-${escapeHtml(g.target)}" data-paths><option value="">Chọn lộ trình đã xuất bản…</option></select>
        <button class="button small" data-assign="${escapeHtml(g.target)}">Giao cho nhóm</button>
      </div>`,
    )
    .join("");
  return `<section class="card" aria-labelledby="bands-h">
    <div class="card-head"><h2 id="bands-h">Nhóm theo band mục tiêu</h2></div>
    <p class="muted">Sinh viên tự chọn band trên trang Lộ trình. Giao lộ trình cho một nhóm sẽ thay lộ trình riêng của từng người trong nhóm.</p>
    ${groups.length ? `<div class="band-groups">${rows}</div>` : '<p class="muted">Chưa sinh viên nào chọn band.</p>'}
    ${none ? `<p class="muted small">${none} sinh viên chưa chọn band.</p>` : ""}
  </section>`;
}

async function wireGroups(c) {
  const selects = root.querySelectorAll("select[data-paths]");
  if (!selects.length) return;
  const paths = await window.apiJson("/api/v1/teach/paths");
  const published = (paths || []).filter((p) => p.status === "published");
  const opts = published.map((p) => `<option value="${escapeHtml(p.path_id)}">${escapeHtml(p.title)} (${escapeHtml(p.band_from)}–${escapeHtml(p.band_to)})</option>`).join("");
  selects.forEach((s) => s.insertAdjacentHTML("beforeend", opts));
  const groups = groupsOf(c);
  root.querySelectorAll("button[data-assign]").forEach((b) =>
    b.addEventListener("click", async () => {
      const g = groups.find((x) => x.target === b.dataset.assign);
      const pathId = document.getElementById(`assign-${b.dataset.assign}`).value;
      if (!pathId) {
        window.toast("Hãy chọn một lộ trình đã xuất bản.", "error");
        return;
      }
      if (!window.confirm(`Giao lộ trình này cho ${g.people.length} sinh viên nhóm ${g.target}? Lộ trình riêng của họ sẽ được thay.`)) return;
      const d = await post(`/api/v1/teach/paths/${encodeURIComponent(pathId)}/assign`, { account_ids: g.people.map((p) => p.account_id) });
      if (d) {
        window.toast(`Đã giao “${d.path_title}” cho ${d.assigned} sinh viên.`, "ok");
        detailView();
      }
    }),
  );
}

async function listView() {
  const classes = await window.apiJson("/api/v1/classes");
  if (!classes) return;
  root.innerHTML = `
    <section class="card" aria-labelledby="new-h">
      <div class="card-head"><h2 id="new-h">Tạo lớp mới</h2></div>
      <form id="new-class" class="inline-form">
        <label class="field"><span>Tên lớp</span><input name="name" maxlength="80" required placeholder="Ví dụ: Tiếng Anh 2, nhóm 03"></label>
        ${
          isAdmin
            ? pickerMarkup("new-teachers", "Giảng viên", "Tìm theo tên hoặc email")
            : ""
        }
        <button class="button" type="submit">Tạo lớp</button>
      </form>
    </section>
    <section class="card" aria-labelledby="list-h">
      <div class="card-head"><h2 id="list-h">${isAdmin ? "Tất cả lớp" : "Lớp của tôi"}</h2></div>
      ${
        classes.length
          ? `<ul class="plain-list">${classes
              .map(
                (c) => `<li class="assign-row"><div><a href="/teach/classes/${encodeURIComponent(c.class_id)}"><b>${escapeHtml(c.name)}</b></a>
                  <div class="muted small">${c.members} sinh viên${c.archived ? ' <span class="badge state-off">Đã lưu trữ</span>' : ""}</div>
                  <div class="muted small">Giảng viên: ${teacherNames(c) || "chưa phân công"}</div></div></li>`,
              )
              .join("")}</ul>`
          : '<p class="muted">Chưa có lớp nào.</p>'
      }
    </section>`;
  if (isAdmin) wirePicker("new-teachers", { role: "teacher", free: false });
  document.getElementById("new-class").addEventListener("submit", async (e) => {
    e.preventDefault();
    const body = { name: e.target.name.value };
    if (isAdmin) {
      body.teachers = pickers["new-teachers"].emails();
      if (!body.teachers) return;
    }
    const made = await post("/api/v1/classes", body);
    if (made) window.location.assign(`/teach/classes/${encodeURIComponent(made.class_id)}`);
  });
}

async function detailView() {
  const c = await window.apiJson(`/api/v1/classes/${encodeURIComponent(classId)}`);
  if (!c) return;
  document.getElementById("page-title").textContent = c.name;
  document.getElementById("page-lede").innerHTML =
    `${c.archived ? "Lớp đã lưu trữ. " : ""}<a href="/teach/classes">Tất cả lớp</a>`;
  // D108: an archived class gives its teachers no access to its members' work.
  const state = c.archived
    ? `<section class="card class-state" aria-labelledby="state-h">
      <div class="card-head"><h2 id="state-h">Lớp đã lưu trữ</h2></div>
      <p class="muted">Giảng viên của lớp không xem và không duyệt được bài của sinh viên trong lớp. Kết quả và lịch sử duyệt vẫn giữ nguyên.</p>
      <button class="button" type="button" id="class-restore">Khôi phục lớp</button>
    </section>`
    : "";
  const archive = c.archived
    ? ""
    : `<section class="card class-state" aria-labelledby="archive-h">
      <div class="card-head"><h2 id="archive-h">Kết thúc lớp</h2></div>
      <p class="muted">Lưu trữ khi lớp đã học xong: giảng viên không còn xem bài của sinh viên trong lớp. Kết quả vẫn giữ, khôi phục được bất cứ lúc nào.</p>
      <button class="button secondary" type="button" id="class-archive">Lưu trữ lớp</button>
    </section>`;
  // D109: the join code, while the class runs.
  const code = c.archived
    ? ""
    : `<section class="card join-code-card" aria-labelledby="code-h">
      <div class="card-head"><h2 id="code-h">Mã vào lớp</h2></div>
      ${
        c.join_code
          ? `<p class="join-code" aria-label="Mã vào lớp ${escapeHtml(c.join_code.split("").join(" "))}">${escapeHtml(c.join_code)}</p>
        <p class="muted small">Sinh viên nhập mã ở trang Lớp của tôi để tự vào lớp.</p>
        <div class="button-row">
          <button class="button secondary small" type="button" id="code-copy">Sao chép</button>
          <button class="button secondary small" type="button" id="code-new">Đổi mã</button>
          <button class="button secondary small" type="button" id="code-off">Tắt mã</button>
        </div>`
          : `<p class="muted">Đang tắt. Bật để sinh viên tự vào lớp bằng mã.</p>
        <button class="button secondary" type="button" id="code-new">Bật mã vào lớp</button>`
      }
    </section>`;
  const invited = c.invited || [];
  const invitedList = invited.length
    ? `<h3 class="sub-head">Chờ sinh viên trả lời (${invited.length})</h3>
      <ul class="plain-list">${invited
        .map(
          (m) => `<li class="assign-row"><span>${escapeHtml(m.name)}${m.email && m.email !== m.name ? `<span class="cell-sub">${escapeHtml(m.email)}</span>` : ""}</span>
            <button class="button secondary small" data-withdraw="${escapeHtml(m.account_id)}">Huỷ lời mời</button></li>`,
        )
        .join("")}</ul>`
    : "";
  root.innerHTML = `${state}${code}
    <section class="card" aria-labelledby="members-h">
      <div class="card-head"><h2 id="members-h">Sinh viên (${c.members.length})</h2></div>
      <form id="members-form" class="inline-form">
        ${pickerMarkup("add-members", isAdmin ? "Thêm sinh viên" : "Mời sinh viên theo email", isAdmin ? "Tìm theo tên hoặc email, hoặc dán danh sách email" : "Nhập hoặc dán email")}
        <button class="button secondary" type="submit">${isAdmin ? "Thêm" : "Gửi lời mời"}</button>
      </form>
      ${isAdmin ? "" : '<p class="muted small">Sinh viên chấp nhận lời mời thì mới vào lớp.</p>'}
      ${invitedList}
      ${
        c.members.length
          ? `<div class="table-scroll" tabindex="0" role="region" aria-label="Danh sách sinh viên"><table><thead><tr><th>Sinh viên</th><th>Học theo band</th><th></th></tr></thead><tbody>${c.members
              .map(
                (m) => `<tr><td>${escapeHtml(m.name)}${m.email && m.email !== m.name ? `<span class="cell-sub">${escapeHtml(m.email)}</span>` : ""}</td>
                  <td>${bandText(m.bands)}</td>
                  <td><button class="button secondary small" data-remove="${escapeHtml(m.account_id)}">Xoá khỏi lớp</button></td></tr>`,
              )
              .join("")}</tbody></table></div>`
          : '<p class="muted">Chưa có ai.</p>'
      }
    </section>
    <section class="card" aria-labelledby="teachers-h">
      <div class="card-head"><h2 id="teachers-h">Giảng viên (${c.teachers.length})</h2></div>
      <ul class="plain-list">${
        c.teachers
          .map(
            (t) => `<li class="assign-row"><span>${escapeHtml(t.name)}</span>${
              isAdmin
                ? `<button class="button secondary small" data-unteach="${escapeHtml(t.account_id)}">Bỏ phân công</button>`
                : ""
            }</li>`,
          )
          .join("") || '<li class="muted">Chưa phân công giảng viên: chỉ quản trị viên chấm bài của lớp này.</li>'
      }</ul>
      ${
        isAdmin
          ? `<form id="teachers-form" class="inline-form">
        ${pickerMarkup("add-teachers", "Phân công giảng viên", "Tìm theo tên hoặc email")}
        <button class="button secondary" type="submit">Phân công</button>
      </form>`
          : ""
      }
    </section>
    ${bandGroups(c)}
    ${archive}
`;
  wireGroups(c);
  wirePicker("add-members", { role: "student", skip: [...c.members, ...invited].map((m) => m.account_id) });
  if (isAdmin) wirePicker("add-teachers", { role: "teacher", free: false, skip: c.teachers.map((t) => t.account_id) });
  const setArchived = (on) => async () => {
    if (on && !window.confirm("Lưu trữ lớp này? Giảng viên của lớp sẽ không còn xem bài của sinh viên trong lớp.")) return;
    const r = await post(`/api/v1/classes/${encodeURIComponent(classId)}/${on ? "archive" : "restore"}`, {});
    if (r) {
      window.toast(on ? "Đã lưu trữ lớp." : "Đã khôi phục lớp.", "ok");
      detailView();
    }
  };
  document.getElementById("class-archive")?.addEventListener("click", setArchived(true));
  document.getElementById("class-restore")?.addEventListener("click", setArchived(false));
  const setCode = (on) => async () => {
    if (on && c.join_code && !window.confirm("Đổi mã? Mã cũ sẽ không dùng được nữa.")) return;
    const url = `/api/v1/classes/${encodeURIComponent(classId)}/code`;
    const r = on ? await post(url, {}) : await window.apiJson(url, { method: "DELETE" });
    if (r) detailView();
  };
  document.getElementById("code-new")?.addEventListener("click", setCode(true));
  document.getElementById("code-off")?.addEventListener("click", setCode(false));
  document.getElementById("code-copy")?.addEventListener("click", () => {
    navigator.clipboard
      ?.writeText(c.join_code)
      .then(() => window.toast("Đã sao chép mã.", "ok"))
      .catch(() => {});
  });
  root.querySelectorAll("button[data-withdraw]").forEach((b) =>
    b.addEventListener("click", async () => {
      const r = await window.apiJson(
        `/api/v1/classes/${encodeURIComponent(classId)}/invites/${encodeURIComponent(b.dataset.withdraw)}`,
        { method: "DELETE" },
      );
      if (r) detailView();
    }),
  );
  root.querySelectorAll("button[data-remove]").forEach((b) =>
    b.addEventListener("click", async () => {
      const r = await window.apiJson(
        `/api/v1/classes/${encodeURIComponent(classId)}/members/${encodeURIComponent(b.dataset.remove)}`,
        { method: "DELETE" },
      );
      if (r) detailView();
    }),
  );
  root.querySelectorAll("button[data-unteach]").forEach((b) =>
    b.addEventListener("click", async () => {
      const r = await window.apiJson(
        `/api/v1/classes/${encodeURIComponent(classId)}/teachers/${encodeURIComponent(b.dataset.unteach)}`,
        { method: "DELETE" },
      );
      if (r) detailView();
    }),
  );
  const teachersForm = document.getElementById("teachers-form");
  if (teachersForm)
    teachersForm.addEventListener("submit", async (e) => {
      e.preventDefault();
      const emails = pickers["add-teachers"].emails();
      if (!emails || !emails.length) return;
      // One request per teacher: the API assigns one at a time and says why it refuses.
      let added = 0;
      let done = 0;
      for (const email of emails) {
        const d = await post(`/api/v1/classes/${encodeURIComponent(classId)}/teachers`, { email });
        if (!d) break;
        done += 1;
        if (d.added) added += 1;
      }
      if (!done) return;
      window.toast(added ? `Đã phân công ${added} giảng viên.` : "Giảng viên đã dạy lớp này.", "ok");
      detailView();
    });
  document.getElementById("members-form").addEventListener("submit", async (e) => {
    e.preventDefault();
    const people = pickers["add-members"].emails();
    if (!people || !people.length) return;
    const d = await post(`/api/v1/classes/${encodeURIComponent(classId)}/members`, { people });
    if (!d) return;
    const parts = [isAdmin ? `Đã thêm ${d.added.length}` : `Đã gửi ${d.invited.length} lời mời`];
    if (d.pending?.length) parts.push(`${d.pending.length} đã mời, đang chờ trả lời`);
    if (d.already.length) parts.push(`${d.already.length} đã ở trong lớp`);
    const notStudents = d.not_students || [];
    if (notStudents.length) parts.push(`không phải tài khoản sinh viên: ${notStudents.join(", ")}`);
    if (d.unknown.length) parts.push(`không tìm thấy: ${d.unknown.join(", ")}`);
    window.toast(parts.join("; "), d.unknown.length || notStudents.length ? "warn" : "ok");
    detailView();
  });
}

if (classId) detailView();
else listView();
