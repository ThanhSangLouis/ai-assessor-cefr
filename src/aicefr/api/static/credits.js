// "Lượt của tôi" (D049, D053, D114): the balance and where each run comes from,
// the monthly plans, the run packs, the ledger of runs spent, and the orders.
//
// Two services answer: metering for the balance and the ledger, billing for the
// plans, packs and orders. A purchase is paid on the gateway's own page; runs reach
// the wallet when the payment is settled, not when this page says so.
(() => {
  const $ = (id) => document.getElementById(id);
  const escapeHtml = window.escapeHtml;
  const icon = (name, cls) => window.ui.icon(name, cls);
  const own = (name) => icon(name);
  const num = (n) => Number(n).toLocaleString("vi-VN", { maximumFractionDigits: 3 });
  const vnd = (n) => `${Number(n).toLocaleString("vi-VN")} đ`;
  // A plan named "Gói …" by the administrator must not read "Gói Gói …".
  const planLabel = (name) => (/^gói\s/i.test(name) ? escapeHtml(name) : `Gói ${escapeHtml(name)}`);
  const VN = { timeZone: "Asia/Ho_Chi_Minh" };
  const dayKey = (iso) => new Date(iso).toLocaleDateString("en-CA", VN);
  const dayMonth = (iso) => {
    const parts = new Intl.DateTimeFormat("en-GB", { ...VN, day: "2-digit", month: "2-digit" }).formatToParts(new Date(iso));
    const get = (t) => (parts.find((p) => p.type === t) || {}).value;
    return `${get("day")}/${get("month")}`;
  };
  const clock = (iso) => new Date(iso).toLocaleTimeString("vi-VN", { ...VN, hour: "2-digit", minute: "2-digit", hourCycle: "h23" });
  // "Hôm nay, 09:57", "Hôm qua, 21:16", otherwise "02/12, 09:57".
  const when = (iso) => {
    if (!iso) return "—";
    const today = new Date().toLocaleDateString("en-CA", VN);
    const yesterday = new Date(Date.now() - 86400000).toLocaleDateString("en-CA", VN);
    const day = dayKey(iso);
    if (day === today) return `Hôm nay, ${clock(iso)}`;
    if (day === yesterday) return `Hôm qua, ${clock(iso)}`;
    return `${dayMonth(iso)}, ${clock(iso)}`;
  };
  const totalOf = (c) => c.free_runs_left + c.wallet_runs + (c.plan && c.plan.current ? Number(c.plan.current.left) : 0);

  const ACTION = { assessment: "Bài đánh giá", practice: "Bài luyện tập", upgrade: "AI viết lại", lesson_draft: "Soạn bài bằng AI", drill_passage: "Đoạn đọc (AI)", lesson: "Luyện trong lộ trình" };
  const ACTION_ICON = { assessment: "mic", practice: "target", upgrade: "sparkle", lesson_draft: "pencil", drill_passage: "book-open", lesson: "path" };
  const STATE = { held: "Đang giữ", charged: "Đã trừ", released: "Đã trả lại" };
  const ERRORS = {
    conflict: "Mỗi chu kỳ một gói: gói hiện tại vẫn đang chạy.",
    busy: "Bạn vừa tạo nhiều đơn. Thử lại sau ít phút.",
    gateway: "Cổng thanh toán chưa phản hồi. Thử lại sau.",
    network: "Không kết nối được. Kiểm tra mạng rồi thử lại.",
  };
  const PILL = { paid: "paid", pending: "pending", failed: "failed" };

  let data = null;
  let activeTab = "ledger";
  let busy = null;

  // ----------------------------------------------------------------- loading
  // Both reads are quiet on failure: the page says so itself, with a retry.
  async function getJson(url) {
    try {
      const r = await fetch(url, { credentials: "same-origin" });
      if (window.redirectToLoginIfExpired(r)) return null;
      return r.ok ? await r.json() : null;
    } catch (err) {
      return null;
    }
  }

  async function load() {
    const wallet = $("wallet");
    wallet.setAttribute("aria-busy", "true");
    const [credits, packs] = await Promise.all([getJson("/api/v1/me/credits"), getJson("/api/v1/me/credit-packs")]);
    wallet.removeAttribute("aria-busy");
    if (!credits) return renderError();
    data = { credits, packs };
    render();
  }

  function render() {
    const { credits, packs } = data;
    ["plans-card", "packs-card"].forEach((id) => { $(id).hidden = true; });
    $("notices").innerHTML = "";
    $("cost-rule").hidden = true;
    $("history-card").hidden = false;
    $("plans-feedback").hidden = true;
    $("packs-feedback").hidden = true;
    const wallet = $("wallet");
    if (!credits.metering) {
      wallet.className = "cr-wallet is-state";
      wallet.innerHTML = `<span class="cr-state-icon" aria-hidden="true">${own("info")}</span><h2>Bản triển khai này không tính lượt</h2><p>Mọi bài nói đều được chấm, không cần mua lượt.</p>`;
      $("history-card").hidden = true;
      return;
    }
    renderWallet(wallet, credits);
    renderCostRule(credits);
    const notes = [];
    if (credits.free_locked) {
      notes.push(`<a class="cr-notice info" href="/account#email-card">${icon("message")}<div><b>Xác minh email để nhận ${num(credits.free_runs_per_cycle)} lượt miễn phí mỗi tháng</b><span>Lượt miễn phí đang bị khóa tới khi email được xác minh.</span></div>${icon("chevron-right")}</a>`);
    }
    const onSale = packs ? packs.on_sale : false;
    const offer = packs ? packs.plan_offer : null;
    if (totalOf(credits) === 0 && !credits.free_locked) {
      notes.push(`<div class="cr-notice warn">${icon("alert")}<div><b>Bạn đã dùng hết lượt</b><span>${onSale ? "Chọn một gói bên dưới để luyện tiếp." : `Lượt miễn phí làm mới vào ${dayMonth(credits.free_runs_renew_on)}.`}</span></div></div>`);
    }
    if (packs && offer && packs.orders.some((o) => o.order_type === "plan" && o.status === "pending")) {
      notes.push(`<div class="cr-notice warn">${icon("clock")}<div><b>Đang chờ thanh toán gói tháng</b><span>Bạn có một đơn gói tháng chưa thanh toán. <a href="#panel-orders" data-open-orders>Xem đơn mua lượt</a></span></div></div>`);
    }
    if (packs && !onSale && !offer) {
      notes.push(`<div class="cr-notice off">${own("ban")}<div><b>Tạm ngừng bán gói</b><span>Hiện chưa thể mua hoặc gia hạn gói. Lượt đang có vẫn dùng bình thường.</span></div></div>`);
    }
    if (!packs) {
      notes.push(`<div class="cr-notice off">${own("alert")}<div><b>Chưa tải được gói mua lượt</b><span>Tải lại trang để xem gói và đơn mua.</span></div></div>`);
    }
    $("notices").innerHTML = notes.join("");
    const open = $("notices").querySelector("[data-open-orders]");
    if (open) open.addEventListener("click", (e) => { e.preventDefault(); selectTab("orders", true); $("history-card").scrollIntoView({ behavior: "smooth" }); });
    if (packs && offer) renderPlans(offer, packs.gateways);
    if (packs && onSale) renderPacks(packs);
    renderHistory(packs);
  }

  function renderError() {
    const wallet = $("wallet");
    wallet.className = "cr-wallet is-state";
    wallet.innerHTML = `<span class="cr-state-icon" aria-hidden="true">${own("alert")}</span><h2>Không tải được số lượt</h2><p>Kiểm tra kết nối mạng rồi thử lại.</p><button type="button" class="cr-btn primary compact" id="retry-load">${own("refresh")} Thử lại</button>`;
    $("history-card").hidden = true;
    $("retry-load").addEventListener("click", () => {
      wallet.className = "cr-wallet";
      wallet.setAttribute("aria-busy", "true");
      load();
    });
  }

  // ----------------------------------------------------------------- wallet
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

  // D107: one line of what a run covers; D094 the lesson path's free recordings;
  // D106 what costs extra. Only the parts the server sent are shown.
  function renderCostRule(c) {
    const p = c.prices || {};
    const one = c.one_minute ? num(c.one_minute.assessment) : "1";
    const parts = [`${one} lượt / bài nói`, "Đã gồm AI viết lại", "Bài lỗi được trả lượt"];
    if (Number(p.extra_minute_runs) > 0) parts.push(`bài dài hơn 1 phút: +${num(p.extra_minute_runs)} lượt mỗi phút thêm`);
    if (Number(p.passage_runs) > 0) parts.push(`đoạn đọc AI thêm: ${num(p.passage_runs)} lượt mỗi lần`);
    if (c.lesson) {
      parts.push(Number(c.lesson.minute_runs) > 0
        ? `lộ trình: còn ${num(c.lesson.free_left_today)}/${num(c.lesson.free_per_day)} lần ghi âm miễn phí hôm nay`
        : "luyện trong lộ trình miễn phí");
    }
    $("cost-rule").innerHTML = `${icon("info")}<span>${parts.map(escapeHtml).join(" · ")}</span>`;
    $("cost-rule").hidden = false;
  }

  // ----------------------------------------------------------------- plans (D114)
  function cta(label, attrs, primary, ariaLabel) {
    return `<button type="button" class="cr-btn${primary ? " primary" : ""} cta" ${attrs} aria-label="${escapeHtml(ariaLabel || label)}">${label}</button>`;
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
      const plan = o.plans.find((p) => p.tier === now.tier);
      const renewBtn = o.renews && o.can_buy && canPay && plan
        ? cta(`Gia hạn ${escapeHtml(now.name)} · ${vnd(plan.price_vnd)}`, `data-plan="${escapeHtml(now.tier)}"`, true, `Gia hạn gói ${now.name}, 30 ngày`).replace("cr-btn", "cr-btn compact")
        : "";
      const upgrade = o.upgrade && canPay && o.can_buy
        ? `<div class="cr-upgrade"><span class="up" aria-hidden="true">${icon("arrow-up")}</span><div><b>Nâng lên ${escapeHtml(o.upgrade.name)}</b><span>+${num(o.upgrade.add_runs)} lượt, dùng tới ${dayMonth(now.ends_at)}</span></div>${cta(vnd(o.upgrade.price_vnd), 'data-upgrade="1"', true, `Nâng lên ${o.upgrade.name}, thêm ${o.upgrade.add_runs} lượt, ${vnd(o.upgrade.price_vnd)}`).replace("cr-btn", "cr-btn compact")}</div>`
        : "";
      head = `<div class="cr-now${pro ? " pro" : ""}">
        <div><h3>${planLabel(now.name)}</h3>
          <div class="meta"><span>Còn <b>${num(now.left)}/${num(now.runs)} lượt</b></span><span>Đã dùng ${num(now.used)} lượt</span><span>Hết hạn: <b>${dayMonth(now.ends_at)}</b></span></div></div>
        ${renewBtn ? `<div class="cr-renew">${renewBtn}</div>` : `<img class="art" src="/static/billing/credits/chest-${pro ? "pro" : "plus"}.webp" alt="">`}
        <div class="cr-meter" role="meter" aria-label="Lượt đã dùng của gói" aria-valuemin="0" aria-valuemax="${Number(now.runs)}" aria-valuenow="${Number(now.used)}" aria-valuetext="Đã dùng ${num(now.used)} trên ${num(now.runs)} lượt"><span style="width:${share.toFixed(1)}%"></span></div>
        ${o.next ? `<p class="cr-next">${icon("info")}<span><b>Đã gia hạn</b> · ${planLabel(o.next.name)} bắt đầu từ ${dayMonth(o.next.starts_at)}</span></p>` : ""}
        ${upgrade}
      </div>`;
    }
    $("plan-now").innerHTML = head;
    const most = Math.max(...o.plans.map((p) => p.runs));
    $("plans").innerHTML = o.plans.map((p) => {
      const pro = p.tier === "pro";
      const mine = now && now.tier === p.tier;
      let button = "";
      if (canPay && o.can_buy && !(o.renews && mine)) {
        const label = o.renews ? `Gia hạn bằng ${escapeHtml(p.name)}` : `Chọn ${escapeHtml(p.name)}`;
        button = cta(label, `data-plan="${escapeHtml(p.tier)}"`, pro, `${o.renews ? "Gia hạn bằng" : "Chọn"} gói ${p.name}: ${p.runs} lượt, ${vnd(p.price_vnd)} cho ${p.days} ngày`);
      }
      return `<article class="cr-plan${pro ? " pro" : ""}${mine ? " mine" : ""}" aria-label="Gói ${escapeHtml(p.name)}">
        ${p.runs === most && o.plans.length > 1 ? '<span class="cr-flag">Nhiều lượt nhất</span>' : ""}
        <div>${mine ? '<span class="cr-mine">Đang dùng</span>' : ""}<h3 class="name">${escapeHtml(p.name)}</h3>
          <div class="quota">${num(p.runs)} lượt</div>
          <div class="price">${vnd(p.price_vnd)} <small>/ ${Number(p.days)} ngày</small></div>
          <span class="cr-per">${vnd(Math.round(p.price_vnd / p.runs))} / lượt</span></div>
        <img class="art" src="/static/billing/credits/chest-${pro ? "pro" : "plus"}.webp" alt="">
        ${button}
      </article>`;
    }).join("");
    $("plan-rule").innerHTML = `${own("help")}<span>${escapeHtml(!canPay ? "Thanh toán hiện chưa khả dụng." : o.why_not || (o.renews ? "Gói mới chạy tiếp ngay khi gói này hết hạn." : "Mỗi chu kỳ một gói. Hết lượt thì mua thêm lượt lẻ."))}</span>`;
    $("plans-card").querySelectorAll("[data-plan],[data-upgrade]").forEach((b) => b.addEventListener("click", () => {
      if (b.hasAttribute("data-upgrade")) order("plans", "/api/v1/me/plan-upgrades", {}, b);
      else order("plans", "/api/v1/me/plan-orders", { tier: b.dataset.plan }, b);
    }));
  }

  // ----------------------------------------------------------------- packs
  function renderPacks(d) {
    $("packs-card").hidden = false;
    const test = d.gateways.length && d.gateways.every((g) => !g.live);
    const note = $("packs-note");
    note.textContent = test ? "Môi trường thử" : "Không hết hạn";
    note.className = `cr-pill${test ? " test" : ""}`;
    const select = $("gateway");
    select.innerHTML = d.gateways.map((g) => `<option value="${escapeHtml(g.name)}">${escapeHtml(g.title)}</option>`).join("");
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
      const coin = Math.min(3, Math.round((i / Math.max(1, d.packs.length - 1)) * 3)) + 1;
      return `<article class="cr-pack${best(p) ? " best" : ""}" aria-label="Gói ${num(p.runs)} lượt">
        ${best(p) ? '<span class="cr-flag">Lợi nhất</span>' : ""}
        <img class="coins" src="/static/billing/credits/coins-${coin}.webp" alt="">
        <div class="runs">${num(p.runs)} lượt</div>
        <div class="vnd">${vnd(p.price_vnd)}</div>
        <div class="unit">${vnd(p.per_run_vnd)} / lượt</div>
        ${cta("Chọn gói", `data-runs="${p.runs}"`, false, `Mua gói ${p.runs} lượt, ${vnd(p.price_vnd)}`)}
      </article>`;
    }).join("");
    el.querySelectorAll("[data-runs]").forEach((b) => b.addEventListener("click", () => order("packs", "/api/v1/me/credit-orders", { runs: Number(b.dataset.runs) }, b)));
  }

  // ----------------------------------------------------------------- history
  function ledgerRow(e) {
    const free = e.state === "charged" && (e.covered_by_run || e.used_free_lesson || Number(e.charged_runs) === 0);
    const amount = free ? "0" : num(e.state === "charged" ? e.charged_runs : e.held_runs);
    const state = e.covered_by_run && e.state !== "released" ? "Đã gồm trong lượt chấm" : free ? "Miễn phí" : STATE[e.state] || escapeHtml(e.state);
    const kind = e.state === "released" ? "back" : free ? "zero" : e.state === "held" ? "held" : "charged";
    const sign = e.state === "released" ? "+" : free ? "" : "−";
    return `<li class="cr-row"><span class="mark">${icon(ACTION_ICON[e.action] || "star")}</span><span class="when">${when(e.created_at)}</span>
      <span class="what"><b>${ACTION[e.action] || escapeHtml(e.action)}</b><small>${state}</small></span><span class="cr-amt ${kind}">${sign}${amount} lượt</span></li>`;
  }

  function orderRow(o) {
    const pill = PILL[o.status] || "off";
    const mark = { paid: "check-circle", pending: "clock" }[o.status] || "x";
    const credited = o.status === "paid" && !o.credited ? '<span class="cr-badge pending">Đang cộng lượt</span>' : "";
    const receipt = o.status === "paid"
      ? `<a class="cr-btn compact" href="/billing/orders/${encodeURIComponent(o.order_id)}/receipt">${icon("file-check")} Biên nhận</a>`
      : "";
    return `<li class="cr-order"><span class="mark">${icon(mark)}</span>
      <span class="what"><b>${escapeHtml(o.plan_name)} · ${vnd(o.amount_vnd)}</b>
        <small><span class="cr-badge ${pill}">${escapeHtml(o.status_name)}</span>${credited}<span>${when(o.created_at)}</span></small></span>
      <span class="side">${receipt}</span></li>`;
  }

  // SCRUM-212: both lists come a page at a time from the server, over the days the
  // filter above the tabs picks (Tất cả, Hôm nay, Tuần này, Tháng này, Tuỳ chọn).
  const PAGE = 10;
  const LISTS = {
    ledger: {
      url: "/api/v1/me/credits/history",
      pager: "Trang lượt đã dùng",
      head: '<div class="cr-list-head" aria-hidden="true"><span>Thời gian</span><span>Nội dung</span><span>Số lượt</span></div>',
      row: ledgerRow,
      none: [icon("inbox"), "Chưa có bài nào được tính lượt."],
    },
    orders: {
      url: "/api/v1/me/credit-orders",
      pager: "Trang đơn mua lượt",
      head: "",
      row: orderRow,
      none: [icon("file-check"), "Chưa có đơn mua lượt."],
    },
  };
  const shown = { range: {}, kind: "all", page: { ledger: 0, orders: 0 }, asked: { ledger: 0, orders: 0 } };

  async function loadList(name) {
    const list = LISTS[name];
    const panel = $(`panel-${name}`);
    const asked = ++shown.asked[name];
    const page = shown.page[name];
    panel.setAttribute("aria-busy", "true");
    const d = await getJson(`${list.url}?${window.suList.query(shown.range, page, PAGE)}`);
    if (asked !== shown.asked[name]) return; // a newer filter or page answered first
    panel.removeAttribute("aria-busy");
    if (!d) {
      panel.innerHTML = `<div class="cr-empty">${icon("alert")}<span>Chưa tải được danh sách.</span><button type="button" class="cr-btn compact" data-retry>${own("refresh")} Thử lại</button></div>`;
      panel.querySelector("[data-retry]").addEventListener("click", () => loadList(name));
      return;
    }
    if (!d.items.length && page > 0) {
      shown.page[name] = 0; // the rows moved away under this page: go back to the first
      loadList(name);
      return;
    }
    const [mark, nothing] = list.none;
    const empty = shown.kind === "all" ? nothing : "Không có mục nào trong khoảng này.";
    panel.innerHTML = d.items.length
      ? `${list.head}<ul class="cr-list">${d.items.map(list.row).join("")}</ul>${window.suList.pager(list.pager, page, PAGE, d.items.length, d.total)}`
      : `<div class="cr-empty">${mark}<span>${empty}</span></div>`;
    window.suList.onPage(panel, (to) => {
      shown.page[name] = to;
      loadList(name);
      $("history-card").scrollIntoView({ block: "start", behavior: "smooth" });
    });
  }

  function renderHistory(packs) {
    const showOrders = !!packs && (packs.on_sale || !!packs.plan_offer);
    $("tab-orders").hidden = !showOrders;
    if (!showOrders && activeTab === "orders") activeTab = "ledger";
    if (!$("history-filter").firstChild) {
      window.suList.mount($("history-filter"), "Lọc theo thời gian", (range, kind) => {
        Object.assign(shown, { range, kind, page: { ledger: 0, orders: 0 } });
        loadList("ledger");
        if (!$("tab-orders").hidden) loadList("orders");
      });
    }
    loadList("ledger");
    // D131: the server lists what was bought; an order nobody paid is not kept.
    if (showOrders) loadList("orders");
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
    const q = new URLSearchParams(location.search);
    if (name === "orders") q.set("tab", "orders"); else q.delete("tab");
    history.replaceState(null, "", q.toString() ? `?${q}` : location.pathname);
  }

  // ----------------------------------------------------------------- ordering
  // Creating an order: the button says so and is locked; a refusal stays next to
  // the offer with a retry. A successful order goes to the gateway's own page.
  function setLocked(locked) {
    document.querySelectorAll("#plans-card .cta, #plans-card [data-upgrade], #packs-card .cta").forEach((b) => {
      if (!b.hasAttribute("aria-describedby")) b.disabled = locked;
    });
  }

  async function order(area, url, body, button) {
    if (busy) return;
    busy = button;
    const label = button.innerHTML;
    const box = $(`${area}-feedback`);
    box.hidden = true;
    setLocked(true);
    button.classList.add("is-busy");
    button.setAttribute("aria-busy", "true");
    button.innerHTML = `<span class="cr-spin" aria-hidden="true"></span> Đang tạo đơn…`;
    let failure = "";
    let redirected = false;
    try {
      const r = await fetch(url, {
        method: "POST",
        credentials: "same-origin",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...body, gateway: $("gateway").value || null }),
      });
      if (window.redirectToLoginIfExpired(r)) return;
      const d = await r.json().catch(() => ({}));
      if (r.ok && d.checkout_url) {
        redirected = true;
        window.location.assign(d.checkout_url);
        return;
      }
      failure = r.ok ? "Đơn chưa có liên kết thanh toán. Thử lại sau." : refusal(r.status, d);
    } catch (err) {
      failure = ERRORS.network;
    } finally {
      if (!redirected) {
        busy = null;
        setLocked(false);
        button.classList.remove("is-busy");
        button.removeAttribute("aria-busy");
        button.innerHTML = label;
      }
    }
    if (failure) {
      box.hidden = false;
      box.innerHTML = `${own("alert")}<span></span><button type="button" class="cr-btn">${own("refresh")} Thử lại</button>`;
      box.querySelector("span").textContent = failure;
      box.querySelector("button").addEventListener("click", () => order(area, url, body, button));
      button.focus();
    }
  }

  function refusal(status, d) {
    if (status === 409) return ERRORS.conflict;
    if (status === 429) return ERRORS.busy;
    if (status === 502 || status === 503) return ERRORS.gateway;
    return typeof d.detail === "string" ? d.detail : "Thao tác không thành công. Thử lại sau.";
  }

  // ----------------------------------------------------------------- wiring
  $("tab-ledger").addEventListener("click", () => selectTab("ledger", false));
  $("tab-orders").addEventListener("click", () => selectTab("orders", false));
  $("history-card").querySelector(".cr-tabs").addEventListener("keydown", (e) => {
    if (e.key !== "ArrowRight" && e.key !== "ArrowLeft") return;
    if ($("tab-orders").hidden) return;
    selectTab(activeTab === "ledger" ? "orders" : "ledger", true);
  });
  if (new URLSearchParams(location.search).get("tab") === "orders") activeTab = "orders";
  load();
})();
