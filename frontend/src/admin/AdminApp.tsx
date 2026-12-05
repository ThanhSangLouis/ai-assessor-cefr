import { useEffect, useRef, useState, type KeyboardEvent, type ReactNode } from "react";
import { Icon } from "../ui/Icon";
import { AccountsTab } from "./accounts/AccountsTab";
import { CoachTab } from "./coach/CoachTab";
import { ConfigTab } from "./config/ConfigTab";
import { EraseTab } from "./data/EraseTab";
import { ModelsTab } from "./models/ModelsTab";
import { NavContext, type AdminNav, type TabKey } from "./nav";
import { healthProblems, OpsTab, useHealth } from "./ops/OpsTab";
import { OrdersTab } from "./orders/OrdersTab";
import { pathOf, tabFromLocation } from "./routes";

interface Tab {
  key: TabKey;
  label: string;
  icon: string;
  /** Tabs are read as three groups: watch, set up, and the one that cannot be undone. */
  group: "watch" | "setup" | "danger";
  render: () => ReactNode;
}

const TABS: Tab[] = [
  { key: "overview", label: "Tổng quan", icon: "chart", group: "watch", render: () => <OpsTab /> },
  { key: "accounts", label: "Tài khoản", icon: "users", group: "watch", render: () => <AccountsTab /> },
  { key: "orders", label: "Đơn hàng", icon: "clipboard", group: "watch", render: () => <OrdersTab /> },
  { key: "ai", label: "AI viết lại", icon: "sparkle", group: "watch", render: () => <CoachTab /> },
  { key: "models", label: "Mô hình", icon: "layers", group: "setup", render: () => <ModelsTab /> },
  { key: "config", label: "Cấu hình", icon: "scale", group: "setup", render: () => <ConfigTab /> },
  { key: "erasure", label: "Xoá dữ liệu", icon: "trash", group: "danger", render: () => <EraseTab /> },
];

// The open tab lives in the address (/admin/config), so a reload, a bookmark or a
// shared link lands on it, and the back button steps through the tabs opened.
const here = (): TabKey => tabFromLocation(window.location.pathname, window.location.hash).tab;

/**
 * The administration screen (FR-08, FR-32, FR-34..36, NFR-11, D115): seven tabs on
 * one page. A tab is mounted the first time it is opened, so its requests fire only
 * when someone looks, and it stays mounted after: slips, filters and half-typed
 * forms survive a trip to another tab.
 */
export function AdminApp() {
  const [tab, setTab] = useState<TabKey>(here);
  const [visited, setVisited] = useState<Set<TabKey>>(() => new Set([here()]));
  const [eraseEmail, setEraseEmail] = useState("");
  const buttons = useRef<Record<string, HTMLButtonElement | null>>({});

  // No useCallback / useMemo here: React Compiler memoises `open` and `nav`.
  const show = (key: TabKey) => {
    setTab(key);
    setVisited((v) => (v.has(key) ? v : new Set(v).add(key)));
  };
  // Opening a tab adds an entry to the history, as following a link would.
  const open = (key: TabKey) => {
    if (window.location.pathname !== pathOf(key)) history.pushState(null, "", pathOf(key));
    show(key);
  };

  useEffect(() => {
    // Back, forward and a typed #hash follow the address. An old /admin#config link
    // (on load, or typed while already on /admin) is rewritten to the tab's own address.
    const follow = () => {
      const { tab: key, legacy } = tabFromLocation(window.location.pathname, window.location.hash);
      if (legacy) history.replaceState(null, "", pathOf(key));
      setTab(key);
      setVisited((v) => (v.has(key) ? v : new Set(v).add(key)));
    };
    const { legacy } = tabFromLocation(window.location.pathname, window.location.hash);
    if (legacy) history.replaceState(null, "", pathOf(here()));
    window.addEventListener("popstate", follow);
    window.addEventListener("hashchange", follow);
    return () => {
      window.removeEventListener("popstate", follow);
      window.removeEventListener("hashchange", follow);
    };
  }, []);

  const nav: AdminNav = {
    open,
    eraseEmail,
    eraseFor: (email) => {
      setEraseEmail(email);
      open("erasure");
    },
  };

  // Arrow keys, Home and End move between tabs, as the ARIA tabs pattern expects.
  const onKey = (e: KeyboardEvent, i: number) => {
    const n = TABS.length;
    const to = e.key === "ArrowRight" ? (i + 1) % n : e.key === "ArrowLeft" ? (i - 1 + n) % n : e.key === "Home" ? 0 : e.key === "End" ? n - 1 : -1;
    if (to < 0) return;
    e.preventDefault();
    const next = TABS[to]!;
    open(next.key);
    buttons.current[next.key]?.focus();
  };

  return (
    <NavContext value={nav}>
      <header className="adm-head">
        <div>
          <h1>Quản trị</h1>
          <p className="muted">Tài khoản, giá lượt, mô hình chấm và vận hành của SpeakUp.</p>
        </div>
        <HealthPill onOpen={() => open("overview")} />
      </header>

      <div className="adm-tabs" role="tablist" aria-label="Khu vực quản trị">
        {TABS.map((t, i) => [
          // A thin rule between groups; decorative, the tabs stay one row for the keyboard.
          i > 0 && TABS[i - 1]!.group !== t.group && <span key={`sep-${t.key}`} className="adm-tab-sep" aria-hidden="true" />,
          <button
            key={t.key}
            ref={(el) => {
              buttons.current[t.key] = el;
            }}
            id={`tab-${t.key}`}
            type="button"
            role="tab"
            aria-selected={tab === t.key}
            aria-controls={`panel-${t.key}`}
            tabIndex={tab === t.key ? 0 : -1}
            className={[tab === t.key ? "chosen" : "", t.group === "danger" ? "danger" : ""].join(" ").trim() || undefined}
            onClick={() => open(t.key)}
            onKeyDown={(e) => onKey(e, i)}
          >
            <Icon name={t.icon} />
            <span>{t.label}</span>
          </button>,
        ])}
      </div>

      {TABS.map((t) => (
        <section key={t.key} id={`panel-${t.key}`} role="tabpanel" aria-labelledby={`tab-${t.key}`} tabIndex={0} hidden={tab !== t.key} className="adm-panel">
          {visited.has(t.key) && t.render()}
        </section>
      ))}
    </NavContext>
  );
}

/** The system's state at a glance, in the header of every tab; a click opens Operations. */
function HealthPill({ onOpen }: { onOpen: () => void }) {
  const q = useHealth();
  if (!q.data) return null;
  const problems = healthProblems(q.data);
  return (
    <button type="button" className={`adm-health${problems.length ? " bad" : ""}`} onClick={onOpen} title={problems.join(" ") || undefined}>
      <Icon name={problems.length ? "alert" : "check-circle"} />
      <span>{problems.length ? `${problems.length} việc cần xử lý` : "Hệ thống ổn định"}</span>
    </button>
  );
}
