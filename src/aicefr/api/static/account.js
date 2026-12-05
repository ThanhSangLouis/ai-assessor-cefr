// The account page (D028, D029, SCRUM-172): profile, reminders, password,
// Google, display and, for a student, their data, on one page with no tabs.
// An account still on a temporary password gets the password form alone:
// everything else would be refused by the server.
//
// The rules shown under the new-password field tick themselves as the person
// types, so a refusal from the server is the exception, not the way to learn
// the rules. The server checks them again; this is only the courtesy layer.
const escapeHtml = window.escapeHtml;
const homeEl = document.getElementById("account-home");
const home = homeEl.dataset.home || "/";
const firstTime = !!homeEl.dataset.first;

let me = null;
// Told by the email section when the address turns out verified or not.
let onEmailState = () => {};

// "#security" and "#activity" are addresses older pages and emails link to:
// both now mean the password card.
function followHash() {
  const id = { "#security": "security", "#activity": "security", "#data": "data" }[location.hash];
  const target = id && document.getElementById(id);
  if (target) target.scrollIntoView({ block: "start" });
}
window.addEventListener("hashchange", followHash);

function loadMe() {
  return fetch("/api/v1/me/account")
    .then((r) => (window.redirectToLoginIfExpired(r) ? null : r.json()))
    .then((data) => {
      if (!data) return null;
      me = data;
      document.getElementById("first-time").hidden = !data.must_change_password;
      paintContact();
      paintGoogle();
      checkRules();
      return data;
    })
    .catch(() => null);
}

// ---------------------------------------------------------------- contact (D071)
// The sign-in email and the full name. Changing an email the account already
// signs in with asks for the password; adding a first one does not.
const contactForm = document.getElementById("contact-form");
const contactName = document.getElementById("contact-name");
const contactEmail = document.getElementById("contact-email");
const contactPassword = document.getElementById("contact-password");
const contactPasswordRow = document.getElementById("contact-password-row");
const contactMessage = document.getElementById("contact-message");

function paintContact() {
  if (!contactForm || !me) return;
  contactName.value = me.full_name || "";
  contactEmail.value = me.email || "";
  const state = document.getElementById("contact-email-state");
  state.textContent = !me.email
    ? "Tài khoản chưa có email. Thêm email để đăng nhập bằng email hoặc Google."
    : me.email_verified
      ? "Email đã xác minh."
      : "Email chưa xác minh.";
  contactPasswordRow.hidden = true;
  contactPassword.value = "";
  // The card's head says the name once there is one, and the role under it.
  const nameEl = document.getElementById("ac-name");
  const roleEl = document.getElementById("ac-role");
  nameEl.textContent = me.full_name || "";
  nameEl.hidden = !me.full_name;
  roleEl.className = me.full_name ? "rs-muted" : "ac-name";
  const who = document.querySelector(".account-button .who-name");
  if (who && me.full_name) who.textContent = me.full_name;
}

if (contactForm) {
  contactEmail.addEventListener("input", () => {
    const moving = !!(me && me.email) && contactEmail.value.trim().toLowerCase() !== me.email;
    contactPasswordRow.hidden = !moving;
  });
  contactForm.addEventListener("submit", async (e) => {
    e.preventDefault();
    contactMessage.innerHTML = "";
    const body = { full_name: contactName.value.trim(), email: contactEmail.value.trim() };
    if (!contactPasswordRow.hidden) body.current_password = contactPassword.value;
    const save = document.getElementById("contact-save");
    save.disabled = true;
    try {
      const r = await fetch("/api/v1/me/contact", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      if (window.redirectToLoginIfExpired(r)) return;
      const d = await r.json().catch(() => ({}));
      if (!r.ok) {
        const text = typeof d.detail === "string" ? d.detail : "Chưa lưu được.";
        contactMessage.innerHTML = `<p class="error">${window.escapeHtml(text)}</p>`;
        return;
      }
      Object.assign(me, d);
      paintContact();
      onEmailState();
      window.toast("Đã lưu họ tên và email.", "ok");
      const banner = document.getElementById("contact-missing");
      if (banner && me.email) banner.hidden = true;
    } catch (err) {
      contactMessage.innerHTML = '<p class="error">Mất kết nối, hãy thử lại.</p>';
    } finally {
      save.disabled = false;
    }
  });
}

// ---------------------------------------------------------------- avatar
// A photo from the person's own machine (SCRUM-172), or an icon on a colour
// (D029). The photo is cut to a small square here, in the browser, before it
// is sent: the server never holds the original, and what a camera writes into
// a file (place, time, device) does not leave the machine.
const avatarPreview = document.getElementById("avatar-preview");
const avatarFile = document.getElementById("avatar-file");
const avatarUpload = document.getElementById("avatar-upload");
const avatarRemove = document.getElementById("avatar-remove");
const avatarIcons = document.getElementById("avatar-icons");
const AVATAR_SIDE = 256;
const AVATAR_SOURCE_LIMIT = 15 * 1024 * 1024;

function chosen(name) {
  const input = document.querySelector(`input[name="${name}"]:checked`);
  return input ? input.value : null;
}

const photoMarkup = (version) => `<img src="/api/v1/me/avatar?v=${encodeURIComponent(version)}" alt="">`;

// The big avatar and the sidebar's small one show the same thing at once,
// not at the next page load.
function paintAvatar(version) {
  if (!avatarPreview) return;
  const color = chosen("avatar-color");
  const inner = version ? photoMarkup(version) : window.ui.icon(chosen("avatar-icon") || "user");
  avatarPreview.dataset.image = version || "";
  avatarPreview.className = `avatar-lg avatar-${color || "none"}`;
  avatarPreview.innerHTML = inner;
  const small = document.querySelector(".account-button .avatar");
  if (small) {
    small.className = `avatar avatar-${color || "none"}`;
    small.innerHTML = inner;
  }
  avatarRemove.hidden = !version;
  avatarIcons.hidden = !!version;
}

async function patchProfile(body) {
  const r = await fetch("/api/v1/me/profile", {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  if (window.redirectToLoginIfExpired(r)) return null;
  const d = await r.json().catch(() => ({}));
  if (!r.ok) {
    window.toast(typeof d.detail === "string" ? d.detail : "Không lưu được.", "error");
    return null;
  }
  return d;
}

// An icon or a colour saves itself when chosen: there is nothing to confirm.
document.querySelectorAll('input[name="avatar-icon"], input[name="avatar-color"]').forEach((input) =>
  input.addEventListener("change", async () => {
    paintAvatar("");
    const body = { avatar_icon: chosen("avatar-icon") || "user" };
    const color = chosen("avatar-color");
    if (color) body.avatar_color = color;
    if (await patchProfile(body)) window.toast("Đã lưu ảnh đại diện.", "ok");
  })
);

// The middle square of the picture, at 256 px, as a JPEG.
async function squareJpeg(file) {
  const bitmap = await createImageBitmap(file);
  const side = Math.min(bitmap.width, bitmap.height);
  const canvas = document.createElement("canvas");
  canvas.width = AVATAR_SIDE;
  canvas.height = AVATAR_SIDE;
  const ctx = canvas.getContext("2d");
  // A PNG may be see-through; JPEG is not, so it gets a white ground.
  ctx.fillStyle = "#fff";
  ctx.fillRect(0, 0, AVATAR_SIDE, AVATAR_SIDE);
  ctx.drawImage(
    bitmap,
    (bitmap.width - side) / 2,
    (bitmap.height - side) / 2,
    side,
    side,
    0,
    0,
    AVATAR_SIDE,
    AVATAR_SIDE
  );
  if (bitmap.close) bitmap.close();
  return new Promise((resolve) => canvas.toBlob(resolve, "image/jpeg", 0.86));
}

if (avatarUpload) {
  avatarUpload.addEventListener("click", () => avatarFile.click());
  avatarFile.addEventListener("change", async () => {
    const file = avatarFile.files && avatarFile.files[0];
    avatarFile.value = ""; // the same file may be picked again
    if (!file) return;
    if (file.size > AVATAR_SOURCE_LIMIT) {
      window.toast("Ảnh quá lớn. Hãy chọn ảnh dưới 15 MB.", "error");
      return;
    }
    avatarUpload.disabled = true;
    try {
      let blob = null;
      try {
        blob = await squareJpeg(file);
      } catch (err) {
        blob = null;
      }
      if (!blob) {
        window.toast("Không đọc được ảnh này. Hãy chọn ảnh png, jpg hoặc webp.", "error");
        return;
      }
      const body = new FormData();
      body.append("image", blob, "avatar.jpg");
      const r = await fetch("/api/v1/me/avatar", { method: "POST", body });
      if (window.redirectToLoginIfExpired(r)) return;
      const d = await r.json().catch(() => ({}));
      if (!r.ok) {
        window.toast(typeof d.detail === "string" ? d.detail : "Không tải được ảnh lên.", "error");
        return;
      }
      paintAvatar(d.avatar_image);
      window.toast("Đã đổi ảnh đại diện.", "ok");
    } catch (err) {
      window.toast("Mất kết nối, ảnh chưa được tải lên.", "error");
    } finally {
      avatarUpload.disabled = false;
    }
  });
  avatarRemove.addEventListener("click", async () => {
    avatarRemove.disabled = true;
    try {
      const r = await fetch("/api/v1/me/avatar", { method: "DELETE" });
      if (window.redirectToLoginIfExpired(r)) return;
      if (!r.ok) {
        window.toast("Không xoá được ảnh.", "error");
        return;
      }
      paintAvatar("");
      window.toast("Đã xoá ảnh, dùng lại biểu tượng.", "ok");
    } finally {
      avatarRemove.disabled = false;
    }
  });
}

// Display preferences live in this browser only (window.ui.prefs, common.js).
const themeSelect = document.getElementById("pref-theme");
const fontSelect = document.getElementById("pref-font");
if (themeSelect && window.ui.prefs) {
  themeSelect.value = window.ui.prefs.theme();
  fontSelect.value = window.ui.prefs.font();
  themeSelect.addEventListener("change", () => window.ui.prefs.setTheme(themeSelect.value));
  fontSelect.addEventListener("change", () => window.ui.prefs.setFont(fontSelect.value));
}

// ---------------------------------------------------------------- password
const form = document.getElementById("pw-form");
const currentEl = document.getElementById("pw-current");
const newEl = document.getElementById("pw-new");
const showEl = document.getElementById("pw-show");
const saveEl = document.getElementById("pw-save");
const messageEl = document.getElementById("pw-message");

// Each rule line ticks when it holds; the minimum comes from the server.
function checkRules() {
  const value = newEl.value;
  const min = (me && me.min_password_length) || Number(newEl.getAttribute("minlength")) || 8;
  const email = ((me && me.email) || "").trim().toLowerCase();
  const typed = value.trim().toLowerCase();
  const rules = {
    length: value.length >= min,
    email: !!value && typed !== email && typed !== email.split("@")[0],
    different: !!value && value !== currentEl.value,
  };
  document.querySelectorAll("#pw-rules [data-rule]").forEach((li) => {
    li.classList.toggle("met", !!rules[li.dataset.rule]);
  });
  return Object.values(rules).every(Boolean);
}

[newEl, currentEl].forEach((el) => el.addEventListener("input", checkRules));

// One field for the new password and an eye to read it back, instead of
// typing it twice.
showEl.addEventListener("click", () => {
  const show = showEl.getAttribute("aria-pressed") !== "true";
  showEl.setAttribute("aria-pressed", show ? "true" : "false");
  showEl.innerHTML = window.ui.icon(show ? "eye-off" : "eye");
  const label = show ? "Ẩn mật khẩu đang gõ" : "Hiện mật khẩu đang gõ";
  showEl.setAttribute("aria-label", label);
  showEl.title = label;
  [currentEl, newEl].forEach((el) => {
    el.type = show ? "text" : "password";
  });
});

function say(html, kind) {
  messageEl.innerHTML = `<p class="${kind}">${html}</p>`;
}

form.addEventListener("submit", async (e) => {
  e.preventDefault();
  messageEl.innerHTML = "";
  if (!currentEl.value) {
    say("Hãy nhập mật khẩu hiện tại.", "error");
    currentEl.focus();
    return;
  }
  if (!checkRules()) {
    say("Mật khẩu mới chưa đạt các điều kiện ở trên.", "error");
    newEl.focus();
    return;
  }
  saveEl.disabled = true;
  try {
    const r = await fetch("/api/v1/me/password", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ current_password: currentEl.value, new_password: newEl.value }),
    });
    if (window.redirectToLoginIfExpired(r)) return;
    const d = await r.json().catch(() => ({}));
    if (!r.ok) {
      const detail = typeof d.detail === "string" ? d.detail : "Không đổi được mật khẩu.";
      say(escapeHtml(detail), "error");
      return;
    }
    form.reset();
    checkRules();
    const ended = Number(d.sessions_ended) || 0;
    window.toast(
      ended ? `Đã đổi mật khẩu và đăng xuất ${ended} thiết bị khác.` : "Đã đổi mật khẩu.",
      "ok"
    );
    if (firstTime) {
      // The rest of the system opens now; go where this role starts its work.
      location.href = d.home || home;
      return;
    }
    loadMe();
  } catch (err) {
    say("Không kết nối được máy chủ. Mật khẩu chưa được đổi.", "error");
  } finally {
    saveEl.disabled = false;
  }
});

// ---------------------------------------------------------------- Google
const googleState = document.getElementById("google-state");
const googleLink = document.getElementById("google-link");
const googleUnlink = document.getElementById("google-unlink");

function paintGoogle() {
  if (!googleState || !me) return;
  const g = me.google || {};
  const domain = g.domain ? ` Chỉ tài khoản thuộc tên miền ${escapeHtml(g.domain)}.` : "";
  googleState.innerHTML = g.linked
    ? `<span class="success">Đã liên kết</span> từ ${escapeHtml(window.ui.localTime(g.linked_at))}. ` +
      "Bạn đăng nhập được bằng Google hoặc bằng mật khẩu."
    : `Chưa liên kết. Liên kết để đăng nhập bằng Google thay cho mật khẩu.${domain}`;
  googleLink.hidden = !!g.linked;
  googleUnlink.hidden = !g.linked;
}

if (googleUnlink) {
  googleUnlink.addEventListener("click", async () => {
    if (!window.confirm("Gỡ liên kết Google? Sau đó chỉ đăng nhập được bằng email và mật khẩu.")) return;
    googleUnlink.disabled = true;
    const r = await fetch("/api/v1/me/google/unlink", { method: "POST" });
    googleUnlink.disabled = false;
    if (window.redirectToLoginIfExpired(r)) return;
    await r.json().catch(() => ({}));
    if (!r.ok) {
      window.toast("Không gỡ được liên kết Google.", "error");
      return;
    }
    window.toast("Đã gỡ liên kết Google.", "ok");
    loadMe();
  });
}

// FR-34. Through fetch first, so an expired session goes to the login page
// instead of downloading an error page.
const exportAll = document.getElementById("export-all");
if (exportAll) {
  exportAll.addEventListener("click", async () => {
    exportAll.disabled = true;
    try {
      const r = await fetch("/api/v1/me/export.json");
      if (window.redirectToLoginIfExpired(r)) return;
      if (!r.ok) throw new Error("export failed");
      const blob = await r.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = "du-lieu-cua-toi.json";
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
      window.toast("Đã tải dữ liệu của bạn.", "ok");
    } catch (err) {
      window.toast("Không tải được dữ liệu. Hãy thử lại sau.", "error");
    } finally {
      exportAll.disabled = false;
    }
  });
}

// D101: delete my account. The button wakes only when the email is typed again exactly.
const deleteForm = document.getElementById("delete-form");
if (deleteForm) {
  const input = document.getElementById("delete-confirm");
  const button = document.getElementById("delete-button");
  const message = document.getElementById("delete-message");
  const expected = () => ((me && me.email) || "").trim().toLowerCase();
  input.addEventListener("input", () => {
    button.disabled = !expected() || input.value.trim().toLowerCase() !== expected();
  });
  deleteForm.addEventListener("submit", async (e) => {
    e.preventDefault();
    if (button.disabled) return;
    button.disabled = true;
    message.textContent = "";
    try {
      const r = await fetch("/api/v1/me/delete-account", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ confirm: input.value }),
      });
      if (window.redirectToLoginIfExpired(r)) return;
      const d = await r.json().catch(() => ({}));
      if (!r.ok) throw new Error(d.detail || "Không xoá được tài khoản. Hãy thử lại sau.");
      location.replace("/?deleted=1");
    } catch (err) {
      message.innerHTML = `<p class="notice notice-danger">${escapeHtml(err.message)}</p>`;
      button.disabled = false;
    }
  });
}

loadMe().then(followHash);

// ---------------------------------------------------------------- email (D079)
// Verify the address with a code; a verified one may get the study reminder,
// at the hour of the day the learner picks (SCRUM-172).
(function () {
  const form = document.getElementById("verify-form");
  if (!form) return;
  const message = document.getElementById("email-message");
  const card = document.getElementById("remind-card"); // a learner's page only
  const row = document.getElementById("reminder-row");
  const need = document.getElementById("reminder-need");
  const toggle = document.getElementById("reminders");
  const hour = document.getElementById("reminder-hour");
  const send = (url, method, body) =>
    window.apiJson(url, {
      method,
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body || {}),
    });

  // "Sáng, 7 giờ": the part of the day first, as people say it.
  const hourName = (h) =>
    `${h < 11 ? "Sáng" : h < 14 ? "Trưa" : h < 18 ? "Chiều" : "Tối"}, ${h} giờ`;

  function paint(d) {
    if (!d || !d.email) return;
    form.hidden = d.verified || !d.sending;
    if (!card) return;
    // Nothing to offer by email while the deployment sends none; the card may
    // still show for this device's notifications (below).
    row.hidden = !(d.verified && d.sending);
    need.hidden = d.verified || !d.sending;
    toggle.checked = d.reminders;
    hour.innerHTML = d.reminder_hours
      .map((h) => `<option value="${h}">${hourName(h)}</option>`)
      .join("");
    hour.value = String(d.reminder_hour);
    hour.disabled = !d.reminders;
    if (!row.hidden || !need.hidden) card.hidden = false;
  }

  const load = () => window.apiJson("/api/v1/me/email").then(paint);
  onEmailState = load;

  document.getElementById("verify-send").addEventListener("click", async () => {
    const d = await send("/api/v1/me/email/verify/send", "POST");
    if (!d) return;
    message.innerHTML =
      d.status === "wait"
        ? '<p class="muted">Mã vừa được gửi; chờ một phút rồi gửi lại.</p>'
        : '<p class="muted">Đã gửi mã tới email. Mã dùng được 10 phút.</p>';
  });
  form.addEventListener("submit", async (e) => {
    e.preventDefault();
    const d = await send("/api/v1/me/email/verify", "POST", {
      code: document.getElementById("verify-code").value.trim(),
    });
    if (!d) return;
    message.innerHTML = "";
    window.toast("Đã xác minh email.", "ok");
    if (me) me.email_verified = true;
    paintContact();
    load();
  });
  if (card) {
    const save = async (says) => {
      const d = await send("/api/v1/me/email/reminders", "PUT", {
        on: toggle.checked,
        hour: Number(hour.value),
      });
      if (!d) return load(); // refused: show what the server still holds
      hour.disabled = !d.reminders;
      window.toast(says(d), "ok");
      return d;
    };
    toggle.addEventListener("change", () =>
      save((d) => (d.reminders ? "Đã bật email nhắc học." : "Đã tắt email nhắc học."))
    );
    hour.addEventListener("change", () =>
      save((d) => `Sẽ nhắc học lúc ${d.reminder_hour} giờ.`)
    );
  }
  load();
})();

// ---------------------------------------------------------------- notifications
// D088: the switch for this device's notifications. What the browser allows
// decides what the card says; the work is window.ui.push (common.js).
(function () {
  const card = document.getElementById("push-card");
  if (!card) return;
  const stateEl = document.getElementById("push-state");
  const button = document.getElementById("push-toggle");
  const SAYS = {
    on: ["Đang bật trên thiết bị này.", "Tắt thông báo"],
    off: ["Đang tắt trên thiết bị này.", "Bật thông báo"],
    denied: [
      "Trình duyệt đang chặn thông báo của SpeakUp. Mở cài đặt trang (biểu tượng cạnh địa chỉ) " +
        "để cho phép, rồi tải lại trang này.",
      null,
    ],
    unsupported: [
      /iPhone|iPad/.test(navigator.userAgent)
        ? "Trên iPhone và iPad: bấm Chia sẻ, chọn Thêm vào Màn hình chính, rồi mở SpeakUp từ đó " +
          "để bật thông báo."
        : "Trình duyệt này không hỗ trợ thông báo đẩy.",
      null,
    ],
  };
  let current = "off";

  async function paint() {
    current = await window.ui.push.state();
    if (current === "unavailable") {
      card.hidden = true; // the server has no keys: nothing to offer
      return;
    }
    const [says, action] = SAYS[current] || SAYS.off;
    card.hidden = false;
    document.getElementById("remind-card").hidden = false;
    stateEl.textContent = says;
    button.hidden = !action;
    if (action) button.textContent = action;
  }

  button.addEventListener("click", async () => {
    button.disabled = true;
    try {
      if (current === "on") {
        await window.ui.push.disable();
        window.toast("Đã tắt thông báo trên thiết bị này.", "ok");
      } else if (await window.ui.push.enable()) {
        window.toast("Đã bật thông báo. SpeakUp sẽ báo khi bài nói chấm xong.", "ok");
      } else if (Notification.permission !== "denied") {
        window.toast("Chưa bật được thông báo. Thử lại sau.", "warn");
      }
    } catch (err) {
      window.toast("Chưa bật được thông báo trên trình duyệt này.", "error");
    } finally {
      button.disabled = false;
      paint();
    }
  });
  paint();
})();
