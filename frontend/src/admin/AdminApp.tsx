import { useEffect, useRef, useState, type ReactNode } from "react";
import { AccountsTab } from "./accounts/AccountsTab";
import { CoachTab } from "./coach/CoachTab";
import { ConfigTab } from "./config/ConfigTab";
import { ModelsTab } from "./models/ModelsTab";
import { TAB_NAMES, type TabKey } from "./nav";
import { OpsTab } from "./ops/OpsTab";
import { OrdersTab } from "./orders/OrdersTab";
import { pathOf, TAB_KEYS, tabFromLocation } from "./routes";
import { UsabilityTab } from "./usability/UsabilityTab";

const RENDER: Record<TabKey, () => ReactNode> = {
  overview: () => <OpsTab />,
  accounts: () => <AccountsTab />,
  orders: () => <OrdersTab />,
  ai: () => <CoachTab />,
  models: () => <ModelsTab />,
  config: () => <ConfigTab />,
  usability: () => <UsabilityTab />,
};

// The open area lives in the address (/admin/config), so a reload, a bookmark or a
// shared link lands on it, and the back button steps through the areas opened.
const here = (): TabKey => tabFromLocation(window.location.pathname, window.location.hash).tab;

/** The sidebar's links to the admin areas, drawn by shell/Shell.tsx. */
const railLinks = (): HTMLAnchorElement[] => [...document.querySelectorAll<HTMLAnchorElement>("a[data-admin-tab]")];

/**
 * The administration screen (FR-08, FR-32, FR-34..36, NFR-11, D115): six areas, each
 * an entry of the sidebar's "Quản trị" group (SCRUM-172) and a page of its own under
 * one title. The sidebar's links are followed here, without a page load: an area is
 * mounted the first time it is opened, so its requests fire only when someone looks,
 * and it stays mounted after, so slips, filters and half-typed forms survive a trip
 * to another area.
 */
export function AdminApp() {
  const [tab, setTab] = useState<TabKey>(here);
  const [visited, setVisited] = useState<Set<TabKey>>(() => new Set([here()]));
  const title = useRef<HTMLHeadingElement>(null);

  useEffect(() => {
    const show = (key: TabKey) => {
      setTab(key);
      setVisited((v) => (v.has(key) ? v : new Set(v).add(key)));
    };
    // Back, forward and a typed #hash follow the address. An old /admin#config link
    // (on load, or typed while already on /admin) is rewritten to the area's own address.
    const follow = () => {
      const { tab: key, legacy } = tabFromLocation(window.location.pathname, window.location.hash);
      if (legacy) history.replaceState(null, "", pathOf(key));
      show(key);
    };
    const { legacy } = tabFromLocation(window.location.pathname, window.location.hash);
    if (legacy) history.replaceState(null, "", pathOf(here()));
    // A plain click on a sidebar link opens the area in place and adds a history
    // entry, as following the link would; a modified click (new tab) is left alone.
    const onClick = (e: MouseEvent) => {
      if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      const key = tabFromLocation(new URL((e.currentTarget as HTMLAnchorElement).href).pathname, "").tab;
      e.preventDefault();
      if (window.location.pathname !== pathOf(key)) history.pushState(null, "", pathOf(key));
      show(key);
      // On a phone the sidebar is a drawer over the page: close it to show the area.
      if (document.body.classList.contains("drawer-open")) document.getElementById("drawer-close")?.click();
      window.scrollTo(0, 0);
      title.current?.focus({ preventScroll: true });
    };
    const links = railLinks();
    links.forEach((a) => a.addEventListener("click", onClick));
    window.addEventListener("popstate", follow);
    window.addEventListener("hashchange", follow);
    return () => {
      links.forEach((a) => a.removeEventListener("click", onClick));
      window.removeEventListener("popstate", follow);
      window.removeEventListener("hashchange", follow);
    };
  }, []);

  // The sidebar marks the open area, and the browser tab names it.
  useEffect(() => {
    railLinks().forEach((a) => {
      if (new URL(a.href).pathname === pathOf(tab)) a.setAttribute("aria-current", "page");
      else a.removeAttribute("aria-current");
    });
    document.title = `${TAB_NAMES[tab]} · Quản trị · SpeakUp`;
  }, [tab]);

  return (
    <>
      <header className="adm-head">
        <h1 ref={title} tabIndex={-1}>
          {TAB_NAMES[tab]}
        </h1>
      </header>
      {TAB_KEYS.map((key) => (
        <section key={key} id={`panel-${key}`} aria-label={TAB_NAMES[key]} hidden={tab !== key} className="adm-panel">
          {visited.has(key) && RENDER[key]()}
        </section>
      ))}
    </>
  );
}
