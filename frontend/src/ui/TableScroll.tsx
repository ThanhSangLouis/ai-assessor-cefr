import type { ReactNode } from "react";

/**
 * The box a wide table scrolls in. shell/services.ts wraps every bare <table> of the page in
 * this very box (wrapTables, with a MutationObserver); that moves a node React owns, and
 * React then fails to remove it ("removeChild: not a child of this node"). A table in a
 * React screen is therefore always written inside the box, which wrapTables leaves alone.
 */
export function TableScroll({
  children,
  label = "Bảng dữ liệu, cuộn ngang để xem hết",
  className,
}: {
  children: ReactNode;
  label?: string;
  /** Extra classes for the box, e.g. a fixed height a screen wants for its table. */
  className?: string;
}) {
  return (
    <div className={className ? `table-scroll ${className}` : "table-scroll"} tabIndex={0} role="region" aria-label={label}>
      {children}
    </div>
  );
}
