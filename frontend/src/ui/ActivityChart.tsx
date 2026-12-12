import { int } from "../lib/format";
import type { Granularity } from "./range";

export interface Series<K extends string> {
  key: K;
  label: string;
}

type Row<K extends string> = { start: string } & Record<K, number>;

/** "02/12" for a day, "Tuần 30/11" for a week starting then, "12/2026" for a month. */
export function bucketLabel(start: string, granularity: Granularity): string {
  const d = `${start.slice(8, 10)}/${start.slice(5, 7)}`;
  if (granularity === "month") return `${start.slice(5, 7)}/${start.slice(0, 4)}`;
  return granularity === "week" ? `Tuần ${d}` : d;
}

interface Props<K extends string> {
  rows: readonly Row<K>[];
  series: readonly Series<K>[];
  granularity: Granularity;
  /** What the chart counts, for the screen reader and the legend ("lượt"). */
  unit: string;
  label: string;
}

/**
 * Grouped bars, one group per day / week / month, one bar per series. Counts only: whole
 * numbers of "lượt", never a money figure. The numbers are also in the table beside it,
 * so the picture is an aid, not the only way to read them.
 */
export function ActivityChart<K extends string>({ rows, series, granularity, unit, label }: Props<K>) {
  const W = 720, H = 220, L = 40, R = 8, T = 12, B = 26;
  const peak = Math.max(1, ...rows.flatMap((r) => series.map((s) => r[s.key])));
  const unitStep = peak > 200 ? 100 : peak > 40 ? 20 : peak > 8 ? 5 : 1;
  const top = Math.ceil(peak / unitStep) * unitStep;
  const y = (v: number) => T + (H - T - B) * (1 - v / top);
  const group = (W - L - R) / Math.max(1, rows.length);
  const bw = Math.max(2, (group * 0.8) / series.length);
  // About eight labels along the axis, whatever the number of buckets.
  const every = Math.max(1, Math.ceil(rows.length / 8));

  return (
    <>
      <svg className="act-chart" viewBox={`0 0 ${W} ${H}`} role="img" aria-label={`${label}: số ${unit} theo ${granularity === "day" ? "ngày" : granularity === "week" ? "tuần" : "tháng"}, chi tiết ở bảng bên dưới.`}>
        {[0, top / 2, top].map((v) => (
          <g key={v}>
            <line className="grid" x1={L} x2={W - R} y1={y(v)} y2={y(v)} />
            <text className="axis" x={L - 6} y={y(v) + 4} textAnchor="end">
              {int(v)}
            </text>
          </g>
        ))}
        {rows.map((r, i) => {
          const x0 = L + group * i + (group - bw * series.length) / 2;
          return (
            <g key={r.start}>
              <title>{`${bucketLabel(r.start, granularity)}: ${series.map((s) => `${int(r[s.key])} ${s.label.toLowerCase()}`).join(", ")}`}</title>
              {series.map((s, k) => (
                <rect key={s.key} className={`k${k}`} x={x0 + bw * k} y={y(r[s.key])} width={bw} height={Math.max(0, y(0) - y(r[s.key]))} rx={1.5} />
              ))}
              {i % every === 0 && (
                <text className="axis" x={x0 + (bw * series.length) / 2} y={H - 8} textAnchor="middle">
                  {bucketLabel(r.start, granularity)}
                </text>
              )}
            </g>
          );
        })}
      </svg>
      <div className="act-legend">
        {series.map((s, k) => (
          <span key={s.key}>
            <i className={`k${k}`} />
            {s.label} ({unit})
          </span>
        ))}
      </div>
    </>
  );
}
