// What every page shares, whatever draws it (D136, from the old static/common.js): the
// theme, the toasts, the names of statuses and reasons, the confirm sheet, the live
// stream, notifications, the sidebar badges and the app's own dropdown. The classic
// scripts a screen still shares (recorder.js, shadow.js) and the React screens reach
// them on `window` (see student/legacy.ts and lib/shell.ts), so this module runs first:
// the shell's entry is the first module of every page.

type Tone = "ok" | "error" | "info" | "warn";
type PushState = "on" | "off" | "denied" | "unsupported" | "unavailable";

declare global {
  interface Window {
    escapeHtml?: (t: unknown) => string;
  }
}

// ---------------------------------------------------------------- escaping

/** Text made safe for HTML, quotes too: the result also goes inside attributes. */
export function escapeHtml(t: unknown): string {
  const d = document.createElement("div");
  d.textContent = t == null ? "" : String(t);
  return d.innerHTML.replace(/"/g, "&quot;").replace(/'/g, "&#39;");
}

/**
 * The page on this site that `p` names, as a path, or null. Used for `?next=` and the
 * start page after signing in. Resolving against this origin rejects "/\evil.example",
 * "//host" and "javascript:"; the path is rebuilt with one leading slash, because
 * "/.//evil.example" resolves here to the path "//evil.example".
 */
export function sitePath(p: unknown): string | null {
  if (typeof p !== "string" || !p.startsWith("/")) return null;
  let url: URL;
  try {
    url = new URL(p, location.origin);
  } catch {
    return null;
  }
  if (url.origin !== location.origin) return null;
  return "/" + url.pathname.replace(/^\/+/, "") + url.search + url.hash;
}

// ---------------------------------------------------------------- theme
// An explicit "light", an explicit "dark", or no choice, in which case the stylesheet
// follows prefers-color-scheme. Only an explicit choice is stored.
const THEME_KEY = "aicefr-theme";
export type Theme = "light" | "dark";

function storedTheme(): Theme | null {
  try {
    const v = localStorage.getItem(THEME_KEY);
    return v === "dark" || v === "light" ? v : null;
  } catch {
    return null; // private windows throw on access
  }
}

const systemDark = (): boolean => window.matchMedia?.("(prefers-color-scheme: dark)").matches ?? false;
export const currentTheme = (): Theme => storedTheme() ?? (systemDark() ? "dark" : "light");

const themeListeners = new Set<(t: Theme) => void>();
function applyTheme(theme: Theme): void {
  document.documentElement.setAttribute("data-theme", theme);
  themeListeners.forEach((f) => f(theme));
}

/** Calls `f` with the theme whenever it changes; returns the unsubscribe. */
export function onTheme(f: (t: Theme) => void): () => void {
  themeListeners.add(f);
  return () => themeListeners.delete(f);
}

export function toggleTheme(): void {
  const next: Theme = currentTheme() === "dark" ? "light" : "dark";
  try {
    localStorage.setItem(THEME_KEY, next);
  } catch {
    /* the choice does not survive a reload; the page still switches */
  }
  applyTheme(next);
}

// ---------------------------------------------------------------- toasts
const TOAST_MS: Record<Tone, number> = { ok: 4000, info: 5000, warn: 8000, error: 9000 };

/** A toast in the page's region; returns the function that dismisses it. */
export function toast(
  message: string,
  kind: Tone = "info",
  options: { sticky?: boolean; link?: { href: string; label: string } } = {},
): () => void {
  let region = document.getElementById("toast-region");
  if (!region) {
    // The shell draws the region; a toast raised before it is drawn makes it.
    region = Object.assign(document.createElement("div"), { className: "toast-region", id: "toast-region" });
    region.setAttribute("role", "status");
    region.setAttribute("aria-live", "polite");
    document.body.appendChild(region);
  }
  const el = Object.assign(document.createElement("div"), { className: `toast toast-${kind}` });
  const body = Object.assign(document.createElement("div"), { className: "toast-body", textContent: message });
  if (options.link) {
    const a = Object.assign(document.createElement("a"), {
      className: "toast-link",
      href: options.link.href,
      textContent: options.link.label,
    });
    body.append(" ", a);
  }
  const close = Object.assign(document.createElement("button"), {
    type: "button",
    className: "toast-close",
    textContent: "×",
  });
  close.setAttribute("aria-label", "Đóng thông báo");
  el.append(body, close);
  region.appendChild(el);
  let timer = 0;
  const dismiss = () => {
    window.clearTimeout(timer);
    el.classList.add("leaving");
    window.setTimeout(() => el.remove(), 300);
  };
  close.addEventListener("click", dismiss);
  // A sticky toast stays until dismissed: the reader may be away from the screen.
  if (!options.sticky) timer = window.setTimeout(dismiss, TOAST_MS[kind] ?? 5000);
  return dismiss;
}

// ---------------------------------------------------------------- names
const STATUS_NAMES: Record<string, string> = {
  QUEUED: "Đang chờ xử lý",
  RUNNING: "Đang chấm",
  COMPLETED: "Đã chấm xong",
  REVIEW_REQUIRED: "Chờ giảng viên duyệt",
  REJECTED: "Bản ghi bị từ chối",
  FAILED: "Xử lý thất bại",
};

// Reason codes as a teacher reads them. Every ReasonCode must have a line here
// (test_web.py checks it): a new code without a name would surface as a raw code.
export const REASON_NAMES: Record<string, string> = {
  SCORE_NEAR_BOUNDARY: "Điểm sát ranh giới band",
  FEATURE_NOT_COMPUTABLE: "Máy đo thiếu vài chỉ số",
  OUT_OF_DISTRIBUTION: "Bài khác xa các bài máy từng học",
  TOO_FEW_WORDS: "Quá ít từ",
  ASR_LOW_CONFIDENCE: "Máy nghe không rõ",
  ASR_FAILED: "Nhận dạng thất bại",
  ASR_EMPTY_TRANSCRIPT: "Bản chép rỗng",
  MODEL_VERSION_MISSING: "Chưa có mô hình chấm",
  HIGH_SILENCE_RATIO: "Quá nhiều khoảng lặng",
  CLIPPING_DETECTED: "Âm bị méo",
  LOW_SNR: "Nhiễu nền lớn",
  WRONG_SAMPLE_RATE: "Âm thanh sai chuẩn ghi",
  AUDIO_TOO_SHORT: "Bản ghi quá ngắn",
  AUDIO_TOO_LONG: "Bản ghi quá dài",
  AUDIO_TOO_LARGE: "File quá lớn",
  AUDIO_UNSUPPORTED: "Định dạng không hỗ trợ",
  PROCESSING_INTERRUPTED: "Xử lý bị gián đoạn",
  // Long recordings are scored in windows: not an error, but worth a teacher's time.
  SCORE_AGGREGATED: "Điểm gộp từ nhiều đoạn",
  ASR_HALLUCINATION: "Bản chép có chữ không ai nói",
  ASR_VERSION_MISMATCH: "Bộ chép lời đã đổi phiên bản",
  VAD_VERSION_MISMATCH: "Bộ tách tiếng đã đổi phiên bản",
  LANGUAGE_NOT_ENGLISH: "Không phải tiếng Anh",
  OFF_TOPIC_SUSPECTED: "Nghi lạc đề",
  PROMPT_COPY_SUSPECTED: "Nghi đọc lại đề bài",
  // D127, the vocabulary ceiling.
  VOCABULARY_CEILING: "Band hạ một bậc theo vốn từ",
  VOCABULARY_BELOW_BAND: "Vốn từ thấp hơn band máy chấm",
};

interface Pattern {
  name: string;
  opportunities: number;
  errors: number;
  rate: number | null;
  enough: boolean;
  tip: string;
  examples: { word: string; said: string; lesson_id?: string }[];
}

/** D039: each pronunciation pattern with its errors against its chances, as HTML. */
function pronunciationList(d: unknown, { lessonLinks = false } = {}): string {
  const data = d as { patterns?: Pattern[]; min_opportunities?: number };
  const items = (data.patterns ?? []).filter((p) => p.opportunities > 0);
  if (!items.length) {
    return '<p class="muted">Chưa có bài đọc to, nhắc lại hay điền từ nào được đo, nên chưa có gì để chẩn đoán.</p>';
  }
  let h = '<ul class="pron-list">';
  for (const p of items) {
    const pct = p.rate == null ? null : Math.round(p.rate * 100);
    const count = p.enough
      ? `<span class="badge${(pct ?? 0) >= 30 ? " warn" : ""}">${p.errors}/${p.opportunities} lần · ${pct}%</span>`
      : `<span class="badge muted">Chưa đủ dữ liệu · ${p.opportunities}/${data.min_opportunities} lần gặp</span>`;
    h += `<li class="pron-item"><div class="pron-head"><b>${escapeHtml(p.name)}</b>${count}</div>`;
    if (pct != null) {
      h += `<span class="bar low" aria-hidden="true"><span style="width:${Math.min(100, pct)}%"></span></span>`;
    }
    if (p.errors) {
      const ex = p.examples
        .map((e) => {
          const pair = `«${escapeHtml(e.word)}» → máy nghe «${escapeHtml(e.said)}»`;
          return lessonLinks && e.lesson_id
            ? `<li><a href="/practice/lessons/${encodeURIComponent(e.lesson_id)}">${pair}</a></li>`
            : `<li>${pair}</li>`;
        })
        .join("");
      h += `<ul class="pron-examples" lang="en">${ex}</ul><p class="pron-tip">${escapeHtml(p.tip)}</p>`;
    }
    h += "</li>";
  }
  return (
    h +
    "</ul>" +
    '<p class="muted">Máy đọc lỗi qua chữ nó nghe được, nên chỉ đếm thiếu chứ không bịa thêm. ' +
    "Giọng Việt không phải lỗi: chỉ những chỗ làm người nghe khó hiểu mới được tính.</p>"
  );
}

// ---------------------------------------------------------------- confirm sheet
/**
 * A confirm sheet in the app's own look. Resolves true when the person confirms; Esc, a
 * click on the scrim or the cancel button resolve false. The cancel button has the
 * focus: a slip of Enter keeps you where you are.
 */
function confirmSheet(o: { title: string; message?: string; ok?: string; cancel?: string; danger?: boolean }) {
  return new Promise<boolean>((resolve) => {
    const d = Object.assign(document.createElement("dialog"), { className: "sheet confirm-sheet" });
    d.setAttribute("aria-labelledby", "confirm-sheet-h");
    d.setAttribute("aria-describedby", "confirm-sheet-p");
    const sprite = document.body.dataset.icons || "/static/icons.svg";
    d.innerHTML =
      `<div class="confirm-mark${o.danger ? " danger" : ""}"><svg class="icon" aria-hidden="true" focusable="false">` +
      `<use href="${escapeHtml(sprite)}#i-alert"></use></svg></div>` +
      '<h2 id="confirm-sheet-h"></h2><p id="confirm-sheet-p" class="confirm-text"></p>' +
      '<div class="button-row confirm-actions"><button type="button" class="secondary" value="cancel"></button>' +
      `<button type="button"${o.danger ? ' class="danger"' : ""} value="ok"></button></div>`;
    d.querySelector("h2")!.textContent = o.title;
    d.querySelector("p")!.textContent = o.message ?? "";
    d.querySelector('[value="cancel"]')!.textContent = o.cancel ?? "Huỷ";
    d.querySelector('[value="ok"]')!.textContent = o.ok ?? "Đồng ý";
    let answer = false;
    d.addEventListener("click", (e) => {
      const button = (e.target as Element).closest<HTMLButtonElement>("button[value]");
      if (button) answer = button.value === "ok";
      if (button || e.target === d) d.close();
    });
    d.addEventListener("close", () => {
      resolve(answer);
      window.setTimeout(() => d.remove(), 400); // after the closing fade
    });
    document.body.appendChild(d);
    d.showModal();
    d.querySelector<HTMLButtonElement>('[value="cancel"]')!.focus();
  });
}

// ---------------------------------------------------------------- badges
// D028: how many things wait behind a sidebar item. The sidebar asks for the counts on
// this event, so a screen that changed one (an invitation accepted) says so.
export const BADGE_EVENT = "shell:badges";
const refreshBadges = () => document.dispatchEvent(new Event(BADGE_EVENT));

// ---------------------------------------------------------------- live events
// D086: one stream per signed-in tab tells the page when something it waits for has
// happened. Each event is re-sent on `document` as "live:<kind>" so a page can take it
// first (preventDefault); what is left becomes a toast here.
const live = { connected: false };
const LIVE_TOASTS: Record<string, (d: Record<string, string>) => [string, Tone, { href: string; label: string }]> = {
  "response.finished": (d) => {
    const link = { href: `/responses/${encodeURIComponent(d.response_id ?? "")}`, label: "Xem kết quả" };
    if (d.status === "FAILED" || d.status === "REJECTED") return ["Bài nói của bạn không xử lý được.", "warn", link];
    if (d.status === "REVIEW_REQUIRED") return ["Bài nói đã có điểm tạm, đang chờ giảng viên xác nhận.", "info", link];
    return ["Bài nói của bạn đã chấm xong.", "ok", link];
  },
  "review.done": (d) => [
    "Giảng viên đã duyệt bài nói của bạn.",
    "ok",
    { href: `/responses/${encodeURIComponent(d.response_id ?? "")}`, label: "Xem nhận xét" },
  ],
};

function listen(): void {
  if (!("EventSource" in window)) return;
  // The browser reconnects by itself; a refused stream (401, 429) stays shut.
  const source = new EventSource("/api/v1/me/events");
  source.addEventListener("ready", () => (live.connected = true));
  source.addEventListener("error", () => (live.connected = false));
  for (const kind of ["response.finished", "review.done", "queue.changed"]) {
    source.addEventListener(kind, (e) => {
      let data: Record<string, string>;
      try {
        data = JSON.parse((e as MessageEvent<string>).data) || {};
      } catch {
        return;
      }
      const heard = new CustomEvent(`live:${kind}`, { detail: data, cancelable: true });
      document.dispatchEvent(heard);
      refreshBadges();
      const says = LIVE_TOASTS[kind];
      if (says && !heard.defaultPrevented) {
        const [message, tone, link] = says(data);
        toast(message, tone, { link });
      }
    });
  }
}

// ---------------------------------------------------------------- app and push
// D088: the service worker makes SpeakUp installable and turns a Web Push message into
// a notification (sw.js). Signing out turns notifications off on this browser.
const worker = "serviceWorker" in navigator;
let ready: Promise<ServiceWorkerRegistration | null> = Promise.resolve(null);
const pushable = worker && "PushManager" in window && "Notification" in window;
const bytes = (b64url: string) => {
  const b64 = b64url.replace(/-/g, "+").replace(/_/g, "/");
  const raw = atob(b64 + "=".repeat((4 - (b64.length % 4)) % 4));
  return Uint8Array.from(raw, (c) => c.charCodeAt(0));
};
const sameKey = (sub: PushSubscription, key: string) => {
  const held = sub.options?.applicationServerKey;
  if (!held) return true;
  const a = new Uint8Array(held);
  const b = bytes(key);
  return a.length === b.length && a.every((x, i) => x === b[i]);
};
const sendPush = (method: string, body: unknown) =>
  fetch("/api/v1/me/push", { method, headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
const pushConfig = (): Promise<{ enabled: boolean; public_key?: string }> =>
  fetch("/api/v1/me/push")
    .then((r) => (r.ok ? r.json() : { enabled: false }))
    .catch(() => ({ enabled: false }));

async function subscription(cfg: { public_key?: string }, create: boolean) {
  const reg = await ready;
  if (!reg) return null;
  let sub = await reg.pushManager.getSubscription();
  if (sub && !sameKey(sub, cfg.public_key ?? "")) {
    await sub.unsubscribe(); // the server has a new key pair
    sub = null;
  }
  if (!sub && create) {
    sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: bytes(cfg.public_key ?? "") });
  }
  return sub;
}

export const push = {
  async state(): Promise<PushState> {
    if (!pushable) return "unsupported";
    const cfg = await pushConfig();
    if (!cfg.enabled) return "unavailable";
    if (Notification.permission === "denied") return "denied";
    if (Notification.permission !== "granted") return "off";
    return (await subscription(cfg, false)) ? "on" : "off";
  },
  async enable(): Promise<boolean> {
    const cfg = await pushConfig();
    if (!pushable || !cfg.enabled) return false;
    if ((await Notification.requestPermission()) !== "granted") return false;
    const sub = await subscription(cfg, true);
    return Boolean(sub) && (await sendPush("PUT", sub!.toJSON())).ok;
  },
  async disable(): Promise<void> {
    const reg = await ready;
    const sub = reg ? await reg.pushManager.getSubscription() : null;
    if (!sub) return;
    await sendPush("DELETE", { endpoint: sub.endpoint }).catch(() => {});
    await sub.unsubscribe();
  },
};

/** A browser with notifications on tells the server again, once a session. */
function retellPush(): void {
  if (!pushable) return;
  let told: boolean;
  try {
    told = sessionStorage.getItem("push-told") === "1";
  } catch {
    told = false;
  }
  if (told || Notification.permission !== "granted") return;
  pushConfig()
    .then((cfg) => (cfg.enabled ? subscription(cfg, false) : null))
    .then((sub) => (sub ? sendPush("PUT", sub.toJSON()) : null))
    .then(() => {
      try {
        sessionStorage.setItem("push-told", "1");
      } catch {
        /* private mode: tell again next page */
      }
    })
    .catch(() => {});
}

/** D088: notifications off on this browser first, at most 1.5 s, then the session ends. */
export async function logout(): Promise<void> {
  await Promise.race([push.disable().catch(() => {}), new Promise((r) => window.setTimeout(r, 1500))]);
  await fetch("/api/v1/auth/logout", { method: "POST" });
  location.href = "/login";
}

// ---------------------------------------------------------------- tables
// A wide table scrolls inside its own box, so the page body never scrolls sideways.
function wrapTables(root: ParentNode): void {
  root.querySelectorAll("table").forEach((table) => {
    if (table.parentElement?.classList.contains("table-scroll")) return;
    const box = Object.assign(document.createElement("div"), { className: "table-scroll", tabIndex: 0 });
    box.setAttribute("role", "region");
    box.setAttribute("aria-label", "Bảng dữ liệu, cuộn ngang để xem hết");
    table.parentNode!.insertBefore(box, table);
    box.appendChild(table);
  });
}

// ---------------------------------------------------------------- custom dropdowns
const CHEVRON =
  '<svg viewBox="0 0 16 16" width="12" height="12" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><path d="m4 6 4 4 4-4"/></svg>';
const CHECK =
  '<svg viewBox="0 0 16 16" width="13" height="13" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><polyline points="3.5 8.5 6.5 11.5 12.5 4.5"/></svg>';

const closeDropdowns = () =>
  document.querySelectorAll(".c-dropdown.is-open").forEach((d) => {
    d.classList.remove("is-open");
    d.querySelector(".c-dropdown-trigger")?.setAttribute("aria-expanded", "false");
  });

/** A native select drawn as the app's own dropdown; safe to call twice. */
export function enhanceSelect(select: HTMLSelectElement): void {
  if (!select || select.hidden || select.getAttribute("data-enhanced") === "true") return;
  select.setAttribute("data-enhanced", "true");
  const wrap = Object.assign(document.createElement("div"), {
    className: "c-dropdown" + (select.className ? " " + select.className : ""),
  });
  if (select.id) wrap.setAttribute("data-for", select.id);
  const trigger = Object.assign(document.createElement("button"), { type: "button", className: "c-dropdown-trigger" });
  trigger.setAttribute("aria-haspopup", "listbox");
  trigger.setAttribute("aria-expanded", "false");
  const label = Object.assign(document.createElement("span"), { className: "c-dropdown-label" });
  const arrow = Object.assign(document.createElement("span"), { className: "c-dropdown-arrow", innerHTML: CHEVRON });
  trigger.append(label, arrow);
  const menu = Object.assign(document.createElement("div"), { className: "c-dropdown-menu" });
  menu.setAttribute("role", "listbox");
  const close = () => {
    wrap.classList.remove("is-open");
    trigger.setAttribute("aria-expanded", "false");
  };
  const itemOf = (opt: HTMLOptionElement) => {
    const item = Object.assign(document.createElement("div"), {
      className: "c-dropdown-item" + (opt.selected ? " is-selected" : ""),
    });
    item.setAttribute("role", "option");
    item.setAttribute("data-value", opt.value);
    if (opt.disabled) item.setAttribute("aria-disabled", "true");
    item.append(
      Object.assign(document.createElement("span"), { className: "c-dropdown-item-text", textContent: opt.text }),
      Object.assign(document.createElement("span"), { className: "c-dropdown-check", innerHTML: CHECK }),
    );
    item.addEventListener("click", (e) => {
      e.stopPropagation();
      if (opt.disabled) return;
      if (select.value !== opt.value) {
        select.value = opt.value;
        select.dispatchEvent(new Event("change", { bubbles: true }));
      }
      sync();
      close();
      trigger.focus();
    });
    return item;
  };
  // The menu mirrors the select as it stands: its groups, without hidden options.
  function sync() {
    menu.innerHTML = "";
    const selected = select.options[select.selectedIndex] ?? select.options[0];
    label.textContent = selected ? selected.text : "";
    trigger.disabled = select.disabled;
    for (const node of Array.from(select.children)) {
      if (node instanceof HTMLOptGroupElement) {
        menu.appendChild(Object.assign(document.createElement("div"), { className: "c-dropdown-group", textContent: node.label }));
        for (const opt of Array.from(node.children) as HTMLOptionElement[]) if (!opt.hidden) menu.appendChild(itemOf(opt));
      } else if (node instanceof HTMLOptionElement && !node.hidden) {
        menu.appendChild(itemOf(node));
      }
    }
  }
  // Inside a dialog the menu is placed against the window: the sheet scrolls and clips.
  const dialog = select.closest("dialog");
  const place = () => {
    const rect = trigger.getBoundingClientRect();
    const up = window.innerHeight - rect.bottom < 260 && rect.top > 260;
    wrap.classList.toggle("drop-up", up);
    if (!dialog) return;
    Object.assign(menu.style, {
      position: "fixed",
      left: `${Math.round(rect.left)}px`,
      minWidth: `${Math.round(rect.width)}px`,
      top: up ? "auto" : `${Math.round(rect.bottom + 6)}px`,
      bottom: up ? `${Math.round(window.innerHeight - rect.top + 6)}px` : "auto",
    });
  };
  if (dialog) {
    dialog.addEventListener("scroll", (e) => !menu.contains(e.target as Node) && close(), true);
    window.addEventListener("resize", close);
  }
  trigger.addEventListener("click", (e) => {
    e.stopPropagation();
    const open = wrap.classList.contains("is-open");
    closeDropdowns();
    if (!open) {
      sync();
      place();
      wrap.classList.add("is-open");
      trigger.setAttribute("aria-expanded", "true");
    }
  });
  trigger.addEventListener("keydown", (e) => {
    if (e.key === "ArrowDown" || e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      trigger.click();
    } else if (e.key === "Escape" && wrap.classList.contains("is-open")) {
      // Esc closes the menu, not the dialog around it.
      e.preventDefault();
      e.stopPropagation();
      close();
    }
  });
  select.addEventListener("change", sync);
  // A script that sets the value or the index fires no "change": follow those too.
  for (const key of ["value", "selectedIndex"] as const) {
    const native = Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, key)!;
    Object.defineProperty(select, key, {
      configurable: true,
      get: () => native.get!.call(select),
      set: (v) => {
        native.set!.call(select, v);
        sync();
      },
    });
  }
  new MutationObserver(sync).observe(select, {
    childList: true,
    subtree: true,
    attributes: true,
    attributeFilter: ["disabled", "hidden"],
  });
  select.form?.addEventListener("reset", () => window.setTimeout(sync, 0));
  select.classList.add("c-select-hidden");
  select.parentNode!.insertBefore(wrap, select);
  wrap.append(trigger, menu, select);
  sync();
}

// ---------------------------------------------------------------- start
/** Wires what every page shares; `signedIn` starts the live stream and the push check. */
export function start(signedIn: boolean): void {
  window.escapeHtml = escapeHtml;
  window.toast = toast;
  window.enhanceSelect = enhanceSelect;
  window.ui = {
    statusName: (s) => STATUS_NAMES[s] ?? s,
    reasonName: (code) => REASON_NAMES[code] ?? code,
    pronunciationList,
    refreshBadges,
    live,
    confirm: confirmSheet,
    push,
  };

  applyTheme(currentTheme());
  window.matchMedia?.("(prefers-color-scheme: dark)").addEventListener("change", () => {
    if (!storedTheme()) applyTheme(currentTheme());
  });
  // Paper is white: the light tokens apply while the page prints.
  window.addEventListener("beforeprint", () => document.documentElement.setAttribute("data-theme", "light"));
  window.addEventListener("afterprint", () => document.documentElement.setAttribute("data-theme", currentTheme()));
  // A button marked data-print prints the page (a receipt, D033).
  document.addEventListener("click", (e) => {
    if ((e.target as Element).closest?.("[data-print]")) window.print();
  });
  document.addEventListener("click", (e) => {
    if (!(e.target as Element).closest?.(".c-dropdown")) closeDropdowns();
  });
  document.addEventListener("keydown", (e) => e.key === "Escape" && closeDropdowns());

  const main = document.getElementById("main");
  if (main) {
    wrapTables(main);
    new MutationObserver(() => wrapTables(main)).observe(main, { childList: true, subtree: true });
  }
  // SCRUM-182: the text-size choice left with the display card; drop what was stored.
  try {
    localStorage.removeItem("aicefr-font");
  } catch {
    /* no storage: nothing was stored */
  }
  if (worker) {
    ready = navigator.serviceWorker
      .register("/sw.js")
      .then(() => navigator.serviceWorker.ready)
      .catch(() => null);
  }
  if (signedIn) {
    listen();
    retellPush();
  }
  // D101: back home after deleting the account.
  if (new URLSearchParams(location.search).get("deleted") === "1") {
    toast("Đã xoá tài khoản và dữ liệu của bạn.", "ok");
    history.replaceState(null, "", location.pathname);
  }
}
