// Hand-drawn SVG, no chart library: the page needs exactly one line chart, and a
// charting library would weigh more than the rest of the interface. The y axis
// always spans the whole 1-6 scale instead of shrinking to the data -- shrinking
// the axis is the easiest way to turn a 0.2-point wobble into a mountain. D078:
// the right edge names the bands, a dashed line is the border between two.
import type { Progress } from "../types";

const Y_MIN = 1;
const Y_MAX = 6;
const BANDS = ["A1", "A2", "B1", "B2", "C1", "C2"];
const EDGES = ["A1_A2", "A2_B1", "B1_B2", "B2_C1", "C1_C2"];
const PLACE = { low: "đầu", mid: "giữa", high: "cuối" } as const;

const two = (n: number) => String(n).padStart(2, "0");

/** "05/12 14:03" */
export function shortDate(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso || "—";
  return `${two(d.getDate())}/${two(d.getMonth() + 1)} ${two(d.getHours())}:${two(d.getMinutes())}`;
}

/** "05/12/2026" */
export function dayOf(iso: string | null | undefined): string {
  const d = new Date(iso ?? "");
  if (Number.isNaN(d.getTime())) return iso || "—";
  return `${two(d.getDate())}/${two(d.getMonth() + 1)}/${d.getFullYear()}`;
}

/** "đầu", "giữa", "cuối": the third of the band a result sits in (D078). */
export const placeOf = (r: { band_position?: { part: keyof typeof PLACE } | null }): string =>
  r.band_position ? ` ${PLACE[r.band_position.part]}` : "";

type Row = Progress["results"][number];

/** "3.62 · B1 cuối" */
const bandLabel = (r: Row): string =>
  `${r.overall_score == null ? "" : `${r.overall_score.toFixed(2)} · `}${r.overall_band || "—"}${placeOf(r)}`;

export function TrendChart({ rows, limits }: { rows: Row[]; limits: Record<string, number> }) {
  // A phone draws a narrower picture, so the scale does not squash it flat (SCRUM-156).
  const W = window.innerWidth <= 900 ? 360 : 720;
  const H = 240;
  const PAD_L = 34;
  const PAD_R = 30;
  const PAD_T = 14;
  const PAD_B = 28;
  const innerW = W - PAD_L - PAD_R;
  const innerH = H - PAD_T - PAD_B;
  const x = (i: number) => PAD_L + (rows.length === 1 ? innerW / 2 : (i / (rows.length - 1)) * innerW);
  const y = (v: number) => PAD_T + innerH - ((v - Y_MIN) / (Y_MAX - Y_MIN)) * innerH;
  const edges = [Y_MIN, ...EDGES.map((k, i) => Number(limits[k] ?? i + 1.75)), Y_MAX];
  const path = rows.map((r, i) => `${i ? "L" : "M"}${x(i).toFixed(1)},${y(r.overall_score).toFixed(1)}`).join(" ");
  const first = rows[0];
  const last = rows[rows.length - 1];
  if (!first || !last) return null;
  return (
    <svg
      className="trend-chart"
      viewBox={`0 0 ${W} ${H}`}
      role="img"
      aria-label={`Biểu đồ điểm ${rows.length} bài nói theo thời gian, thang 1 đến 6, band A1 đến C2. Bài gần nhất ${bandLabel(last)}.`}
    >
      {[1, 2, 3, 4, 5, 6].map((v) => (
        <g key={`y${v}`}>
          <line className="grid" x1={PAD_L} y1={y(v)} x2={W - PAD_R} y2={y(v)} />
          <text className="axis-label" x="4" y={y(v) + 4}>
            {v}
          </text>
        </g>
      ))}
      {BANDS.map((b, i) => (
        <g key={b}>
          {i > 0 && (
            <line
              className="grid band-edge"
              x1={PAD_L}
              y1={y(edges[i]!).toFixed(1)}
              x2={W - PAD_R}
              y2={y(edges[i]!).toFixed(1)}
            />
          )}
          <text className="axis-label" x={W - 4} textAnchor="end" y={(y((edges[i]! + edges[i + 1]!) / 2) + 4).toFixed(1)}>
            {b}
          </text>
        </g>
      ))}
      <path className="line" d={path} />
      {rows.map((r, i) => (
        <circle
          key={r.response_id}
          className={`dot${r.teacher_verified ? " verified" : ""}`}
          cx={x(i).toFixed(1)}
          cy={y(r.overall_score).toFixed(1)}
          r="4.5"
        >
          <title>{`${shortDate(r.created_at)} · ${bandLabel(r)}`}</title>
        </circle>
      ))}
      {/* The two ends of the time axis: every date would pile up once there are twenty. */}
      <text className="axis-label" x={PAD_L} y={H - 8}>
        {shortDate(first.created_at)}
      </text>
      <text className="axis-label" x={W - PAD_R} y={H - 8} textAnchor="end">
        {shortDate(last.created_at)}
      </text>
    </svg>
  );
}
