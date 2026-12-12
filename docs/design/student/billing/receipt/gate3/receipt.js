const el = (id) => document.getElementById(id);
const sprite = "/static/icons.svg";
const amount = new Intl.NumberFormat("vi-VN");
const date = new Intl.DateTimeFormat("vi-VN", {
  timeZone: "Asia/Ho_Chi_Minh", day: "2-digit", month: "2-digit", year: "numeric",
});
const time = new Intl.DateTimeFormat("vi-VN", {
  timeZone: "Asia/Ho_Chi_Minh", hour: "2-digit", minute: "2-digit", hourCycle: "h23",
});
const sampleOrder = {
  code: "DL261202C3F4A5",
  plan: "Gói 10 lượt chấm và luyện nói",
  runs: 10,
  amount: 19000,
  gateway: "payOS",
  buyer: "Học viên mẫu",
  createdAt: "2026-12-02T09:57:00+07:00",
  settledAt: "2026-12-02T09:58:00+07:00",
  reference: "GD-MAU-175",
  email: "support@example.test",
  sandbox: false,
};
const cases = {
  BR01: sampleOrder,
  BR02: { ...sampleOrder, code: "DL261202MAUTHU", gateway: "Cổng thử", sandbox: true, reference: "GD-MAU-THU" },
  BR03a: { ...sampleOrder, code: "GT261202MAUPLUS", plan: "Gói Plus · 30 ngày", runs: 60, amount: 49000, reference: "GD-MAU-PLUS" },
  BR03b: { ...sampleOrder, code: "GT261202MAUNANG", plan: "Nâng lên gói Pro", runs: 90, amount: 50000, reference: "GD-MAU-NANG" },
  BR04: { ...sampleOrder, code: "DL261202MAUDONDAI-LONG-175", settledAt: null, reference: null, email: null },
};

function addFact(label, value, icon) {
  const item = document.createElement("div");
  item.className = "receipt-fact";
  item.innerHTML = '<dt><svg class="icon" aria-hidden="true"><use href="' + sprite + '#i-' + icon + '"/></svg><span></span></dt><dd></dd>';
  item.querySelector("span").textContent = label;
  item.querySelector("dd").textContent = value;
  return item;
}

function formatTime(value) {
  return value ? date.format(new Date(value)) + " " + time.format(new Date(value)) : "—";
}

function update() {
  const scene = el("scene").value;
  const order = cases[scene];
  const theme = el("theme").value;
  const money = amount.format(order.amount) + " đ";
  document.documentElement.dataset.theme = theme;
  document.body.dataset.scene = scene;
  el("theme-toggle").setAttribute("aria-pressed", String(theme === "dark"));
  el("order-code").textContent = order.code;
  el("plan").textContent = order.plan;
  el("runs").textContent = order.runs;
  el("mobile-runs").textContent = order.runs + " lượt";
  for (const heading of document.querySelectorAll("[data-amount]")) heading.textContent = money;
  el("sandbox").hidden = !order.sandbox;
  el("print-sandbox").hidden = !order.sandbox;
  el("receipt-details").replaceChildren(
    addFact("Bên mua", order.buyer, "user"),
    addFact("Bên bán", "SpeakUp", "home"),
    addFact("Cổng thanh toán", order.gateway, "shield"),
    addFact("Đặt lúc", formatTime(order.createdAt), "clock"),
    addFact("Thanh toán lúc", formatTime(order.settledAt), "check"),
    addFact("Mã giao dịch", order.reference || "—", "file-check"),
  );
  el("support-message").textContent = order.email ? "Gặp sự cố thanh toán? Hãy gửi mã đơn hàng qua email hỗ trợ." : "Gửi mã đơn cho quản trị viên.";
  const email = el("support-email");
  email.hidden = !order.email;
  if (order.email) email.href = "mailto:" + order.email + "?subject=" + encodeURIComponent("Hỗ trợ đơn " + order.code);
  else email.removeAttribute("href");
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
  const wallet = document.createElement("a");
  wallet.href = "/credits";
  wallet.setAttribute("aria-current", "page");
  wallet.innerHTML = '<svg class="icon" aria-hidden="true"><use href="/static/icons.svg#i-star"/></svg><span class="nav-label">Lượt của tôi</span>';
  document.querySelector(".app-sidebar .site-nav").append(wallet);
}

function change() {
  update();
  const url = new URL(location.href);
  url.searchParams.set("scene", el("scene").value);
  url.searchParams.set("theme", el("theme").value);
  history.replaceState(null, "", url);
}

const query = new URLSearchParams(location.search);
el("scene").value = Object.hasOwn(cases, query.get("scene")) ? query.get("scene") : "BR01";
el("theme").value = query.get("theme") === "dark" ? "dark" : "light";
el("review").hidden = query.get("review") === "hide";
el("review").open = query.get("review") === "open";
mountChrome();
update();
el("scene").addEventListener("change", change);
el("theme").addEventListener("change", change);
el("print").addEventListener("click", () => window.print());
