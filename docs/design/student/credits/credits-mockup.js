// /credits mockup (SCRUM-162, Gate 3). Fixtures follow the shapes of
// GET /api/v1/me/credits and GET /api/v1/me/credit-packs; nothing here calls the API.
// Rendering mirrors src/aicefr/api/static/credits.js so FE can map each block 1:1.
(() => {
  const SPRITE = "../../../../src/aicefr/api/static/icons.svg";
  const icon = (name) => `<svg class="icon" aria-hidden="true" focusable="false"><use href="${SPRITE}#i-${name}"></use></svg>`;
  const own = (name) => `<svg class="icon" aria-hidden="true" focusable="false"><use href="#cr-${name}"></use></svg>`;
  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
  const num = (n) => Number(n).toLocaleString("vi-VN", { maximumFractionDigits: 3 });
  const vnd = (n) => `${Number(n).toLocaleString("vi-VN")} đ`;
  // A plan named "Gói …" by the administrator must not read "Gói Gói …".
  const planLabel = (name) => (/^gói\s/i.test(name) ? esc(name) : `Gói ${esc(name)}`);
  const dayMonth = (iso) => {
    const p = new Intl.DateTimeFormat("en-GB", { timeZone: "Asia/Ho_Chi_Minh", day: "2-digit", month: "2-digit" }).formatToParts(new Date(iso));
    const get = (t) => (p.find((x) => x.type === t) || {}).value;
    return `${get("day")}/${get("month")}`;
  };
  const when = (iso) => {
    const d = new Date(iso);
    const time = d.toLocaleTimeString("vi-VN", { hour: "2-digit", minute: "2-digit", timeZone: "Asia/Ho_Chi_Minh" });
    const day = dayMonth(iso);
    return day === "02/12" ? `Hôm nay, ${time}` : day === "01/12" ? `Hôm qua, ${time}` : `${day}, ${time}`;
  };

  // ------------------------------------------------------------------ fixtures
  const PACKS = {
    4: [[5, 10000], [10, 19000], [30, 49000], [100, 149000]],
    3: [[10, 19000], [30, 49000], [100, 149000]],
    1: [[10, 19000]],
  };
  const COINS = { 0: "coins-1", 1: "coins-2", 2: "coins-3", 3: "coins-4" };
  const PLANS = [
    { tier: "plus", name: "Plus", runs: 60, price_vnd: 49000, days: 30 },
    { tier: "pro", name: "Pro", runs: 150, price_vnd: 99000, days: 30 },
  ];
  const GATEWAYS = {
    sandbox: [{ name: "sandbox", title: "Cổng thử", live: false }],
    live: [{ name: "payos", title: "payOS · chuyển khoản QR", live: true }],
    many: [{ name: "payos", title: "payOS · chuyển khoản QR", live: true }, { name: "vnpay", title: "VNPay · thẻ ATM / ví", live: true }],
    none: [],
  };
  const LEDGER = [
    { action: "assessment", state: "held", held_runs: 1, created_at: "2026-12-02T10:24:00+07:00" },
    { action: "practice", state: "charged", charged_runs: 1, created_at: "2026-12-02T09:57:00+07:00" },
    { action: "upgrade", state: "charged", charged_runs: 0, included: true, created_at: "2026-12-02T09:58:00+07:00" },
    { action: "assessment", state: "released", held_runs: 1, created_at: "2026-12-01T21:16:00+07:00" },
    { action: "lesson", state: "charged", charged_runs: 0, free_slot: true, created_at: "2026-12-01T20:03:00+07:00" },
    { action: "assessment", state: "charged", charged_runs: 1, created_at: "2026-12-01T19:41:00+07:00" },
  ];
  const ORDERS = [
    { order_id: "GT2612027A1B2C", plan_name: "Gói Plus · 60 lượt / 30 ngày", kind: "plan", amount_vnd: 49000, status: "pending", status_name: "Chờ thanh toán", credited: false, created_at: "2026-12-02T10:30:00+07:00" },
    { order_id: "DL26120218D9E0", plan_name: "Gói 30 lượt", kind: "pack", amount_vnd: 49000, status: "failed", status_name: "Không thành công", credited: false, created_at: "2026-12-02T10:24:00+07:00" },
    { order_id: "DL261202C3F4A5", plan_name: "Gói 10 lượt", kind: "pack", amount_vnd: 19000, status: "paid", status_name: "Đã thanh toán", credited: false, created_at: "2026-12-02T09:57:00+07:00" },
    { order_id: "DL2612015B6C7D", plan_name: "Gói 100 lượt", kind: "pack", amount_vnd: 149000, status: "cancelled", status_name: "Đã huỷ", credited: false, created_at: "2026-12-01T21:20:00+07:00" },
    { order_id: "DL261201E8F9A0", plan_name: "Gói 100 lượt", kind: "pack", amount_vnd: 149000, status: "paid", status_name: "Đã thanh toán", credited: true, created_at: "2026-12-01T21:16:00+07:00" },
    // expired and never credited: credits.js filters it out, so it must not appear.
    { order_id: "GT261128000000", plan_name: "Gói Pro · 150 lượt / 30 ngày", kind: "plan", amount_vnd: 99000, status: "expired", status_name: "Hết hạn", credited: false, created_at: "2026-11-28T19:41:00+07:00" },
  ];

  function fixture(o) {
    const credits = {
      metering: true, free_runs_left: 2, free_runs_per_cycle: 3, free_runs_renew_on: "2026-12-16",
      free_locked: false, wallet_runs: 10, plan: null, history: LEDGER.slice(),
    };
    const offer = { plans: PLANS.map((p) => ({ ...p })), current: null, next: null, upgrade: null, renews: false, can_buy: true, why_not: "" };
    const packs = {
      on_sale: true, gateways: GATEWAYS[o.gateways],
      packs: PACKS[o.packs].map(([runs, price]) => ({ runs, price_vnd: price, per_run_vnd: Math.round(price / runs) })),
      orders: ORDERS.filter((x) => x.status !== "pending"), plan_offer: offer,
    };
    const running = (tier, used, ends) => {
      const p = PLANS.find((x) => x.tier === tier);
      return { tier, name: p.name, runs: p.runs, used, left: p.runs - used, ends_at: ends };
    };
    switch (o.scene) {
      case "plan":
        offer.current = running("plus", 36, "2026-12-20T23:59:00+07:00");
        offer.upgrade = { tier: "pro", name: "Pro", add_runs: 90, price_vnd: 50000 };
        offer.can_buy = false; offer.why_not = "Mỗi chu kỳ một gói. Hết lượt của gói thì mua thêm lượt lẻ.";
        break;
      case "plan-pro":
        offer.current = running("pro", 40, "2026-12-24T23:59:00+07:00");
        offer.can_buy = false; offer.why_not = "Mỗi chu kỳ một gói. Hết lượt của gói thì mua thêm lượt lẻ.";
        break;
      case "renew":
        offer.current = running("plus", 54, "2026-12-04T23:59:00+07:00");
        offer.renews = true; offer.can_buy = true;
        break;
      case "next":
        offer.current = running("plus", 54, "2026-12-04T23:59:00+07:00");
        offer.next = { tier: "pro", name: "Pro", starts_at: "2026-12-05T00:00:00+07:00" };
        offer.can_buy = false; offer.why_not = "Đã có gói cho kỳ sau. Gói mới chạy tiếp ngay khi gói này hết hạn.";
        break;
      case "pending":
        offer.can_buy = false; offer.why_not = "Đang chờ thanh toán đơn gói tháng nên chưa thể mua gói mới.";
        packs.orders = ORDERS.slice();
        break;
      case "plan-empty":
        offer.current = running("plus", 60, "2026-12-20T23:59:00+07:00");
        offer.upgrade = { tier: "pro", name: "Pro", add_runs: 90, price_vnd: 50000 };
        offer.can_buy = false; offer.why_not = "Gói Plus đã dùng hết lượt. Mua thêm lượt lẻ để luyện tiếp.";
        credits.free_runs_left = 0; credits.wallet_runs = 0;
        break;
      case "zero":
        credits.free_runs_left = 0; credits.wallet_runs = 0;
        break;
      case "unverified":
        credits.free_runs_left = 0; credits.free_locked = true;
        break;
      case "unmetered":
        credits.metering = false;
        break;
      case "off-sale":
        packs.on_sale = false; packs.plan_offer = null;
        break;
      case "plans-only":
        packs.on_sale = false;
        break;
      case "edge":
        credits.free_runs_left = 0; credits.wallet_runs = 123456;
        offer.plans[0].name = "Gói luyện nói dành cho người học nâng cao";
        offer.current = { tier: "plus", name: "Gói luyện nói dành cho người học nâng cao", runs: 60, used: 60, left: 0, ends_at: "2026-12-31T23:59:00+07:00" };
        offer.can_buy = false; offer.why_not = "Mỗi chu kỳ một gói. Hết lượt của gói thì mua thêm lượt lẻ.";
        packs.packs = [{ runs: 1000, price_vnd: 1490000, per_run_vnd: 1490 }, { runs: 99999, price_vnd: 99999000, per_run_vnd: 1000 }];
        break;
    }
    if (offer.current) credits.plan = { current: offer.current };
    if (o.history === "empty") { credits.history = []; packs.orders = []; }
    if (o.history === "long") {
      credits.history = Array.from({ length: 24 }, (_, i) => ({ ...LEDGER[i % LEDGER.length], created_at: new Date(Date.parse("2026-12-02T10:24:00+07:00") - i * 47 * 60000).toISOString() }));
      packs.orders = Array.from({ length: 14 }, (_, i) => ({ ...ORDERS[i % 5], order_id: `DL26120${i}`, created_at: new Date(Date.parse("2026-12-02T10:30:00+07:00") - i * 5 * 3600000).toISOString() }));
    }
    return { credits, packs };
  }

  // ------------------------------------------------------------------ controls (review only)
  const controls = ["theme", "scene", "packs-set", "gateways", "history-set", "order-result"];
  const DEFAULTS = { theme: "light", scene: "ready", "packs-set": "4", gateways: "sandbox", "history-set": "normal", "order-result": "ok" };
  const $ = (id) => document.getElementById(id);
  const opts = () => ({ scene: $("scene").value, packs: $("packs-set").value, gateways: $("gateways").value, history: $("history-set").value });

  function syncUrl() {
    const q = new URLSearchParams();
    controls.forEach((id) => { if ($(id).value !== DEFAULTS[id]) q.set(id, $(id).value); });
    if (activeTab === "orders") q.set("tab", "orders");
    if (document.documentElement.classList.contains("cr-capture")) q.set("review", "hide");
    history.replaceState(null, "", q.toString() ? `?${q}` : location.pathname);
  }
  function restoreUrl() {
    const q = new URLSearchParams(location.search);
    controls.forEach((id) => {
      const v = q.get(id);
      if (v && [...$(id).options].some((o) => o.value === v)) $(id).value = v;
    });
    if (q.get("tab") === "orders") activeTab = "orders";
    if (q.get("review") === "open") $("review").open = true;
    // ?review=hide: hand-off screenshots without the review panel.
    if (q.get("review") === "hide") document.documentElement.classList.add("cr-capture");
  }

  // ------------------------------------------------------------------ chrome: the real sidebar from base.html
  function installChrome() {
    installCommonChrome();
    const side = document.querySelector(".app-sidebar .site-nav");
    side.querySelectorAll("[aria-current]").forEach((a) => a.removeAttribute("aria-current"));
    const link = document.createElement("a");
    link.href = "http://localhost:8000/credits";
    link.setAttribute("aria-current", "page");
    link.innerHTML = `${icon("star")}<span class="nav-label">Lượt của tôi</span>`;
    side.append(link);
    // the tab bar has no /credits entry in base.html: nothing is marked there.
    document.querySelectorAll(".app-tabbar a").forEach((a) => { a.classList.remove("on", "active"); a.removeAttribute("aria-current"); });
  }

  // ------------------------------------------------------------------ render
  let data;
  let activeTab = "ledger";
  let busy = null;

  function render() {
    document.documentElement.dataset.theme = $("theme").value;
    data = fixture(opts());
    const wallet = $("wallet");
    ["plans-card", "packs-card"].forEach((id) => { $(id).hidden = true; });
    $("notices").innerHTML = "";
    $("cost-rule").hidden = true;
    $("history-card").hidden = false;
    $("plans-feedback").hidden = true;
    $("packs-feedback").hidden = true;

    if (opts().scene === "loading") return renderLoading(wallet);
    if (opts().scene === "error") return renderError(wallet);
    wallet.removeAttribute("aria-busy");
    const { credits, packs } = data;
    if (!credits.metering) {
      wallet.className = "cr-wallet is-state";
      wallet.innerHTML = `<span class="cr-state-icon" aria-hidden="true">${icon("info")}</span><h2>Bản triển khai này không tính lượt</h2><p>Mọi bài nói đều được chấm, không cần mua lượt.</p>`;
      $("history-card").hidden = true;
      return;
    }
    renderWallet(wallet, credits);
    $("cost-rule").hidden = false;
    $("cost-rule").innerHTML = `${icon("info")}<span>1 lượt / bài nói · Đã gồm AI viết lại · Bài lỗi được trả lượt</span>`;
    const notes = [];
    if (credits.free_locked) {
      notes.push(`<a class="cr-notice info" href="http://localhost:8000/account#email-card">${icon("message")}<div><b>Xác minh email để nhận ${num(credits.free_runs_per_cycle)} lượt miễn phí mỗi tháng</b><span>Lượt miễn phí đang bị khóa tới khi email được xác minh.</span></div>${icon("chevron-right")}</a>`);
    }
    const total = totalOf(credits);
    if (total === 0 && !credits.free_locked) {
      notes.push(`<div class="cr-notice warn">${icon("alert")}<div><b>Bạn đã dùng hết lượt</b><span>${packs.on_sale ? "Chọn một gói bên dưới để luyện tiếp." : `Lượt miễn phí làm mới vào ${dayMonth(credits.free_runs_renew_on)}.`}</span></div></div>`);
    }
    if (packs.plan_offer && packs.orders.some((x) => x.kind === "plan" && x.status === "pending")) {
      notes.push(`<div class="cr-notice warn">${icon("clock")}<div><b>Đang chờ thanh toán gói tháng</b><span>Bạn có một đơn gói tháng chưa thanh toán. <a href="#panel-orders" data-open-orders>Xem đơn mua lượt</a></span></div></div>`);
    }
    if (!packs.on_sale && !packs.plan_offer) {
      notes.push(`<div class="cr-notice off">${own("ban")}<div><b>Tạm ngừng bán gói</b><span>Hiện chưa thể mua hoặc gia hạn gói. Lượt đang có vẫn dùng bình thường.</span></div></div>`);
    }
    $("notices").innerHTML = notes.join("");
    $("notices").querySelector("[data-open-orders]")?.addEventListener("click", (e) => { e.preventDefault(); selectTab("orders", true); $("history-card").scrollIntoView({ behavior: "smooth" }); });
    if (packs.plan_offer) renderPlans(packs.plan_offer, packs.gateways);
    if (packs.on_sale) renderPacks(packs);
    renderHistory(credits, packs);
  }

  const totalOf = (c) => c.free_runs_left + c.wallet_runs + (c.plan && c.plan.current ? Number(c.plan.current.left) : 0);

  function renderLoading(wallet) {
    wallet.className = "cr-wallet";
    wallet.setAttribute("aria-busy", "true");
    wallet.style.setProperty("--cr-sources", 2);
    wallet.innerHTML = `<div class="cr-total"><span class="cr-tile-icon" aria-hidden="true">${own("coins")}</span><div style="flex:1"><span class="cr-skel" style="width:150px;height:34px"></span><span class="cr-skel" style="width:110px;height:14px;margin-top:10px"></span></div></div>
      <div class="cr-source"><span class="cr-skel" style="width:90px;height:14px"></span><span class="cr-skel" style="width:70px;height:22px;margin-top:10px"></span></div>
      <div class="cr-source"><span class="cr-skel" style="width:90px;height:14px"></span><span class="cr-skel" style="width:70px;height:22px;margin-top:10px"></span></div><span class="visually-hidden">Đang tải số lượt</span>`;
    $("history-card").hidden = true;
  }

  function renderError(wallet) {
    wallet.className = "cr-wallet is-state";
    wallet.removeAttribute("aria-busy");
    wallet.innerHTML = `<span class="cr-state-icon" aria-hidden="true">${icon("alert")}</span><h2>Không tải được số lượt</h2><p>Kiểm tra kết nối mạng rồi thử lại.</p><button type="button" class="cr-btn primary compact" id="retry-load">${icon("refresh")} Thử lại</button>`;
    $("history-card").hidden = true;
    $("retry-load").addEventListener("click", () => {
      $("scene").value = "loading"; render();
      setTimeout(() => { $("scene").value = "ready"; render(); syncUrl(); }, 900);
    });
  }

  function renderWallet(el, c) {
    const plan = c.plan && c.plan.current;
    const sources = [
      `<div class="cr-source${c.free_locked ? " locked" : ""}"><span class="lab">Miễn phí</span><b>${num(c.free_runs_left)} lượt</b><small>${c.free_locked ? "Cần xác minh email" : `Làm mới ${dayMonth(c.free_runs_renew_on)}`}</small></div>`,
    ];
    if (plan) sources.push(`<div class="cr-source plan"><span class="lab">${planLabel(plan.name)}</span><b>${num(plan.left)} lượt</b><small>Đến ${dayMonth(plan.ends_at)}</small></div>`);
    sources.push(`<div class="cr-source"><span class="lab">Đã mua lẻ</span><b>${num(c.wallet_runs)} lượt</b><small>Không hết hạn</small></div>`);
    el.className = `cr-wallet${sources.length > 2 ? " three" : ""}`;
    el.style.setProperty("--cr-sources", sources.length);
    el.innerHTML = `<div class="cr-total"><span class="cr-tile-icon" aria-hidden="true">${own("coins")}</span><div><b>${num(totalOf(c))} lượt</b><small>Còn dùng được</small></div></div>${sources.join("")}`;
  }

  function cta(label, attrs, primary, ariaLabel) {
    return `<button type="button" class="cr-btn${primary ? " primary" : ""} cta" ${attrs} aria-label="${esc(ariaLabel || label)}">${label}</button>`;
  }

  function renderPlans(o, gateways) {
    $("plans-card").hidden = false;
    const now = o.current;
    const canPay = gateways.length > 0;
    $("plans-note").textContent = now ? "Đang dùng" : "30 ngày · Không tự gia hạn";
    let head = "";
    if (now) {
      const share = Number(now.runs) ? Math.min(100, (Number(now.used) / Number(now.runs)) * 100) : 0;
      const pro = now.tier === "pro";
      const renewBtn = o.renews && o.can_buy && canPay
        ? cta(`Gia hạn ${esc(now.name)} · ${vnd(o.plans.find((p) => p.tier === now.tier).price_vnd)}`, `data-plan="${esc(now.tier)}"`, true, `Gia hạn gói ${now.name}, 30 ngày`)
        : "";
      head = `<div class="cr-now${pro ? " pro" : ""}">
        <div><h3>${planLabel(now.name)}</h3>
          <div class="meta"><span>Còn <b>${num(now.left)}/${num(now.runs)} lượt</b></span><span>Đã dùng ${num(now.used)} lượt</span><span>Hết hạn: <b>${dayMonth(now.ends_at)}</b></span></div></div>
        ${renewBtn ? `<div class="cr-renew">${renewBtn.replace("cr-btn", "cr-btn compact")}</div>` : `<img class="art" src="assets/chest-${pro ? "pro" : "plus"}.png" alt="">`}
        <div class="cr-meter" role="meter" aria-label="Lượt đã dùng của gói" aria-valuemin="0" aria-valuemax="${Number(now.runs)}" aria-valuenow="${Number(now.used)}" aria-valuetext="Đã dùng ${num(now.used)} trên ${num(now.runs)} lượt"><span style="width:${share.toFixed(1)}%"></span></div>
        ${o.next ? `<p class="cr-next">${icon("info")}<span><b>Đã gia hạn</b> · ${planLabel(o.next.name)} bắt đầu từ ${dayMonth(o.next.starts_at)}</span></p>` : ""}
        ${o.upgrade && canPay ? `<div class="cr-upgrade"><span class="up" aria-hidden="true">${icon("arrow-up")}</span><div><b>Nâng lên ${esc(o.upgrade.name)}</b><span>+${num(o.upgrade.add_runs)} lượt, dùng tới ${dayMonth(now.ends_at)}</span></div>${cta(vnd(o.upgrade.price_vnd), 'data-upgrade="1"', true, `Nâng lên ${o.upgrade.name}, thêm ${o.upgrade.add_runs} lượt, ${vnd(o.upgrade.price_vnd)}`).replace("cr-btn", "cr-btn compact")}</div>` : ""}
      </div>`;
    }
    $("plan-now").innerHTML = head;
    const most = Math.max(...o.plans.map((p) => p.runs));
    const pending = !o.can_buy && !now && !o.next;
    $("plans").innerHTML = o.plans.map((p) => {
      const pro = p.tier === "pro";
      const mine = now && now.tier === p.tier;
      let button = "";
      if (canPay && o.can_buy && !(o.renews && mine)) {
        const label = o.renews ? `Gia hạn bằng ${esc(p.name)}` : `Chọn ${esc(p.name)}`;
        button = cta(label, `data-plan="${esc(p.tier)}"`, pro, `${o.renews ? "Gia hạn bằng" : "Chọn"} gói ${p.name}: ${p.runs} lượt, ${vnd(p.price_vnd)} cho ${p.days} ngày`);
      } else if (canPay && pending) {
        button = `<button type="button" class="cr-btn cta" disabled aria-describedby="plan-rule">Chọn ${esc(p.name)}</button>`;
      }
      return `<article class="cr-plan${pro ? " pro" : ""}${mine ? " mine" : ""}" aria-label="Gói ${esc(p.name)}">
        ${p.runs === most && o.plans.length > 1 ? '<span class="cr-flag">Nhiều lượt nhất</span>' : ""}
        <div>${mine ? '<span class="cr-mine">Đang dùng</span>' : ""}<h3 class="name">${esc(p.name)}</h3>
          <div class="quota">${num(p.runs)} lượt</div>
          <div class="price">${vnd(p.price_vnd)} <small>/ ${Number(p.days)} ngày</small></div>
          <span class="cr-per">${vnd(Math.round(p.price_vnd / p.runs))} / lượt</span></div>
        <img class="art" src="assets/chest-${pro ? "pro" : "plus"}.png" alt="">
        ${button}
      </article>`;
    }).join("");
    $("plan-rule").innerHTML = `${own("help")}<span>${esc(!canPay ? "Thanh toán hiện chưa khả dụng." : o.why_not || (o.renews ? "Gói mới chạy tiếp ngay khi gói này hết hạn." : "Mỗi chu kỳ một gói. Hết lượt thì mua thêm lượt lẻ."))}</span>`;
    $("plans-card").querySelectorAll("[data-plan],[data-upgrade]").forEach((b) => b.addEventListener("click", () => order("plans", b)));
  }

  function renderPacks(d) {
    $("packs-card").hidden = false;
    const test = d.gateways.length && d.gateways.every((g) => !g.live);
    const note = $("packs-note");
    note.textContent = test ? "Môi trường thử" : "Không hết hạn";
    note.className = `cr-pill${test ? " test" : ""}`;
    const select = $("gateway");
    select.innerHTML = d.gateways.map((g) => `<option value="${esc(g.name)}">${esc(g.title)}</option>`).join("");
    $("gateway-field").hidden = d.gateways.length < 2;
    const el = $("packs");
    if (!d.gateways.length) {
      el.style.setProperty("--cr-pack-cols", 1);
      el.innerHTML = `<div class="cr-empty">${own("ban")}<b>Thanh toán hiện chưa khả dụng</b><span>Hiện chưa có cổng thanh toán phù hợp. Vui lòng quay lại sau.</span></div>`;
      return;
    }
    el.style.setProperty("--cr-pack-cols", Math.min(4, d.packs.length));
    const cheapest = Math.min(...d.packs.map((p) => p.per_run_vnd));
    const best = (p) => d.packs.length > 1 && p.per_run_vnd === cheapest;
    el.innerHTML = d.packs.map((p, i) => {
      const coin = COINS[Math.min(3, Math.round((i / Math.max(1, d.packs.length - 1)) * 3))];
      return `<article class="cr-pack${best(p) ? " best" : ""}" aria-label="Gói ${num(p.runs)} lượt">
        ${best(p) ? '<span class="cr-flag">Lợi nhất</span>' : ""}
        <img class="coins" src="assets/${coin}.png" alt="">
        <div class="runs">${num(p.runs)} lượt</div>
        <div class="vnd">${vnd(p.price_vnd)}</div>
        <div class="unit">${vnd(p.per_run_vnd)} / lượt</div>
        ${cta("Chọn gói", `data-runs="${p.runs}"`, false, `Mua gói ${p.runs} lượt, ${vnd(p.price_vnd)}`)}
      </article>`;
    }).join("");
    el.querySelectorAll("[data-runs]").forEach((b) => b.addEventListener("click", () => order("packs", b)));
  }

  const ACTION = { assessment: "Bài đánh giá", practice: "Bài luyện tập", upgrade: "AI viết lại", lesson_draft: "Soạn bài bằng AI", drill_passage: "Đoạn đọc (AI)", lesson: "Luyện trong lộ trình" };
  const ACTION_ICON = { assessment: "mic", practice: "target", upgrade: "sparkle", lesson_draft: "pencil", drill_passage: "book-open", lesson: "path" };
  const STATE = { held: "Đang giữ", charged: "Đã trừ", released: "Đã trả lại" };

  function ledgerRow(e) {
    const free = e.state === "charged" && (e.included || e.free_slot || Number(e.charged_runs) === 0);
    const amount = free ? "0" : num(e.state === "charged" ? e.charged_runs : e.held_runs);
    const state = e.included && e.state !== "released" ? "Đã gồm trong lượt chấm" : free ? "Miễn phí" : STATE[e.state] || esc(e.state);
    const kind = e.state === "released" ? "back" : free ? "zero" : e.state === "held" ? "held" : "charged";
    const sign = e.state === "released" ? "+" : free ? "" : "−";
    return `<li class="cr-row"><span class="mark">${icon(ACTION_ICON[e.action] || "star")}</span><span class="when">${when(e.created_at)}</span>
      <span class="what"><b>${ACTION[e.action] || esc(e.action)}</b><small>${state}</small></span><span class="cr-amt ${kind}">${sign}${amount} lượt</span></li>`;
  }

  function orderRow(o) {
    const pill = { paid: "paid", pending: "pending", failed: "failed" }[o.status] || "off";
    const mark = { paid: "check-circle", pending: "clock" }[o.status] || "x";
    return `<li class="cr-order"><span class="mark">${icon(mark)}</span>
      <span class="what"><b>${esc(o.plan_name)} · ${vnd(o.amount_vnd)}</b>
        <small><span class="cr-badge ${pill}">${esc(o.status_name)}</span>${o.status === "paid" && !o.credited ? '<span class="cr-badge pending">Đang cộng lượt</span>' : ""}<span>${when(o.created_at)}</span></small></span>
      <span class="side">${o.status === "paid" ? `<a class="cr-btn compact" href="http://localhost:8000/billing/orders/${encodeURIComponent(o.order_id)}/receipt">${icon("file-check")} Biên nhận</a>` : ""}</span></li>`;
  }

  function renderHistory(c, packs) {
    const ledger = $("panel-ledger");
    ledger.innerHTML = c.history.length
      ? `<div class="cr-list-head" aria-hidden="true"><span>Thời gian</span><span>Nội dung</span><span>Số lượt</span></div><ul class="cr-list">${c.history.map(ledgerRow).join("")}</ul>`
      : `<div class="cr-empty">${icon("inbox")}<span>Chưa có bài nào được tính lượt.</span></div>`;
    const showOrders = packs.on_sale || !!packs.plan_offer;
    $("tab-orders").hidden = !showOrders;
    if (!showOrders && activeTab === "orders") activeTab = "ledger";
    const orders = packs.orders.filter((o) => o.status !== "expired" || o.credited);
    $("panel-orders").innerHTML = orders.length
      ? `<ul class="cr-list">${orders.map(orderRow).join("")}</ul>`
      : `<div class="cr-empty">${icon("file-check")}<span>Chưa có đơn mua lượt.</span></div>`;
    selectTab(activeTab, false);
  }

  function selectTab(name, focus) {
    activeTab = name;
    [["ledger", "tab-ledger", "panel-ledger"], ["orders", "tab-orders", "panel-orders"]].forEach(([key, tab, panel]) => {
      const on = key === name;
      $(tab).setAttribute("aria-selected", String(on));
      $(tab).tabIndex = on ? 0 : -1;
      $(panel).hidden = !on;
    });
    if (focus) $(name === "orders" ? "tab-orders" : "tab-ledger").focus();
    syncUrl();
  }

  // ------------------------------------------------------------------ ordering (C14): simulated, never calls the API
  const ERRORS = {
    conflict: "Mỗi chu kỳ một gói: gói hiện tại vẫn đang chạy.",
    busy: "Bạn vừa tạo nhiều đơn. Thử lại sau ít phút.",
    gateway: "Cổng thanh toán chưa phản hồi. Thử lại sau.",
    network: "Không kết nối được. Kiểm tra mạng rồi thử lại.",
  };
  function order(area, button) {
    if (busy) return;
    const label = button.innerHTML;
    busy = button;
    document.querySelectorAll("#plans-card .cta, #plans-card [data-upgrade], #packs-card .cta").forEach((b) => { b.disabled = true; });
    button.classList.add("is-busy");
    button.setAttribute("aria-busy", "true");
    button.innerHTML = `<span class="cr-spin" aria-hidden="true"></span> Đang tạo đơn…`;
    $(`${area}-feedback`).hidden = true;
    setTimeout(() => {
      busy = null;
      document.querySelectorAll("#plans-card .cta, #plans-card [data-upgrade], #packs-card .cta").forEach((b) => { if (!b.hasAttribute("aria-describedby")) b.disabled = false; });
      button.classList.remove("is-busy");
      button.removeAttribute("aria-busy");
      button.innerHTML = label;
      const result = $("order-result").value;
      if (result === "ok") {
        const gw = $("gateway").selectedOptions[0]?.textContent || "cổng";
        toast(`Đã tạo đơn. Bản thật chuyển tới trang thanh toán của ${gw}.`);
        return;
      }
      const box = $(`${area}-feedback`);
      box.hidden = false;
      box.innerHTML = `${icon("alert")}<span>${ERRORS[result]}</span><button type="button" class="cr-btn">${icon("refresh")} Thử lại</button>`;
      box.querySelector("button").addEventListener("click", () => order(area, button));
      button.focus();
    }, 1100);
  }

  let toastTimer;
  function toast(text) {
    const t = $("toast");
    t.textContent = text; t.hidden = false;
    clearTimeout(toastTimer); toastTimer = setTimeout(() => { t.hidden = true; }, 3200);
  }

  // ------------------------------------------------------------------ wiring
  installChrome();
  restoreUrl();
  controls.forEach((id) => $(id).addEventListener("change", () => { if (id !== "order-result") render(); syncUrl(); }));
  $("reset").addEventListener("click", () => { controls.forEach((id) => { $(id).value = DEFAULTS[id]; }); activeTab = "ledger"; render(); syncUrl(); });
  $("tab-ledger").addEventListener("click", () => selectTab("ledger", false));
  $("tab-orders").addEventListener("click", () => selectTab("orders", false));
  document.querySelector(".cr-tabs").addEventListener("keydown", (e) => {
    if (e.key !== "ArrowRight" && e.key !== "ArrowLeft") return;
    if ($("tab-orders").hidden) return;
    selectTab(activeTab === "ledger" ? "orders" : "ledger", true);
  });
  render();
})();
