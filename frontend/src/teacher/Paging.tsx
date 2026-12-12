import { useState } from "react";
import { Icon } from "../ui/Icon";

/** Rows per page of every table the staff screens page. */
export const PAGE_SIZE = 25;

/**
 * The page a table is on, and the rows on it. `at` is clamped, so a list that shrinks
 * (a filter typed, a row removed) never leaves the table on a page that no longer exists.
 */
export function usePaging<T>(rows: readonly T[], size: number = PAGE_SIZE) {
  const [page, setPage] = useState(0);
  const pages = Math.max(1, Math.ceil(rows.length / size));
  const at = Math.min(page, pages - 1);
  return { at, pages, setPage, from: at * size, shown: rows.slice(at * size, (at + 1) * size) };
}

interface TablePagerProps {
  at: number;
  pages: number;
  /** Rows in all, and how many are on this page, for "1–25 trong 80". */
  total: number;
  from: number;
  count: number;
  onPage: (page: number) => void;
  label: string;
}

/** "1–25 trong 80  ‹ ›" under a table (SCRUM-212); nothing at all when everything fits on one page. */
export function TablePager({ at, pages, total, from, count, onPage, label }: TablePagerProps) {
  if (pages <= 1) return null;
  return (
    <nav className="pager" aria-label={label}>
      <span className="muted">
        {from + 1}–{from + count} trong {total}
      </span>
      <button type="button" className="pager-arrow" aria-label="Trang trước" title="Trang trước" disabled={at === 0} onClick={() => onPage(at - 1)}>
        <Icon name="chevron-left" />
      </button>
      <button type="button" className="pager-arrow" aria-label="Trang sau" title="Trang sau" disabled={at >= pages - 1} onClick={() => onPage(at + 1)}>
        <Icon name="chevron-right" />
      </button>
    </nav>
  );
}
