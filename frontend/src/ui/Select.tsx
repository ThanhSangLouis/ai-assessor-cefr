import { useEffect, useId, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Icon } from "./Icon";

export interface SelectOption<T extends string> {
  value: T;
  label: string;
  /** A figure shown at the right of the option, e.g. how many rows it keeps. */
  count?: number;
}

/**
 * A single choice from a short list, drawn in the admin's own look instead of the
 * browser's native menu. The listbox is portalled to <body> like Menu, so a card's
 * overflow never clips it; inside a modal <dialog> it goes into that dialog instead,
 * since the rest of the page sits under the dialog's top layer and is inert. Keyboard: Enter, Space or the arrows open it; the arrows,
 * Home and End move; Enter picks; Esc or Tab closes (ARIA listbox pattern).
 */
export function Select<T extends string>({
  label,
  value,
  options,
  onChange,
  placeholder,
  disabled = false,
  className = "",
}: {
  /** The control's name for a screen reader; shown muted before the value. */
  label: string;
  value: T;
  options: SelectOption<T>[];
  onChange: (v: T) => void;
  /** Shown when no option has `value`, e.g. an action menu with no current pick. */
  placeholder?: string;
  disabled?: boolean;
  className?: string;
}) {
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const [pos, setPos] = useState<{ top: number; left: number; width: number } | null>(null);
  const [host, setHost] = useState<HTMLElement | null>(null);
  const button = useRef<HTMLButtonElement>(null);
  const list = useRef<HTMLUListElement>(null);
  const id = useId();
  const current = options.find((o) => o.value === value);

  const show = () => {
    setPos(null);
    setHost(button.current?.closest("dialog") ?? document.body);
    setActive(Math.max(0, options.findIndex((o) => o.value === value)));
    setOpen(true);
  };
  const close = (refocus = true) => {
    setOpen(false);
    if (refocus) button.current?.focus();
  };
  const pick = (i: number) => {
    const o = options[i];
    close();
    if (o && o.value !== value) onChange(o.value);
  };

  useLayoutEffect(() => {
    if (!open || !button.current || !list.current) return;
    const r = button.current.getBoundingClientRect();
    const h = list.current.offsetHeight;
    const width = Math.max(r.width, list.current.offsetWidth);
    const below = r.bottom + 6 + h < window.innerHeight;
    setPos({
      top: below ? r.bottom + 6 : Math.max(8, r.top - h - 6),
      left: Math.max(8, Math.min(r.left, window.innerWidth - 8 - width)),
      width: r.width,
    });
    list.current.focus({ preventScroll: true });
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const startY = window.scrollY;
    const onDown = (e: MouseEvent) => {
      const t = e.target as Node;
      if (!list.current?.contains(t) && !button.current?.contains(t)) close(false);
    };
    const onScroll = () => Math.abs(window.scrollY - startY) > 40 && close(false);
    const onResize = () => close(false);
    document.addEventListener("mousedown", onDown);
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onResize);
    return () => {
      document.removeEventListener("mousedown", onDown);
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onResize);
    };
  }, [open]);

  function onListKey(e: React.KeyboardEvent) {
    const last = options.length - 1;
    const moves: Record<string, number> = { ArrowDown: Math.min(last, active + 1), ArrowUp: Math.max(0, active - 1), Home: 0, End: last };
    if (e.key in moves) {
      e.preventDefault();
      setActive(moves[e.key]!);
    } else if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      pick(active);
    } else if (e.key === "Escape") {
      e.preventDefault();
      close();
    } else if (e.key === "Tab") {
      close(false);
    }
  }

  return (
    <div className={`adm-select ${className}`.trim()}>
      <button
        ref={button}
        type="button"
        className="adm-select-button"
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={open ? `${id}-list` : undefined}
        aria-label={`${label}: ${current?.label ?? placeholder ?? ""}`}
        disabled={disabled}
        onClick={() => (open ? close() : show())}
        onKeyDown={(e) => {
          if (!open && (e.key === "ArrowDown" || e.key === "ArrowUp")) {
            e.preventDefault();
            show();
          }
        }}
      >
        <span className={current ? "adm-select-value" : "adm-select-value placeholder"}>{current?.label ?? placeholder}</span>
        <Icon name="chevron-down" className="icon adm-select-caret" />
      </button>
      {open &&
        host &&
        createPortal(
          <ul
            ref={list}
            id={`${id}-list`}
            className="adm-select-list"
            role="listbox"
            tabIndex={-1}
            aria-label={label}
            aria-activedescendant={`${id}-o${active}`}
            onKeyDown={onListKey}
            style={pos ? { top: pos.top, left: pos.left, minWidth: pos.width } : { visibility: "hidden", top: 0, left: 0 }}
          >
            {options.map((o, i) => (
              <li
                key={o.value || "all"}
                id={`${id}-o${i}`}
                role="option"
                aria-selected={o.value === value}
                className={i === active ? "active" : undefined}
                onMouseEnter={() => setActive(i)}
                onClick={() => pick(i)}
              >
                <span>{o.label}</span>
                {o.count !== undefined && <span className="adm-select-n">{o.count}</span>}
                <Icon name="check" className="icon adm-select-tick" />
              </li>
            ))}
          </ul>,
          host,
        )}
    </div>
  );
}
