// The frame of every page (D027, D136; was templates/base.html): a signed-in person
// steers from a sidebar on the left, which on a narrow screen becomes a slim bar on top
// and a drawer, with a tab bar at the bottom for a student; a visitor keeps the plain
// top bar and the footer of the product page. Three pieces, each drawn into its own
// slot of the document (api/page.py): Top (before <main>), Notices (first in <main>)
// and Bottom (after <main>). The ids and classes are those style.css, tour and the E2E
// tests know.
import { useEffect, useRef, useState } from "react";
import { Icon } from "../ui/Icon";
import { Brand } from "../ui/Logo";
import type { Boot } from "./boot";
import { GUEST_SECTIONS, HOME, isHere, navGroups, TABBAR, type NavItem } from "./nav";
import { BADGE_EVENT, currentTheme, logout, onTheme, toggleTheme, type Theme } from "./services";
import { Tour } from "./Tour";
import { UsabilityPanel } from "./Usability";

const ROLE_NAMES: Record<string, string> = { student: "Sinh viên", teacher: "Giảng viên", admin: "Quản trị" };

function useTheme(): Theme {
  const [theme, setTheme] = useState<Theme>(currentTheme);
  useEffect(() => onTheme(setTheme), []);
  return theme;
}

/** Runs `f` on Escape, wherever the focus is. */
function useEscape(f: () => void, active = true) {
  useEffect(() => {
    if (!active) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && f();
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [f, active]);
}

// ---------------------------------------------------------------- top

export function Top({ boot }: { boot: Boot }) {
  // D037: the ground behind every page. The product and sign-in pages keep the lines
  // and draw the hills as a scene of their own.
  const hills = !["login", "home"].includes(boot.nav);
  return (
    <>
      <a className="skip-link" href="#main">
        Bỏ qua điều hướng, tới nội dung chính
      </a>
      <div className="ground" aria-hidden="true">
        <i className="ground-lines"></i>
        {hills && <i className="ground-hills"></i>}
      </div>
      {boot.account ? <SignedIn boot={boot} /> : <GuestHeader nav={boot.nav} />}
    </>
  );
}

const closeDrawer = () => document.body.classList.remove("drawer-open");

function SignedIn({ boot }: { boot: Boot }) {
  const [open, setOpen] = useState(false);
  useEffect(() => {
    document.body.classList.toggle("drawer-open", open);
  }, [open]);
  // Others close it too (the admin screen, the tour): follow the body's class.
  useEffect(() => {
    const seen = new MutationObserver(() => setOpen(document.body.classList.contains("drawer-open")));
    seen.observe(document.body, { attributes: true, attributeFilter: ["class"] });
    return () => seen.disconnect();
  }, []);
  useEscape(() => setOpen(false), open);
  const home = HOME[boot.role];
  return (
    <>
      <aside className="app-sidebar" id="app-sidebar" aria-label="Thanh điều khiển">
        <div className="sidebar-head">
          <Brand href={home} />
          <button
            type="button"
            className="drawer-close"
            id="drawer-close"
            aria-label="Đóng menu điều hướng"
            onClick={() => setOpen(false)}
          >
            <Icon name="x" />
          </button>
        </div>
        <SideNav boot={boot} onFollow={() => window.innerWidth <= 900 && setOpen(false)} />
        <div className="sidebar-foot">
          <AccountMenu boot={boot} />
        </div>
      </aside>
      <header className="mobile-topbar" aria-label="Thanh công cụ di động">
        <button
          type="button"
          className="mobile-drawer-toggle"
          id="drawer-toggle"
          aria-label="Mở menu điều hướng"
          aria-expanded={open}
          aria-controls="app-sidebar"
          onClick={() => setOpen(true)}
        >
          <Icon name="menu" />
        </button>
        <Brand href={home} className="brand mobile-brand" />
      </header>
      <div className="drawer-scrim" id="drawer-scrim" aria-hidden="true" onClick={() => setOpen(false)} />
    </>
  );
}

const BADGE_WORDS: Record<string, string> = {
  reviews_due: "mục ôn tập hôm nay",
  queue: "bài chờ duyệt",
  class_invites: "lời mời vào lớp",
};

/** D028: the counts behind the sidebar's items, asked again on BADGE_EVENT. */
function useBadges(active: boolean): Record<string, number> {
  const [counts, setCounts] = useState<Record<string, number>>({});
  useEffect(() => {
    if (!active) return;
    const ask = () =>
      fetch("/api/v1/me/badges")
        .then((r) => (r.ok ? r.json() : null))
        .then((c: Record<string, number> | null) => c && setCounts(c))
        // A badge is a convenience; a failed count must not disturb the page.
        .catch(() => {});
    ask();
    document.addEventListener(BADGE_EVENT, ask);
    return () => document.removeEventListener(BADGE_EVENT, ask);
  }, [active]);
  return counts;
}

function Badge({ name, count }: { name: string; count: number }) {
  const n = Math.max(0, Number(count) || 0);
  // Empty at zero, not just hidden: the link's text stays its own label.
  return (
    <span className="nav-badge" data-badge={name} hidden={n === 0}>
      {n > 0 && (
        <>
          <span aria-hidden="true">{n > 99 ? "99+" : n}</span>
          <span className="visually-hidden">
            , {n} {BADGE_WORDS[name] ?? "mục mới"}
          </span>
        </>
      )}
    </span>
  );
}

function SideNav({ boot, onFollow }: { boot: Boot; onFollow: () => void }) {
  // None while a temporary password is in use: the counts would be refused.
  const badges = !boot.account?.mustChangePassword;
  const counts = useBadges(badges);
  const path = window.location.pathname;
  const link = (item: NavItem) => (
    <a
      key={item.href}
      href={item.href}
      data-admin-tab={item.adminTab ? "" : undefined}
      aria-current={isHere(item, boot.nav, path) ? "page" : undefined}
      onClick={onFollow}
    >
      <Icon name={item.icon} />
      <span className="nav-label">{item.label}</span>
      {badges && item.badge && <Badge name={item.badge} count={counts[item.badge] ?? 0} />}
    </a>
  );
  return (
    <nav className="site-nav" aria-label="Điều hướng chính">
      {navGroups(boot.role, boot.metered).map((group, i) => [
        group.title && (
          <p key={`g${i}`} className="nav-group" aria-hidden="true">
            {group.title}
          </p>
        ),
        ...group.items.map(link),
      ])}
    </nav>
  );
}

/** Who is signed in, the theme, the tour and signing out, in one menu at the sidebar's foot. */
function AccountMenu({ boot }: { boot: Boot }) {
  const account = boot.account!;
  const menu = useRef<HTMLDetailsElement>(null);
  const theme = useTheme();
  const roleName = ROLE_NAMES[boot.role] ?? boot.role;
  useEffect(() => {
    // A <details> stays open until toggled: close it on a click elsewhere and on Escape.
    const onClick = (e: MouseEvent) => {
      const m = menu.current;
      if (m?.open && !m.contains(e.target as Node)) m.open = false;
    };
    const onKey = (e: KeyboardEvent) => {
      const m = menu.current;
      if (e.key !== "Escape" || !m?.open) return;
      m.open = false;
      m.querySelector("summary")?.focus();
    };
    document.addEventListener("click", onClick);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("click", onClick);
      document.removeEventListener("keydown", onKey);
    };
  }, []);
  const replayTour = () => {
    if (menu.current) menu.current.open = false;
    closeDrawer();
    document.dispatchEvent(new Event("shell:tour"));
  };
  return (
    <details className="account-menu" ref={menu}>
      <summary className="account-button" aria-label={`Tài khoản ${account.displayName}, ${roleName}`}>
        {/* SCRUM-172: the person's own photo; on a temporary password the icon stands in. */}
        <span className={`avatar avatar-${account.avatarColor || "none"}`} aria-hidden="true">
          {account.avatarImage ? (
            <img src={`/api/v1/me/avatar?v=${encodeURIComponent(account.avatarImage)}`} alt="" />
          ) : (
            <Icon name={account.avatarIcon || "user"} />
          )}
        </span>
        <span className="who">
          <span className="who-name">{account.displayName}</span>
          <span className="who-role">{roleName}</span>
        </span>
        <Icon name="chevron-down" className="icon chevron" />
      </summary>
      <div className="account-panel">
        <div className="account-panel-user">
          <span className="account-panel-name">{account.displayName}</span>
          {/* An account with no name shows its email as the name: once is enough. */}
          {account.email && account.email !== account.displayName && (
            <span className="account-panel-email">{account.email}</span>
          )}
        </div>
        <div className="account-panel-divider"></div>
        <a href="/account" aria-current={boot.nav === "account" ? "page" : undefined} className="account-panel-item">
          <Icon name="key" />
          <span>Tài khoản và mật khẩu</span>
        </a>
        {boot.tour && (
          <button type="button" id="tour-replay" className="account-panel-item" onClick={replayTour}>
            <Icon name="info" />
            <span>Xem hướng dẫn</span>
          </button>
        )}
        <button
          type="button"
          id="theme-toggle"
          className="account-panel-item theme-toggle-btn"
          aria-pressed={theme === "dark"}
          onClick={toggleTheme}
        >
          <Icon name="moon" />
          <span id="theme-toggle-label">Giao diện tối</span>
          <span className="toggle-switch" aria-hidden="true">
            <span className="toggle-thumb"></span>
          </span>
        </button>
        <div className="account-panel-divider"></div>
        <button type="button" id="logout-link" className="account-panel-item logout-btn" onClick={() => void logout()}>
          <Icon name="logout" />
          <span>Đăng xuất</span>
        </button>
      </div>
    </details>
  );
}

/** The section of the product page in view: the last one whose top passed a third of the window. */
function useSectionInView(active: boolean): string | null {
  const [current, setCurrent] = useState<string | null>(null);
  useEffect(() => {
    if (!active) return;
    let queued = false;
    const look = () => {
      queued = false;
      const line = window.innerHeight / 3;
      let found: string | null = null;
      for (const { section } of GUEST_SECTIONS) {
        const el = document.getElementById(section);
        if (el && el.getBoundingClientRect().top <= line) found = section;
      }
      setCurrent(found);
    };
    const onScroll = () => {
      if (queued) return;
      queued = true;
      requestAnimationFrame(look);
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    look();
    return () => window.removeEventListener("scroll", onScroll);
  }, [active]);
  return current;
}

function GuestHeader({ nav }: { nav: string }) {
  const theme = useTheme();
  // On the product page the header's tabs are its sections: the one in view is current.
  const inView = useSectionInView(nav === "home");
  return (
    <header className="site-header">
      <div className="header-inner">
        {/* The product page has no tab of its own: the logo says "you are here". */}
        <Brand href="/" current={nav === "submit" || nav === "home"} />
        <nav className="site-nav" aria-label="Điều hướng chính">
          {GUEST_SECTIONS.map((s) => (
            <a
              key={s.section}
              href={s.href}
              data-section={s.section}
              aria-current={nav === "home" && inView === s.section ? "location" : undefined}
            >
              <span>{s.label}</span>
            </a>
          ))}
          <a href="/bands" aria-current={nav === "bands" ? "page" : undefined}>
            <span>Khung CEFR</span>
          </a>
        </nav>
        <div className="header-actions">
          {nav !== "login" && (
            <a className="header-button primary" href="/login">
              <span>Đăng nhập</span>
            </a>
          )}
          <button
            type="button"
            className="header-button theme-toggle-btn"
            id="theme-toggle"
            aria-pressed={theme === "dark"}
            title="Chuyển đổi giao diện sáng/tối"
            onClick={toggleTheme}
          >
            <Icon name="moon" className="icon theme-dark" />
            <Icon name="sun" className="icon theme-light" />
            {/* The label names what the button does: "Giao diện tối" on a light page. */}
            <span id="theme-toggle-label">{theme === "dark" ? "Giao diện sáng" : "Giao diện tối"}</span>
          </button>
        </div>
      </div>
    </header>
  );
}

// ---------------------------------------------------------------- notices

export function Notices({ boot }: { boot: Boot }) {
  const account = boot.account;
  if (!account) return null;
  return (
    <>
      {/* D071: an account made before sign-in by email is asked, everywhere, to add one. */}
      {!account.email && (
        <div className="notice notice-info contact-missing" id="contact-missing" role="status">
          Tài khoản của bạn chưa có email. <a href="/account#contact">Thêm email và họ tên</a> để đăng nhập bằng
          email hoặc Google
          {boot.role === "student" && ", và để giảng viên lớp bạn biết bài nào của bạn"}.
        </div>
      )}
      {boot.meteringNotice && <MeteringNotice />}
    </>
  );
}

const METERING_KEY = "su-metering-notice-v1";

/** D099: once per browser, a word that runs are counted and how many are free. */
function MeteringNotice() {
  const [text, setText] = useState<string | null>(null);
  const [gone, setGone] = useState(false);
  useEffect(() => {
    let seen: string | null;
    try {
      seen = localStorage.getItem(METERING_KEY);
    } catch {
      seen = "unavailable"; // no storage: never nag on every page
    }
    if (seen || location.pathname.startsWith("/credits")) return;
    fetch("/api/v1/me/credits", { credentials: "same-origin" })
      .then((r) => (r.ok ? r.json() : null))
      .then((d: { metering?: boolean; free_runs_left?: number; free_locked?: boolean } | null) => {
        if (!d?.metering) return;
        const free = Number(d.free_runs_left).toLocaleString("vi-VN", { maximumFractionDigits: 1 });
        setText(
          d.free_locked
            ? "Xác minh email ở trang Tài khoản để nhận lượt miễn phí mỗi tháng."
            : `Tháng này bạn còn ${free} lượt.`,
        );
      })
      .catch(() => {});
  }, []);
  if (gone) return null;
  const ok = () => {
    try {
      localStorage.setItem(METERING_KEY, "seen");
    } catch {
      /* hidden for this page only */
    }
    setGone(true);
  };
  return (
    <div className="metering-notice" id="metering-notice" role="status" hidden={text === null}>
      <Icon name="star" />
      <p>
        Mỗi tháng có lượt miễn phí để chấm bài nói. <b id="metering-free">{text}</b>
      </p>
      <a className="button small secondary" href="/credits">
        Xem lượt
      </a>
      <button type="button" className="small" id="metering-ok" onClick={ok}>
        Đã hiểu
      </button>
    </div>
  );
}

// ---------------------------------------------------------------- bottom

export function Bottom({ boot }: { boot: Boot }) {
  return (
    <>
      {boot.account && boot.role === "student" && (
        <nav className="app-tabbar rm-tabbar" aria-label="Điều hướng di động">
          {TABBAR.map((item) => {
            const here = item.here.includes(boot.nav);
            return (
              <a key={item.href} href={item.href} className={here ? "on" : undefined} aria-current={here ? "page" : undefined}>
                <Icon name={item.icon} />
                <span>{item.label}</span>
              </a>
            );
          })}
        </nav>
      )}
      {!boot.account && <Footer />}
      {/* Toasts are announced politely: the outcome is heard without the focus moving. */}
      <div className="toast-region" id="toast-region" role="status" aria-live="polite" aria-atomic="false"></div>
      {/* During the usability test the tour would cover the task panel: it opens only on request. */}
      {boot.tour && (
        // Not over a usability test, nor over its start page.
        <Tour owner={boot.account!.id} auto={!boot.usability && location.pathname !== "/usability"} />
      )}
      {boot.usability && <UsabilityPanel />}
    </>
  );
}

function Footer() {
  return (
    <footer className="site-footer">
      <div className="footer-wrap footer-inner">
        <div className="footer-grid">
          <div className="footer-col footer-col-brand">
            <Brand href="/" className="brand footer-brand" />
            <p className="footer-desc">
              SpeakUp hỗ trợ luyện phát âm, cải thiện độ trôi chảy và theo dõi năng lực nói tiếng Anh dựa trên khung
              CEFR A1–C2.
            </p>
          </div>
          <div className="footer-col">
            <h4 className="footer-col-title">Luyện tập &amp; Tính năng</h4>
            <ul className="footer-nav-list">
              <li>
                <a href="/signup">
                  <span>Đăng ký luyện nói</span>
                </a>
              </li>
              <li>
                <a href="/bands">
                  <span>Thang điểm CEFR (A1–C2)</span>
                </a>
              </li>
              <li>
                <a href="/#how-it-works">
                  <span>Quy trình đánh giá</span>
                </a>
              </li>
            </ul>
          </div>
          <div className="footer-col">
            <h4 className="footer-col-title">Học thuật &amp; Đào tạo</h4>
            <ul className="footer-nav-list">
              <li>
                <a href="/#for-teachers">
                  <span>Cổng quản lý giảng viên</span>
                </a>
              </li>
              <li>
                <a href="/#principles">
                  <span>Nguyên tắc chấm &amp; AI rubric</span>
                </a>
              </li>
              <li>
                <a href="/#faq">
                  <span>Câu hỏi thường gặp (FAQ)</span>
                </a>
              </li>
              <li>
                <a href="/login">
                  <span>Đăng nhập</span>
                </a>
              </li>
            </ul>
          </div>
          <div className="footer-col footer-col-card">
            <div className="footer-academic-card">
              <div className="academic-card-head">
                <Icon name="shield" className="academic-icon" />
                <h4 className="academic-card-title">Minh bạch trong đánh giá</h4>
              </div>
              <div className="academic-card-body">
                <p className="academic-privacy-note">
                  <Icon name="lock" />
                  <span>Dữ liệu bản ghi là dữ liệu cá nhân, chỉ người nộp và giảng viên phụ trách xem được.</span>
                </p>
              </div>
              <div className="academic-card-foot">
                <a href="/#principles" className="academic-learn-more">
                  <span>Tìm hiểu nguyên tắc đánh giá</span>
                  <Icon name="arrow-right" />
                </a>
              </div>
            </div>
          </div>
        </div>
        <div className="footer-sub">
          <div className="footer-sub-left">
            <span className="footer-copy">© 2026 SpeakUp</span>
          </div>
          <div className="footer-sub-right">
            <a href="/#principles" className="footer-sublink">
              Chính sách học thuật
            </a>
            <span className="footer-sub-sep" aria-hidden="true">
              •
            </span>
            <a href="/bands" className="footer-sublink">
              Khung năng lực
            </a>
            <span className="footer-sub-sep" aria-hidden="true">
              •
            </span>
            <a href="#main" className="footer-sublink back-to-top" aria-label="Cuộn về đầu trang">
              <Icon name="arrow-up" />
              <span>Về đầu trang</span>
            </a>
          </div>
        </div>
      </div>
    </footer>
  );
}
