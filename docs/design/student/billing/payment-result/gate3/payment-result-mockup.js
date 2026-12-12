const sprite = "/static/icons.svg";
const element = (id) => document.getElementById(id);
const iconHref = (name) => /^(cr|pr)-/.test(name) ? "#"+name : sprite+"#i-"+name;
const icon = (name) => '<svg class="icon" aria-hidden="true" focusable="false"><use href="'+iconHref(name)+'"></use></svg>';
const viewport = matchMedia("(max-width: 900px)");
const currency = new Intl.NumberFormat("vi-VN");
const order = (overrides = {}) => ({
  kind: "pack",
  credited: true,
  runs: 10,
  amount_vnd: 19000,
  gateway: "payOS",
  order_id: "DEMO-S174-81",
  settled_at: "2026-12-06T10:24:00+07:00",
  ...overrides,
});

const scenes = {
  PR01: { label: "Đã trả và đã cộng lượt", state: "paid", order: order() },
  PR02: { label: "Đã trả, đang cộng lượt", state: "paid", order: order({ credited: false }) },
  PR03: { label: "Gói tháng đã cộng", state: "paid", order: order({ kind: "plan", runs: 60, amount_vnd: 49000 }) },
  PR04: { label: "Gói tháng đang cộng", state: "paid", order: order({ kind: "plan", credited: false, runs: 60, amount_vnd: 49000 }) },
  PR05: { label: "Đang chờ cổng xác nhận", state: "pending", order: order({ settled_at: null }) },
  PR06: { label: "Đã huỷ giao dịch", state: "cancelled", order: order({ settled_at: null }) },
  PR07: { label: "Thanh toán không thành công", state: "failed", order: order({ settled_at: null }) },
  PR08: { label: "Đơn đã hết hạn chờ", state: "expired", order: order({ settled_at: null }) },
  PR09: { label: "Bạn đã rời trang thanh toán", state: "left", gateway: "payOS" },
  PR10: { label: "Chưa xác nhận được với cổng", state: "unconfirmed", gateway: "payOS" },
  PR11: { label: "Callback không hợp lệ hoặc thiếu đơn", state: "invalid" },
  PR12: { label: "Số tiền không khớp", state: "amount" },
  PR13: { label: "Môi trường thử", state: "paid", test: true, order: order({ gateway: "Cổng thử" }) },
  PR14: { label: "Phiên đăng nhập đã hết", state: "paid", guest: true, order: order() },
  PR15: { label: "Mã đơn dài và giờ thanh toán trống", state: "paid", order: order({ order_id: "DEMO-S174-81-LONG-001-2026", settled_at: null }) },
};

const walletUnchanged = "Ví lượt không thay đổi.";
const templates = {
  paid: { title: ["Thanh toán","thành công"] },
  pending: { title: ["Đang chờ","cổng xác nhận"], glyph: "list" },
  cancelled: { title: ["Đã huỷ","giao dịch"], summary: walletUnchanged, glyph: "pr-wallet", retry: true, facts: true },
  failed: { title: ["Thanh toán","không thành công"], summary: walletUnchanged, glyph: "pr-wallet", retry: true, facts: true },
  expired: { title: ["Đơn đã","hết hạn chờ"], summary: walletUnchanged, glyph: "pr-wallet", retry: true, facts: true },
  left: { title: ["Bạn đã rời trang thanh toán"], glyph: "info", retry: true, simple: true },
  unconfirmed: { title: ["Chưa xác nhận","được với payOS"], glyph: "list" },
  invalid: { title: ["Không xác nhận được kết quả thanh toán"], glyph: "alert", summary: "Địa chỉ trả về không hợp lệ. Không có gì thay đổi.", simple: true },
  amount: { title: ["Không xác nhận được kết quả thanh toán"], glyph: "alert", summary: "Số tiền cổng báo về không khớp với đơn. Không có gì thay đổi.", simple: true },
};

function vnTime(value) {
  if (!value) return "—";
  const date = new Date(value);
  const day = date.toLocaleDateString("vi-VN", { timeZone: "Asia/Ho_Chi_Minh", day: "2-digit", month: "2-digit", year: "numeric" });
  const time = date.toLocaleTimeString("vi-VN", { timeZone: "Asia/Ho_Chi_Minh", hour: "2-digit", minute: "2-digit", hourCycle: "h23" });
  return day+" "+time;
}

function fact(label, value, glyph) {
  const row = document.createElement("div");
  row.className = "pr-fact";
  row.innerHTML = '<dt><span class="pr-tile">'+icon(glyph)+'</span><span class="pr-fact-label"></span></dt><dd></dd>';
  row.querySelector(".pr-fact-label").textContent = label;
  row.querySelector("dd").textContent = value;
  return row;
}

function action(href, label, glyph, modifier, arrow = false) {
  const link = document.createElement("a");
  link.className = "pr-button pr-"+modifier;
  link.href = href;
  link.innerHTML = (glyph ? icon(glyph) : "")+"<span></span>"+(arrow ? icon("arrow-right") : "");
  link.querySelector("span").textContent = label;
  return link;
}

function applyBounds(id, coords) {
  if (!coords) return;
  const style = element(id).style;
  ["x","y","w","h"].forEach((key, index) => style.setProperty("--"+key, coords[index]));
}

function setLayout(state, theme) {
  const key = (viewport.matches ? "mobile" : "desktop")+"-"+theme;
  const layout = resultLayouts[key][state];
  const art = illustrationLayouts[key][state];
  for (const [part, bounds] of Object.entries(art)) {
    const id = part+"-art";
    element(id).src = "art/crops/"+key+"-"+state+"-"+part+".webp";
    applyBounds(id, bounds);
  }
  applyBounds("badge-sparks", art.badge);
  applyBounds("result-title", layout.title);
  applyBounds("result-card", layout.card);
  applyBounds("gain", layout.gain);
  applyBounds("support", layout.support);
  if (layout.gain) {
    element("coins").src = "art/"+key+"-coins.webp";
    element("support-art").src = "art/"+key+"-support.webp";
  }
}

function themeIsDark() { return element("theme").value === "dark"; }

function renderTitle(template, state, gateway) {
  const heading = element("result-title");
  const [first, second] = template.title;
  const simple = template.simple || (viewport.matches && themeIsDark() && state === "failed");
  heading.classList.toggle("pr-title-simple", Boolean(simple));
  heading.replaceChildren(document.createTextNode(first));
  if (second && simple) heading.append(" "+second);
  if (second && !simple) {
    const line = document.createElement("span");
    line.textContent = state === "unconfirmed" ? "được với "+gateway : second;
    heading.append(document.createTextNode(" "), line);
  }
}

function renderSummary(scene, template) {
  const summary = element("state-summary");
  summary.hidden = scene.state === "paid";
  if (summary.hidden) return;
  const text = document.createElement("span");
  if (scene.state === "pending") {
    const reference = document.createElement("strong");
    reference.textContent = scene.order.order_id;
    text.append("Đơn ", reference, " sẽ tự cập nhật khi cổng báo về.");
  } else if (scene.state === "left") {
    text.textContent = "Chưa trả gì qua "+scene.gateway+". Đơn tự hết hạn sau ít phút.";
  } else if (scene.state === "unconfirmed") {
    text.textContent = "Nếu bạn đã trả, đơn sẽ được ghi nhận khi "+scene.gateway+" báo về.";
  } else {
    text.textContent = template.summary;
  }
  const tile = document.createElement("span");
  tile.className = "pr-tile";
  tile.innerHTML = icon(template.glyph);
  summary.replaceChildren(tile,text);
}

function render() {
  const scene = scenes[element("scene").value];
  const theme = element("theme").value === "dark" ? "dark" : "light";
  const template = templates[scene.state];
  const paid = scene.state === "paid";
  document.documentElement.dataset.theme = theme;
  document.body.dataset.state = scene.state;
  document.body.classList.toggle("pr-guest", Boolean(scene.guest));
  document.body.classList.toggle("has-sidebar", !scene.guest);
  if (scene.guest) {
    document.body.classList.remove("drawer-open");
    element("review-open-menu").setAttribute("aria-expanded", "false");
  }
  element("guest-header").hidden = !scene.guest;
  element("guest-theme").setAttribute("aria-label", theme === "dark" ? "Dùng giao diện sáng" : "Dùng giao diện tối");
  element("guest-theme").innerHTML = icon(theme === "dark" ? "sun" : "moon");
  element("theme-toggle").setAttribute("aria-pressed", String(theme === "dark"));

  const notice = element("notice");
  notice.hidden = !scene.test && !scene.guest;
  notice.textContent = scene.test ? "Môi trường thử · Không có tiền thật" : "Phiên đã hết · Đăng nhập để xem biên nhận";
  renderTitle(template, scene.state, scene.gateway);
  renderSummary(scene, template);
  setLayout(scene.state, theme);

  element("gain").hidden = !paid;
  element("support").hidden = !paid;
  element("details-title").hidden = !paid;
  element("result-card").setAttribute("aria-labelledby", paid ? "details-title" : "result-title");
  const facts = element("facts");
  facts.hidden = !paid && !template.facts;
  facts.replaceChildren();
  const actions = element("actions");

  if (paid) {
    const item = scene.order;
    const plan = item.kind === "plan";
    const note = plan ? (item.credited ? "Đã vào gói tháng" : "Đang được cộng") : (item.credited ? "Đã vào ví" : "Đang vào ví");
    element("credit-value").textContent = "+"+currency.format(item.runs)+(plan ? " bài" : " lượt");
    element("credit-note").innerHTML = item.credited ? icon("pr-wallet")+"<span></span>" : "<span></span>";
    element("credit-note").querySelector("span").textContent = note;
    facts.append(fact("Số tiền",currency.format(item.amount_vnd)+" đ","cr-coins"));
    facts.append(fact("Cổng thanh toán",item.gateway,"pr-wallet"));
    facts.append(fact("Mã đơn",item.order_id,"pr-barcode"));
    facts.append(fact("Thời gian thanh toán",vnTime(item.settled_at),"cr-calendar"));
    actions.replaceChildren(
      action("/practice","Luyện nói ngay","mic","primary",true),
      action("/billing/orders/"+encodeURIComponent(item.order_id)+"/receipt","Xem biên nhận","printer","receipt"),
    );
  } else {
    if (template.facts) {
      facts.append(fact("Số tiền",currency.format(scene.order.amount_vnd)+" đ","cr-coins"));
      facts.append(fact("Mã đơn",scene.order.order_id,"list"));
    }
    const plainAction = template.simple || (scene.state === "failed" && theme === "dark" && viewport.matches);
    actions.replaceChildren(action("/credits",template.retry ? "Đặt lại gói" : "Lượt của tôi",null,plainAction ? "plain" : "primary",scene.state === "pending"));
  }
}

function installShell() {
  for (const key of Object.keys(commonChromeMarkup)) {
    commonChromeMarkup[key] = commonChromeMarkup[key].replaceAll("../../../../src/aicefr/api/static/icons.svg", sprite);
  }
  installCommonChrome();
  const shell = document.querySelectorAll(".app-sidebar,.mobile-topbar,.app-tabbar");
  shell.forEach((part) => {
    part.querySelectorAll("use").forEach((use) => use.setAttribute("href", use.getAttribute("href").replace("../../../../src/aicefr/api/static/icons.svg", sprite)));
    part.querySelectorAll('a[href^="http://localhost:8000/"]').forEach((link) => {
      link.href = new URL(link.href).pathname;
    });
    part.querySelectorAll("[aria-current],.on,.active").forEach((item) => {
      item.removeAttribute("aria-current");
      item.classList.remove("on","active");
    });
  });
  const nav = document.querySelector(".app-sidebar .site-nav");
  const wallet = action("/credits","Lượt của tôi","star","nav");
  wallet.className = "";
  wallet.querySelector("span").className = "nav-label";
  wallet.setAttribute("aria-current","page");
  nav.append(wallet);
  element("wallet-back").innerHTML = icon("chevron-left")+"<span>Lượt của tôi</span>";
  element("details-title").innerHTML = '<span class="pr-tile">'+icon("list")+'</span>Chi tiết giao dịch';
  element("support-title").innerHTML = '<span class="pr-tile">'+icon("headphones")+'</span>Hỗ trợ thanh toán';
  document.querySelector(".pr-support a").insertAdjacentHTML("beforeend",icon("chevron-right"));

  const header = document.createElement("header");
  header.id = "guest-header";
  header.className = "pr-guest-header";
  const brand = document.querySelector(".mobile-brand").cloneNode(true);
  brand.href = "/";
  header.append(brand);
  header.insertAdjacentHTML("beforeend",'<nav aria-label="Điều hướng chính"><a href="/#how-it-works">Cách hoạt động</a><a href="/#scaffolding-method">Phương pháp</a><a href="/#for-teachers">Giảng viên</a><a href="/#faq">Hỏi đáp</a><a href="/bands">Khung CEFR</a></nav><button type="button" id="guest-theme"></button><a class="pr-login" href="/login">Đăng nhập</a>');
  document.body.prepend(header);
  element("guest-theme").addEventListener("click", () => {
    element("theme").value = element("theme").value === "dark" ? "light" : "dark";
    refresh();
  });
}

function refresh() {
  render();
  const url = new URL(location.href);
  url.searchParams.set("scene",element("scene").value);
  url.searchParams.set("theme",element("theme").value);
  url.searchParams.delete("view");
  history.replaceState(null,"",url);
}

const query = new URLSearchParams(location.search);
for (const [id, scene] of Object.entries(scenes)) {
  element("scene").add(new Option(id+" · "+scene.label,id));
}
element("scene").value = Object.hasOwn(scenes,query.get("scene")) ? query.get("scene") : "PR01";
element("theme").value = query.get("theme") === "dark" ? "dark" : "light";
element("review").hidden = query.get("review") === "hide";
element("review").open = query.get("review") === "open";
installShell();
element("scene").addEventListener("change",refresh);
element("theme").addEventListener("change",refresh);
element("reset").addEventListener("click", () => {
  element("scene").value = "PR01";
  element("theme").value = "light";
  refresh();
  element("scene").focus();
});
viewport.addEventListener("change",render);
render();
