import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { Icon } from "./Icon";

export interface MenuItem {
  key: string;
  icon: string;
  label: string;
  danger?: boolean;
  /** Draws a rule above the item: destructive actions stand apart. */
  apart?: boolean;
  onSelect: () => void;
}

/**
 * A row's action menu. It floats (position: fixed) and is rendered at the screen's
 * body through a portal: a table's scroll box cannot clip it, and the sticky action
 * column of the rows below (its own stacking context) cannot paint over it. It opens
 * below its button or above when the button is low, and closes on Esc, a click
 * elsewhere, a resize or a real scroll of the page.
 */
export function Menu({ label, items, trigger }: { label: string; items: MenuItem[]; trigger?: ReactNode }) {
  const [open, setOpen] = useState(false);
  const [pos, setPos] = useState<{ top: number; left: number } | null>(null);
  const button = useRef<HTMLButtonElement>(null);
  const list = useRef<HTMLDivElement>(null);

  useLayoutEffect(() => {
    if (!open || !button.current || !list.current) return;
    const r = button.current.getBoundingClientRect();
    const h = list.current.offsetHeight;
    const w = list.current.offsetWidth;
    const below = r.bottom + 6 + h < window.innerHeight;
    setPos({
      top: below ? r.bottom + 6 : Math.max(8, r.top - h - 6),
      left: Math.max(8, Math.min(r.right, window.innerWidth - 8) - w),
    });
    list.current.querySelector<HTMLButtonElement>("button")?.focus({ preventScroll: true });
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const startY = window.scrollY;
    const close = () => setOpen(false);
    const onDown = (e: MouseEvent) => {
      const t = e.target as Node;
      if (!list.current?.contains(t) && !button.current?.contains(t)) close();
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        close();
        button.current?.focus();
      }
    };
    // A tap on a phone can nudge the page: only a scroll past a few pixels closes it.
    const onScroll = () => Math.abs(window.scrollY - startY) > 40 && close();
    document.addEventListener("mousedown", onDown);
    document.addEventListener("keydown", onKey);
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", close);
    return () => {
      document.removeEventListener("mousedown", onDown);
      document.removeEventListener("keydown", onKey);
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", close);
    };
  }, [open]);

  return (
    <div className="adm-menu">
      <button
        ref={button}
        type="button"
        className="secondary icon-only adm-menu-button"
        aria-label={label}
        aria-haspopup="menu"
        aria-expanded={open}
        onClick={() => {
          setPos(null);
          setOpen((v) => !v);
        }}
      >
        {trigger ?? <Icon name="more" />}
      </button>
      {open &&
        createPortal(
        <div
          ref={list}
          className="adm-menu-list"
          role="menu"
          style={pos ? { top: pos.top, left: pos.left } : { visibility: "hidden", top: 0, left: 0 }}
        >
          {items.map((it) => (
            <div key={it.key} role="none">
              {it.apart && <hr className="adm-menu-rule" />}
              <button
                type="button"
                role="menuitem"
                className={`adm-menu-item${it.danger ? " danger" : ""}`}
                onClick={() => {
                  setOpen(false);
                  it.onSelect();
                }}
              >
                <Icon name={it.icon} />
                <span>{it.label}</span>
              </button>
            </div>
          ))}
        </div>,
          document.body,
        )}
    </div>
  );
}
