/** Which rows of a list are on screen, and the way to the page before and after. */
export function Pager({
  label,
  page,
  pageSize,
  shown,
  total,
  onPage,
}: {
  /** The list this pager moves, for a screen reader: "Trang danh sách đơn". */
  label: string;
  /** The page on screen, counted from 0. */
  page: number;
  pageSize: number;
  /** Rows on this page. */
  shown: number;
  /** Rows on every page together. */
  total: number;
  onPage: (page: number) => void;
}) {
  const pages = Math.max(1, Math.ceil(total / pageSize));
  if (pages <= 1) return null;
  return (
    <nav className="adm-pager" aria-label={label}>
      <span className="muted">
        {page * pageSize + 1}–{page * pageSize + shown} trong {total}
      </span>
      <button type="button" className="secondary small" disabled={page === 0} onClick={() => onPage(page - 1)}>
        Trang trước
      </button>
      <span className="adm-pager-at">
        Trang {page + 1}/{pages}
      </span>
      <button type="button" className="secondary small" disabled={page >= pages - 1} onClick={() => onPage(page + 1)}>
        Trang sau
      </button>
    </nav>
  );
}
