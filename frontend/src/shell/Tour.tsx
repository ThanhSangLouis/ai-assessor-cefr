// SCRUM-211: the first-visit tour for a student. The first time a student account opens
// a page in this browser, a card walks through the main places of the app one by one
// (Next, Back, Skip), lighting up each in the navigation. It comes back from the account
// menu ("Xem hướng dẫn", which sends "shell:tour").
import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties } from "react";

interface Step {
  title: string;
  text: string;
  /** Where it points, widest screen first: the sidebar, then the phone's tab bar. */
  at?: string[];
}

const ALL: Step[] = [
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

function shown(el: Element | null): el is HTMLElement {
  if (!el) return false;
  const r = el.getBoundingClientRect();
  if (!r.width || !r.height) return false;
  if (r.right <= 0 || r.left >= window.innerWidth) return false; // a closed drawer
  return getComputedStyle(el).visibility !== "hidden";
}

const target = (step: Step | undefined): HTMLElement | null =>
  (step?.at ?? []).map((sel) => document.querySelector(sel)).find(shown) ?? null;

function seen(key: string): boolean {
  try {
    return localStorage.getItem(key) !== null;
  } catch {
    return true; // no storage: never show it on every page
  }
}

interface Place {
  spot: CSSProperties | null;
  card: CSSProperties | null;
}

export function Tour({ owner, auto = true }: { owner: string; auto?: boolean }) {
  const key = `su-tour-v1:${owner}`;
  const [open, setOpen] = useState(() => auto && !seen(key));
  const [index, setIndex] = useState(0);
  const [place, setPlace] = useState<Place>({ spot: null, card: null });
  const cardRef = useRef<HTMLElement>(null);
  const nextRef = useRef<HTMLButtonElement>(null);
  const returnFocus = useRef<Element | null>(null);
  // A place the app does not have for this account (no wallet where runs are not
  // counted) is left out; a place only hidden on this screen stays.
  const [steps] = useState(() => ALL.filter((s) => !s.at || s.at.some((sel) => document.querySelector(sel))));
  const last = index === steps.length - 1;

  useEffect(() => {
    const replay = () => {
      returnFocus.current = document.activeElement;
      setIndex(0);
      setOpen(true);
    };
    document.addEventListener("shell:tour", replay);
    return () => document.removeEventListener("shell:tour", replay);
  }, []);

  const close = () => {
    try {
      localStorage.setItem(key, "done");
    } catch {
      /* shown again next time */
    }
    setOpen(false);
    const back = returnFocus.current;
    if (back instanceof HTMLElement && document.contains(back)) back.focus();
  };
  const go = (i: number) => setIndex(Math.max(0, Math.min(steps.length - 1, i)));

  useEffect(() => {
    document.body.classList.toggle("tour-open", open);
  }, [open]);

  // Lights up the step's place and puts the card beside it: right of a sidebar item,
  // above a tab bar item, in the middle when the place is not on screen.
  useLayoutEffect(() => {
    if (!open) return;
    const measure = () => {
      const el = target(steps[index]);
      const card = cardRef.current;
      if (!el || !card) return setPlace({ spot: null, card: null });
      const r = el.getBoundingClientRect();
      const gap = 12;
      const pad = 4;
      const w = card.offsetWidth;
      const h = card.offsetHeight;
      const vw = window.innerWidth;
      const vh = window.innerHeight;
      let left: number;
      let top: number;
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
      setPlace({
        spot: { left: r.left - pad, top: r.top - pad, width: r.width + pad * 2, height: r.height + pad * 2 },
        card: {
          left: Math.max(gap, Math.min(left, vw - w - gap)),
          top: Math.max(gap, Math.min(top, vh - h - gap)),
        },
      });
    };
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    target(steps[index])?.scrollIntoView({ block: "nearest", behavior: reduce ? "auto" : "smooth" });
    measure();
    nextRef.current?.focus();
    window.addEventListener("resize", measure);
    window.addEventListener("scroll", measure, true);
    return () => {
      window.removeEventListener("resize", measure);
      window.removeEventListener("scroll", measure, true);
    };
  }, [open, index, steps]);

  const step = steps[index];
  if (!open || !step) return null;

  const onKey = (e: React.KeyboardEvent) => {
    if (e.key === "Escape") {
      e.preventDefault();
      close();
    } else if (e.key === "ArrowRight" && !last) {
      go(index + 1);
    } else if (e.key === "ArrowLeft" && index > 0) {
      go(index - 1);
    } else if (e.key === "Tab") {
      // Focus stays in the card while it is open.
      const items = [...(cardRef.current?.querySelectorAll<HTMLButtonElement>("button:not([hidden])") ?? [])];
      const first = items[0];
      const end = items[items.length - 1];
      if (!first || !end) return;
      if (e.shiftKey && document.activeElement === first) {
        e.preventDefault();
        end.focus();
      } else if (!e.shiftKey && document.activeElement === end) {
        e.preventDefault();
        first.focus();
      }
    }
  };

  return (
    <div className="tour" onKeyDown={onKey}>
      {/* The spot's own shadow darkens the page; the veil stays, clear, to catch clicks. */}
      <div className={`tour-veil${place.spot ? " tour-veil-clear" : ""}`} data-tour-veil></div>
      <div className="tour-spot" data-tour-spot hidden={!place.spot} style={place.spot ?? undefined}></div>
      <section
        ref={cardRef}
        className={`tour-card${place.spot ? "" : " tour-card-center"}`}
        style={place.card ?? undefined}
        role="dialog"
        aria-modal="true"
        aria-labelledby="tour-title"
        aria-describedby="tour-text"
      >
        <p className="tour-count" data-tour-count>
          Bước {index + 1}/{steps.length}
        </p>
        <h2 className="tour-title" id="tour-title">
          {step.title}
        </h2>
        <p className="tour-text" id="tour-text">
          {step.text}
        </p>
        <div className="tour-dots" aria-hidden="true">
          {steps.map((s, n) => (
            <span key={s.title} className={n === index ? "on" : undefined}></span>
          ))}
        </div>
        <div className="tour-actions">
          <button type="button" className="tour-skip" data-tour-skip onClick={close}>
            Bỏ qua
          </button>
          <span className="tour-move">
            <button type="button" className="secondary small" data-tour-back hidden={index === 0} onClick={() => go(index - 1)}>
              Quay lại
            </button>
            <button ref={nextRef} type="button" className="small" data-tour-next onClick={() => (last ? close() : go(index + 1))}>
              {last ? "Bắt đầu học" : "Tiếp"}
            </button>
          </span>
        </div>
      </section>
    </div>
  );
}
