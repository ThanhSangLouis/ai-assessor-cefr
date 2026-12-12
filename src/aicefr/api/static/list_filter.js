// SCRUM-212: the time filter and the pager of a student's list, for the pages that
// React does not draw (credits.js). The React screens have the same rules in
// frontend/src/ui/period.ts; the markup and the classes (list_filter.css) are shared.
//
// Days are Vietnamese calendar days, as the server counts them (api/period.py):
// "Tuần này" starts on Monday, "Tháng này" on the 1st, both end today.
(() => {
  const ZONE = "Asia/Ho_Chi_Minh";
  const DAY_MS = 86400000;
  const MAX_DAYS = 366;
  const PERIODS = [
    ["all", "Tất cả"],
    ["day", "Hôm nay"],
    ["week", "Tuần này"],
    ["month", "Tháng này"],
    ["custom", "Tuỳ chọn"],
  ];
  const ISO_DAY = /^\d{4}-\d{2}-\d{2}$/;

  const today = (now = new Date()) => now.toLocaleDateString("sv-SE", { timeZone: ZONE });
  const asUtc = (day) => Date.parse(`${day}T00:00:00Z`);
  const shift = (day, by) => new Date(asUtc(day) + by * DAY_MS).toISOString().slice(0, 10);

  /** The days a period covers: {} for every day, else {from, to}, both counted. */
  function range(kind, custom) {
    const to = today();
    if (kind === "day") return { from: to, to };
    if (kind === "week") return { from: shift(to, -((new Date(asUtc(to)).getUTCDay() + 6) % 7)), to };
    if (kind === "month") return { from: `${to.slice(0, 8)}01`, to };
    if (kind === "custom") return { from: custom.from, to: custom.to };
    return {};
  }

  /** Why a hand-picked range cannot be asked for, in the learner's words; "" when it can. */
  function problem(r) {
    if (!ISO_DAY.test(r.from || "") || !ISO_DAY.test(r.to || "")) return "Hãy chọn đủ ngày bắt đầu và ngày kết thúc.";
    if (r.from > r.to) return "Ngày bắt đầu phải trước hoặc bằng ngày kết thúc.";
    if ((asUtc(r.to) - asUtc(r.from)) / DAY_MS + 1 > MAX_DAYS) return `Chọn tối đa ${MAX_DAYS} ngày một lần.`;
    return "";
  }

  /** The query string of one page of a list over `r`. */
  function query(r, page, size) {
    const q = new URLSearchParams({ offset: String(page * size), limit: String(size) });
    if (r.from) q.set("from", r.from);
    if (r.to) q.set("to", r.to);
    return q.toString();
  }

  /**
   * Draw the filter into `host`; `onChange(range, kind)` runs when a usable range
   * is chosen. A custom range that cannot be asked for is said under the fields,
   * and the list keeps the last good range.
   */
  function mount(host, label, onChange) {
    const end = today();
    host.innerHTML = `<div class="lf-bar">
      <div class="lf-seg" role="group" aria-label="${label}">${PERIODS.map(([kind, name]) =>
        `<button type="button" data-kind="${kind}" aria-pressed="${kind === "all"}">${name}</button>`).join("")}</div>
      <div class="lf-dates" hidden>
        <label>Từ ngày<input type="date" data-end="from" max="${end}" value="${end.slice(0, 8)}01"></label>
        <label>Đến ngày<input type="date" data-end="to" max="${end}" value="${end}"></label>
      </div>
      <p class="lf-error" role="alert" hidden></p>
    </div>`;
    const dates = host.querySelector(".lf-dates");
    const error = host.querySelector(".lf-error");
    const field = (end_) => host.querySelector(`[data-end="${end_}"]`);
    let kind = "all";
    const apply = () => {
      const r = range(kind, { from: field("from").value, to: field("to").value });
      const bad = kind === "custom" ? problem(r) : "";
      error.hidden = !bad;
      error.textContent = bad;
      if (!bad) onChange(r, kind);
    };
    host.querySelectorAll("[data-kind]").forEach((b) => b.addEventListener("click", () => {
      kind = b.dataset.kind;
      host.querySelectorAll("[data-kind]").forEach((o) => o.setAttribute("aria-pressed", String(o === b)));
      dates.hidden = kind !== "custom";
      apply();
    }));
    dates.querySelectorAll("input").forEach((i) => i.addEventListener("change", apply));
  }

  /** "1–10 trong 37  ‹ ›", as a mail inbox pages; nothing when everything fits one page. */
  function pager(label, page, size, shown, total) {
    const pages = Math.max(1, Math.ceil(total / size));
    if (pages <= 1) return "";
    const arrow = (to, name, glyph, off) =>
      `<button type="button" class="lf-arrow" data-page="${to}" aria-label="${name}" title="${name}"${off ? " disabled" : ""}>${window.ui.icon(glyph)}</button>`;
    return `<nav class="lf-pager" aria-label="${label}">
      <span class="lf-pager-count">${page * size + 1}–${page * size + shown} trong ${total}</span>
      ${arrow(page - 1, "Trang trước", "chevron-left", page === 0)}${arrow(page + 1, "Trang sau", "chevron-right", page >= pages - 1)}
    </nav>`;
  }

  /** Wire the arrows `pager` drew inside `root`: `go(page)` with the page they point at. */
  function onPage(root, go) {
    root.querySelectorAll(".lf-pager [data-page]").forEach((b) => b.addEventListener("click", () => go(Number(b.dataset.page))));
  }

  window.suList = { PERIODS, range, problem, query, mount, pager, onPage };
})();
