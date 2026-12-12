// SCRUM-211: the first-visit tour for a student. The first time a student account
// opens a page in this browser, a short card walks through the main places of the
// app one by one (Next, Back, Skip), lighting up each in the navigation. It comes
// back from the account menu ("Xem hướng dẫn"). The server marks the body with
// data-tour only for a student who may use the app (not on a temporary password).
(function () {
  const owner = document.body.dataset.tour;
  if (!owner) return;
  const KEY = `su-tour-v1:${owner}`;

  // Each step names where it points, widest screen first: the sidebar on a wide
  // screen, the bottom tab bar on a phone. A step whose place is hidden on this
  // screen shows its card in the middle instead.
  const ALL = [
    {
      title: "Chào mừng đến SpeakUp",
      text: "Luyện nói tiếng Anh, được chấm theo khung CEFR. Xem nhanh các phần chính trong một phút.",
    },
    {
      title: "Lộ trình học",
      text: "Bài luyện hằng ngày theo trình độ của bạn, kèm ôn tập khi đến hạn.",
      at: ['.app-sidebar .site-nav a[href="/practice"]', '.app-tabbar a[href="/practice"]'],
    },
    {
      title: "Nộp bài",
      text: "Ghi âm hoặc tải bài nói lên. Bài được chấm theo 5 tiêu chí và xếp band A1–C2.",
      at: ['.app-sidebar .site-nav a[href="/"]', '.app-tabbar a[href="/"]'],
    },
    {
      title: "Kết quả",
      text: "Band, điểm từng tiêu chí và tiến bộ của bạn qua các bài.",
      at: ['.app-sidebar .site-nav a[href="/my-progress"]', '.app-tabbar a[href="/my-progress"]'],
    },
    {
      title: "Lớp của tôi",
      text: "Nhập mã giảng viên đưa hoặc chấp nhận lời mời để vào lớp.",
      at: ['.app-sidebar .site-nav a[href="/my-classes"]'],
    },
    {
      title: "Lượt của tôi",
      text: "Mỗi lần chấm dùng lượt. Xem lượt còn lại và mua thêm ở đây.",
      at: ['.app-sidebar .site-nav a[href="/credits"]'],
    },
    {
      title: "Tài khoản",
      text: "Đổi mật khẩu, giao diện tối, đăng xuất. Mục “Xem hướng dẫn” trong menu tài khoản mở lại các bước này.",
      at: [".app-sidebar .account-menu > summary", '.app-tabbar a[href="/account"]'],
    },
  ];
  // A place the app does not have for this account (no "Lượt của tôi" where runs
  // are not counted) is left out; a place only hidden on this screen stays.
  const STEPS = ALL.filter((step) => !step.at || step.at.some((sel) => document.querySelector(sel)));

  const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  let root = null;
  let index = 0;
  let returnFocus = null;

  function seen() {
    try {
      return localStorage.getItem(KEY) !== null;
    } catch (err) {
      return true; // no storage: never show it on every page
    }
  }

  function remember() {
    try {
      localStorage.setItem(KEY, "done");
    } catch (err) {
      /* shown again next time; nothing else to do */
    }
  }

  function shown(el) {
    if (!el) return false;
    const r = el.getBoundingClientRect();
    if (!r.width || !r.height) return false;
    if (r.right <= 0 || r.left >= window.innerWidth) return false; // a closed drawer
    return getComputedStyle(el).visibility !== "hidden";
  }

  function target(step) {
    for (const sel of step.at || []) {
      const el = document.querySelector(sel);
      if (shown(el)) return el;
    }
    return null;
  }

  function build() {
    root = document.createElement("div");
    root.className = "tour";
    root.innerHTML = `
      <div class="tour-veil" data-tour-veil></div>
      <div class="tour-spot" data-tour-spot hidden></div>
      <section class="tour-card" role="dialog" aria-modal="true" aria-labelledby="tour-title" aria-describedby="tour-text">
        <p class="tour-count" data-tour-count></p>
        <h2 class="tour-title" id="tour-title"></h2>
        <p class="tour-text" id="tour-text"></p>
        <div class="tour-dots" aria-hidden="true">${STEPS.map(() => "<span></span>").join("")}</div>
        <div class="tour-actions">
          <button type="button" class="tour-skip" data-tour-skip>Bỏ qua</button>
          <span class="tour-move">
            <button type="button" class="secondary small" data-tour-back>Quay lại</button>
            <button type="button" class="small" data-tour-next>Tiếp</button>
          </span>
        </div>
      </section>`;
    document.body.appendChild(root);
    root.querySelector("[data-tour-skip]").addEventListener("click", close);
    root.querySelector("[data-tour-back]").addEventListener("click", () => go(index - 1));
    root.querySelector("[data-tour-next]").addEventListener("click", () =>
      index === STEPS.length - 1 ? close() : go(index + 1),
    );
    root.addEventListener("keydown", onKey);
    window.addEventListener("resize", place);
    window.addEventListener("scroll", place, true);
  }

  function onKey(e) {
    if (e.key === "Escape") {
      e.preventDefault();
      close();
    } else if (e.key === "ArrowRight" && index < STEPS.length - 1) {
      go(index + 1);
    } else if (e.key === "ArrowLeft" && index > 0) {
      go(index - 1);
    } else if (e.key === "Tab") {
      // Focus stays in the card while it is open.
      const items = [...root.querySelectorAll(".tour-card button:not([hidden])")];
      const first = items[0];
      const last = items[items.length - 1];
      if (e.shiftKey && document.activeElement === first) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && document.activeElement === last) {
        e.preventDefault();
        first.focus();
      }
    }
  }

  function go(i) {
    index = Math.max(0, Math.min(STEPS.length - 1, i));
    const step = STEPS[index];
    const last = index === STEPS.length - 1;
    root.querySelector("[data-tour-count]").textContent = `Bước ${index + 1}/${STEPS.length}`;
    root.querySelector("#tour-title").textContent = step.title;
    root.querySelector("#tour-text").textContent = step.text;
    root.querySelectorAll(".tour-dots span").forEach((dot, n) => dot.classList.toggle("on", n === index));
    root.querySelector("[data-tour-back]").hidden = index === 0;
    root.querySelector("[data-tour-next]").textContent = last ? "Bắt đầu học" : "Tiếp";
    const el = target(step);
    if (el) el.scrollIntoView({ block: "nearest", behavior: reduceMotion ? "auto" : "smooth" });
    place();
    root.querySelector("[data-tour-next]").focus();
  }

  // Lights up the step's place and puts the card beside it: right of a sidebar
  // item, above a tab bar item, in the middle when the place is not on screen.
  function place() {
    if (!root) return;
    const spot = root.querySelector("[data-tour-spot]");
    const veil = root.querySelector("[data-tour-veil]");
    const card = root.querySelector(".tour-card");
    const el = target(STEPS[index]);
    const gap = 12;
    card.style.left = card.style.top = "";
    if (!el) {
      spot.hidden = true;
      veil.classList.remove("tour-veil-clear");
      card.classList.add("tour-card-center");
      return;
    }
    const r = el.getBoundingClientRect();
    const pad = 4;
    spot.hidden = false;
    // The spot's own shadow darkens the page; the veil stays, clear, to catch clicks.
    veil.classList.add("tour-veil-clear");
    Object.assign(spot.style, {
      left: `${r.left - pad}px`,
      top: `${r.top - pad}px`,
      width: `${r.width + pad * 2}px`,
      height: `${r.height + pad * 2}px`,
    });
    card.classList.remove("tour-card-center");
    const w = card.offsetWidth;
    const h = card.offsetHeight;
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    let left;
    let top;
    if (r.right + gap + w <= vw - gap) {
      left = r.right + gap;
      top = r.top + r.height / 2 - h / 2;
    } else if (r.top - gap - h >= gap) {
      left = r.left + r.width / 2 - w / 2;
      top = r.top - gap - h;
    } else {
      left = r.left + r.width / 2 - w / 2;
      top = r.bottom + gap;
    }
    card.style.left = `${Math.max(gap, Math.min(left, vw - w - gap))}px`;
    card.style.top = `${Math.max(gap, Math.min(top, vh - h - gap))}px`;
  }

  function open() {
    if (root) return;
    returnFocus = document.activeElement;
    build();
    document.body.classList.add("tour-open");
    go(0);
  }

  function close() {
    remember();
    window.removeEventListener("resize", place);
    window.removeEventListener("scroll", place, true);
    root?.remove();
    root = null;
    document.body.classList.remove("tour-open");
    if (returnFocus && document.contains(returnFocus)) returnFocus.focus();
  }

  document.getElementById("tour-replay")?.addEventListener("click", () => {
    document.querySelector(".account-menu")?.removeAttribute("open");
    document.getElementById("drawer-close")?.click();
    open();
  });

  if (!seen()) open();
  window.suTour = { open };
})();
