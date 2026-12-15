// SCRUM-212: the time filter over a student's list and the pager under it. Same
// markup and classes the old static/list_filter.js drew (styled by static/list_filter.css).
import { useId, useState } from "react";
import { Icon } from "./Icon";
import { PERIODS, periodProblem, periodRange, type DayRange, type Period } from "./period";
import { today, type Range } from "./range";

export interface PeriodValue {
  kind: Period;
  range: DayRange;
}

export const ALL_DAYS: PeriodValue = { kind: "all", range: {} };

/**
 * Tất cả, Hôm nay, Tuần này, Tháng này, or two dates of the learner's own. A custom
 * range is applied only when it can be asked for; the problem is said under the
 * fields and the list keeps the last good range.
 */
export function PeriodFilter({ value, onChange }: { value: PeriodValue; onChange: (next: PeriodValue) => void }) {
  const id = useId();
  const end = today();
  const [kind, setKind] = useState<Period>(value.kind);
  const [custom, setCustom] = useState<Range>({
    from: `${end.slice(0, 8)}01`,
    to: end,
  });
  const problem = periodProblem(kind, custom);

  const pick = (nextKind: Period, nextCustom: Range) => {
    setKind(nextKind);
    setCustom(nextCustom);
    if (!periodProblem(nextKind, nextCustom)) onChange({ kind: nextKind, range: periodRange(nextKind, nextCustom) });
  };

  return (
    <div className="lf-bar">
      <div className="lf-seg" role="group" aria-label="Lọc theo thời gian">
        {PERIODS.map((p) => (
          <button key={p.kind} type="button" aria-pressed={kind === p.kind} onClick={() => pick(p.kind, custom)}>
            {p.label}
          </button>
        ))}
      </div>
      <div className="lf-dates" hidden={kind !== "custom"}>
        <label htmlFor={`${id}-from`}>
          Từ ngày
          <input id={`${id}-from`} type="date" max={end} value={custom.from} onChange={(e) => pick("custom", { ...custom, from: e.target.value })} />
        </label>
        <label htmlFor={`${id}-to`}>
          Đến ngày
          <input id={`${id}-to`} type="date" max={end} value={custom.to} onChange={(e) => pick("custom", { ...custom, to: e.target.value })} />
        </label>
      </div>
      {problem && (
        <p className="lf-error" role="alert">
          {problem}
        </p>
      )}
    </div>
  );
}

/** "1–10 trong 37  ‹ ›", as a mail inbox pages; nothing when every row fits one page. */
export function ListPager({
  label,
  page,
  size,
  shown,
  total,
  onPage,
}: {
  label: string;
  page: number;
  size: number;
  shown: number;
  total: number;
  onPage: (page: number) => void;
}) {
  const pages = Math.max(1, Math.ceil(total / size));
  if (pages <= 1) return null;
  return (
    <nav className="lf-pager" aria-label={label}>
      <span className="lf-pager-count">
        {page * size + 1}–{page * size + shown} trong {total}
      </span>
      <button type="button" className="lf-arrow" aria-label="Trang trước" title="Trang trước" disabled={page === 0} onClick={() => onPage(page - 1)}>
        <Icon name="chevron-left" />
      </button>
      <button type="button" className="lf-arrow" aria-label="Trang sau" title="Trang sau" disabled={page >= pages - 1} onClick={() => onPage(page + 1)}>
        <Icon name="chevron-right" />
      </button>
    </nav>
  );
}
