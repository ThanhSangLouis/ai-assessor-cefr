const element = (id) => document.getElementById(id);
const sprite = "/static/icons.svg";
const sampleEmail = "hotro@speakup.fit";
const student = { role: "student", supportEmail: sampleEmail, metered: true, passageRuns: 1, pendingMinutes: 15 };
const cases = {
  PT01: student,
  PT02: { ...student, supportEmail: "" },
  PT03A: { ...student, role: "guest" },
  PT03B: { ...student, role: "guest", supportEmail: "" },
  PT03C: { ...student, role: "teacher" },
  PT03D: { ...student, role: "admin", supportEmail: "" },
  PT04: { ...student, metered: false },
  PT05: { ...student, supportEmail: "hotro-thanhtoan-va-doisoat-donhang@speakup.example" },
};
const teacherLinks = [
  ["/teach/review", "inbox", "Hàng đợi duyệt"],
  ["/teach/stats", "chart", "Thống kê"],
  ["/teach/classes", "users", "Lớp học"],
  ["/teach/tasks", "mic", "Đề đánh giá"],
  ["/teach", "layers", "Lộ trình luyện"],
];
const adminLinks = [
  ["/admin", "home", "Tổng quan"],
  ["/admin/accounts", "user", "Tài khoản"],
  ["/admin/orders", "clipboard", "Đơn hàng"],
  ["/admin/ai", "sparkle", "AI viết lại"],
  ["/admin/models", "chip", "Mô hình"],
  ["/admin/config", "scale", "Cấu hình"],
];

function navLink([href, glyph, label]) {
  const link = document.createElement("a");
  link.href = href;
  link.innerHTML = '<svg class="icon" aria-hidden="true"><use href="' + sprite + '#i-' + glyph + '"/></svg><span class="nav-label"></span>';
  link.querySelector("span").textContent = label;
  return link;
}

function makeGroup(label) {
  const group = document.createElement("p");
  group.className = "nav-group";
  group.textContent = label;
  group.setAttribute("aria-hidden", "true");
  return group;
}

function mountPublicHeader() {
  const header = document.createElement("header");
  header.className = "terms-public-header";
  header.hidden = true;
  const brand = document.querySelector(".app-sidebar .brand").cloneNode(true);
  brand.href = "/";
  header.append(brand);
  header.insertAdjacentHTML("beforeend", '<nav aria-label="Điều hướng chính"><a href="/#how-it-works">Cách hoạt động</a><a href="/#scaffolding-method">Phương pháp</a><a href="/#for-teachers">Giảng viên</a><a href="/#faq">Hỏi đáp</a><a href="/bands">Khung CEFR</a></nav><div class="terms-public-actions"><a class="terms-login" href="/login">Đăng nhập</a><button type="button" id="public-theme" aria-label="Chuyển đổi giao diện sáng/tối"><svg class="icon" aria-hidden="true"><use/></svg><span></span></button></div>');
  document.body.prepend(header);
  element("public-theme").addEventListener("click", () => {
    element("theme").value = element("theme").value === "dark" ? "light" : "dark";
    update();
  });
  return header;
}

function mountChrome() {
  for (const key of Object.keys(commonChromeMarkup)) {
    commonChromeMarkup[key] = commonChromeMarkup[key].replaceAll("../../../../src/aicefr/api/static/icons.svg", sprite);
  }
  installCommonChrome();
  for (const a of document.querySelectorAll(".app-sidebar a, .mobile-topbar a, .app-tabbar a")) {
    a.href = new URL(a.href).pathname;
    a.classList.remove("on", "active");
    a.removeAttribute("aria-current");
  }
}

mountChrome();
const sidebarNav = document.querySelector(".app-sidebar .site-nav");
const studentLinks = [...sidebarNav.children];
const tabs = document.querySelector(".app-tabbar");
const rail = element("app-sidebar");
const mobileHeader = document.querySelector(".mobile-topbar");
const publicHeader = mountPublicHeader();

function renderChrome(fixture) {
  const guest = fixture.role === "guest";
  const studentRole = fixture.role === "student";
  document.body.dataset.role = fixture.role;
  document.body.classList.toggle("has-sidebar", !guest);
  document.body.classList.toggle("role-student", studentRole);
  document.body.classList.toggle("role-teacher", fixture.role === "teacher");
  document.body.classList.toggle("role-admin", fixture.role === "admin");
  document.body.classList.remove("drawer-open");
  element("review-open-menu").setAttribute("aria-expanded", "false");
  publicHeader.hidden = !guest;
  rail.hidden = guest;
  mobileHeader.hidden = guest;
  tabs.hidden = !studentRole;
  if (studentRole) {
    sidebarNav.replaceChildren(...studentLinks);
    if (fixture.metered) {
      const wallet = navLink(["/credits", "star", "Lượt của tôi"]);
      wallet.setAttribute("aria-current", "page");
      sidebarNav.append(wallet);
    }
  } else if (!guest) {
    const staff = teacherLinks.map(navLink);
    sidebarNav.replaceChildren(...(fixture.role === "admin"
      ? [makeGroup("Quản trị"), ...adminLinks.map(navLink), makeGroup("Giảng dạy"), ...staff] : staff));
  }
  if (!guest) {
    const label = { student: "Sinh viên", teacher: "Giảng viên", admin: "Quản trị viên" }[fixture.role];
    const displayName = studentRole ? "Học viên mẫu" : "Tài khoản mẫu";
    rail.querySelector(".who-name").textContent = displayName;
    rail.querySelector(".who-role").textContent = label;
    rail.querySelector(".account-panel-name").textContent = displayName;
    rail.querySelector(".account-button").setAttribute("aria-label", "Tài khoản " + displayName + ", " + label);
    const brandRoute = studentRole ? "/practice" : fixture.role === "admin" ? "/admin" : "/teach/review";
    rail.querySelector(".brand").href = brandRoute;
    mobileHeader.querySelector(".brand").href = brandRoute;
  }
}

function renderContact(email) {
  element("contact-email").hidden = !email;
  element("contact-admin").hidden = Boolean(email);
  const link = element("support-email");
  link.replaceChildren();
  if (!email) {
    link.removeAttribute("href");
    return;
  }
  link.href = "mailto:" + email;
  const parts = email.split(/(?<=[-@])/);
  parts.forEach((part, index) => {
    if (index) link.append(document.createElement("wbr"));
    link.append(part);
  });
}

function update() {
  const scene = element("scene").value;
  const theme = element("theme").value;
  const fixture = cases[scene];
  const dark = theme === "dark";
  document.documentElement.dataset.theme = theme;
  if (document.body.dataset.scene !== scene) {
    document.body.dataset.scene = scene;
    renderChrome(fixture);
    renderContact(fixture.supportEmail);
    element("passage-runs").textContent = fixture.passageRuns;
    element("pending-minutes").textContent = fixture.pendingMinutes;
  }
  element("theme-toggle").setAttribute("aria-pressed", String(dark));
  const button = element("public-theme");
  button.querySelector("use").setAttribute("href", sprite + "#i-" + (dark ? "sun" : "moon"));
  button.querySelector("span").textContent = dark ? "Giao diện sáng" : "Giao diện tối";
  button.setAttribute("aria-pressed", String(dark));
  const url = new URL(location.href);
  url.searchParams.set("scene", scene);
  url.searchParams.set("theme", theme);
  history.replaceState(null, "", url);
}

const query = new URLSearchParams(location.search);
element("scene").value = Object.hasOwn(cases, query.get("scene")) ? query.get("scene") : "PT01";
element("theme").value = query.get("theme") === "dark" ? "dark" : "light";
element("review").hidden = query.get("review") === "hide";
element("review").open = query.get("review") === "open";
element("scene").addEventListener("change", update);
element("theme").addEventListener("change", update);
update();
