import { useId, useState } from "react";
import { GRANULARITY_NAMES, PRESETS, lastDays, rangeProblem, type Granularity, type Range } from "./range";

export interface RangeValue extends Range {
  granularity: Granularity;
}

interface Props {
  value: RangeValue;
  onChange: (next: RangeValue) => void;
}

/**
 * Ngày / Tuần / Tháng, a preset (7, 30, 90 ngày) or two dates of the teacher's own.
 * A custom range is applied only when it can be drawn: the problem is said under the
 * fields and the chart keeps the last good range, instead of failing on the server.
 */
export function RangeFilter({ value, onChange }: Props) {
  const id = useId();
  const [draft, setDraft] = useState<Range>({ from: value.from, to: value.to });
  const [problem, setProblem] = useState<string | null>(null);

  const apply = (r: Range) => {
    setDraft(r);
    const bad = rangeProblem(r);
    setProblem(bad);
    if (!bad) onChange({ ...value, ...r });
  };
  const preset = PRESETS.find((p) => {
    const r = lastDays(p.days);
    return r.from === value.from && r.to === value.to;
  });

  return (
    <div className="range-bar">
      <fieldset>
        <legend>Gộp theo</legend>
        <div className="range-seg">
          {(Object.keys(GRANULARITY_NAMES) as Granularity[]).map((g) => (
            <button key={g} type="button" className="secondary" aria-pressed={value.granularity === g} onClick={() => onChange({ ...value, granularity: g })}>
              {GRANULARITY_NAMES[g]}
            </button>
          ))}
        </div>
      </fieldset>
      <fieldset>
        <legend>Khoảng thời gian</legend>
        <div className="range-seg">
          {PRESETS.map((p) => (
            <button key={p.days} type="button" className="secondary" aria-pressed={preset?.days === p.days} onClick={() => apply(lastDays(p.days))}>
              {p.label}
            </button>
          ))}
        </div>
      </fieldset>
      <div className="range-dates">
        <div>
          <label htmlFor={`${id}-from`}>Từ ngày</label>
          <input id={`${id}-from`} type="date" value={draft.from} onChange={(e) => apply({ ...draft, from: e.target.value })} />
        </div>
        <div>
          <label htmlFor={`${id}-to`}>Đến ngày</label>
          <input id={`${id}-to`} type="date" value={draft.to} onChange={(e) => apply({ ...draft, to: e.target.value })} />
        </div>
      </div>
      {problem && (
        <p className="error" role="alert">
          {problem}
        </p>
      )}
    </div>
  );
}
