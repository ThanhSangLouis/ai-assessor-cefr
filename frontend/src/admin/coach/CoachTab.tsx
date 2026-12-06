import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { api } from "../../api/client";
import type { Coach } from "../../api/types";
import { VND_PER_USD, dayMonth, int, usdAsDong, vnClock } from "../../lib/format";
import { notify } from "../../lib/shell";
import { useConfirm } from "../../ui/Confirm";
import { Icon } from "../../ui/Icon";
import { Badge, Dong, ErrorBox, Facts, Loading, Panel, Stat } from "../../ui/Panel";
import { keys } from "../queries";
import { axisTicks, bucketize, customProblem, PERIOD_NAMES, rangeFor, total, type Period, type Range, type Row } from "./history";
import { useSaveTier } from "./useSaveTier";

const PROVIDER: Record<string, string> = { gemini: "Gemini", groq: "Groq", openrouter: "OpenRouter", anthropic: "Claude", off: "Tắt" };
// Days the global cap refused someone, out of the range, from which a paid tier is worth weighing.
const CAP_SHARE_SIGNAL = 0.2;
const BUCKET_NAMES = { day: "ngày", week: "tuần", month: "tháng" } as const;

/**
 * D072, D073: the language model behind the upgraded answer. Today's use against
 * the provider's daily quota (or the paid budget) and the switch between the two;
 * then the history over the period the administrator picks. Days are the
 * provider's, because that is the day its quota counts.
 */
export function CoachTab() {
  const q = useQuery({ queryKey: keys.coach, queryFn: () => api.get("/api/v1/admin/coach") });
  const d = q.data;
  if (q.isPending) return <Panel icon="sparkle" title="Viết lại bằng AI"><Loading rows={4} /></Panel>;
  if (q.isError || !d) return <Panel icon="sparkle" title="Viết lại bằng AI"><ErrorBox error={q.error} retry={() => q.refetch()} /></Panel>;

  // Why it is off stays one hover away: the key to set in .env.
  const why = d.enabled ? undefined : d.missing_key ? `Thiếu khoá ${d.missing_key}` : "Chưa đặt AICEFR_COACH_PROVIDER";
  return (
    <>
      <Panel
        icon="sparkle"
        title="Viết lại bằng AI"
        titleId="coach-h"
        actions={
          <>
            {d.provider !== "off" && <Badge>{PROVIDER[d.provider] ?? d.provider}</Badge>}
            {d.enabled ? (
              <Badge tone="COMPLETED">Đang bật</Badge>
            ) : (
              <Badge tone="REJECTED" title={why}>
                Chưa bật
              </Badge>
            )}
          </>
        }
      >
        {/* SCRUM-182: today's use and the switch that governs it, side by side. */}
        <div className="adm-ai-today">
          <div className="adm-ai-usage">
            <Gauge d={d} />
            {/* While the paid key carries on, the gauge already says so. */}
            {d.tier === "free" && d.free_used_up && !(d.overflow_on && d.overflow_used_usd < d.overflow_budget_usd) && (
              <p className="adm-ai-out" role="status">
                <Icon name="alert" /> Hết lượt AI hôm nay, mở lại lúc {vnClock(d.resets_at)}.
              </p>
            )}
          </div>
          <TierBox key={`${d.tier}-${d.budget_usd}`} d={d} />
        </div>
      </Panel>
      <History d={d} />
    </>
  );
}

/**
 * Today's use against the day's limit: the free quota, the paid budget, or
 * (SCRUM-172) the paid key's spend once the free quota is gone and it carries on,
 * so a running service never shows a full red bar.
 */
export function Gauge({ d }: { d: Coach }) {
  const overflowing = d.tier === "free" && !!d.free_used_up && d.overflow_on;
  const budget = d.tier === "paid" || overflowing;
  const used = overflowing ? d.overflow_used_usd : d.used_today;
  const cap = overflowing ? d.overflow_budget_usd : d.cap_today;
  const share = cap > 0 ? used / cap : 0;
  // SCRUM-182: money reads in dong everywhere in the admin; the server keeps the budget in dollars.
  const fmt = budget ? usdAsDong : int;
  const what = overflowing ? "Khoá trả phí hôm nay" : budget ? "Ngân sách hôm nay" : "Yêu cầu miễn phí hôm nay";
  return (
    <div className={`adm-gauge${share >= 1 ? " full" : share >= 0.8 ? " high" : ""}`}>
      <div className="adm-gauge-top">
        <span className="adm-gauge-what">{what}</span>
        <span className="adm-gauge-pct">{Math.round(share * 100)}%</span>
      </div>
      <p className="adm-gauge-num">
        <b>{fmt(used)}</b> <span>/ {fmt(cap)}</span>
      </p>
      <div className="adm-meter" role="meter" aria-valuemin={0} aria-valuemax={cap} aria-valuenow={used} aria-label={what}>
        <span style={{ width: `${Math.min(100, share * 100).toFixed(1)}%` }} />
      </div>
      <Facts className="muted">
        <span>
          Còn <b>{fmt(Math.max(0, cap - used))}</b>
        </span>
        <span>
          Đặt lại <b>{vnClock(d.resets_at)}</b>
        </span>
      </Facts>
    </div>
  );
}

/** The budget is typed in dollars, the unit the provider bills in; this line says what it is in dong. */
function Approx({ usd }: { usd: string }) {
  const n = Number(usd);
  return <span className="adm-tier-approx muted">{n > 0 ? `≈ ${usdAsDong(n)}/ngày` : "Tắt"}</span>;
}

/**
 * D073: the administrator's switch; the tier never switches by itself. SCRUM-172:
 * on the free tier the second field is the overflow budget, what the paid key may
 * spend a day once the free quota is gone (0 = off: learners wait for the reset).
 */
function TierBox({ d }: { d: Coach }) {
  const ask = useConfirm();
  const saveTier = useSaveTier();
  const [tier, setTier] = useState(d.tier);
  const [budget, setBudget] = useState(String(d.budget_usd > 0 ? d.budget_usd : 2));
  const [overflow, setOverflow] = useState(String(d.tier === "free" ? d.overflow_budget_usd : 0));
  const changed =
    tier !== d.tier || (tier === "paid" ? Number(budget) !== d.budget_usd : Number(overflow) !== d.overflow_budget_usd);
  // A control that waits for the paid key says so on hover, not in a paragraph.
  const needsKey = d.paid_ready ? undefined : `Chưa có khoá trả phí ${d.paid_key_env}`;

  async function handleSave() {
    const b = Number(tier === "paid" ? budget : overflow);
    if (tier === "paid" ? !(b > 0) : !(b >= 0)) {
      notify(tier === "paid" ? "Hãy nhập ngân sách mỗi ngày lớn hơn 0." : "Hãy nhập số tiền từ 0 trở lên.", "error");
      return;
    }
    const sure = await ask({
      title: tier === "paid" ? "Chuyển sang gói trả phí?" : b > 0 ? "Bật tràn sang trả phí?" : d.tier === "paid" ? "Quay về gói miễn phí?" : "Tắt tràn sang trả phí?",
      message:
        tier === "paid"
          ? `Chuyển sang gói trả phí với ngân sách tối đa ${usdAsDong(b)} mỗi ngày? Google sẽ tính tiền theo token vào thẻ của project trả phí.`
          : b > 0
            ? `Khi hết lượt miễn phí trong ngày, hệ thống tự gọi bằng khoá trả phí, tối đa ${usdAsDong(b)} mỗi ngày. Google tính tiền theo token vào thẻ của project trả phí.`
            : "Khi hết lượt miễn phí trong ngày, học viên sẽ không tạo được bản viết lại tới giờ đặt lại.",
      ok: "Lưu",
    });
    if (!sure) return;
    try {
      await saveTier.mutateAsync({ tier, budget_usd: b });
      notify(
        tier === "paid" ? `Đã chuyển sang gói trả phí, ${usdAsDong(b)}/ngày.` : b > 0 ? `Gói miễn phí, tràn sang trả phí tối đa ${usdAsDong(b)}/ngày.` : "Gói miễn phí, không tràn sang trả phí.",
        "ok",
      );
    } catch (e) {
      notify(e instanceof Error ? e.message : "Không đổi được gói.", "error", true);
    }
  }

  return (
    <div className="adm-block adm-tier">
      <h3>Gói đang dùng</h3>
      {/* Both fields always hold a label and a 40px control, so switching the tier moves nothing. */}
      <div className="adm-tier-row">
        <div className="adm-tier-col">
          <span className="adm-label" id="coach-tier-label">
            Gói
          </span>
          <div className="adm-seg" role="radiogroup" aria-labelledby="coach-tier-label">
            <button type="button" role="radio" aria-checked={tier === "free"} aria-pressed={tier === "free"} onClick={() => setTier("free")}>
              Miễn phí
            </button>
            <button type="button" role="radio" aria-checked={tier === "paid"} aria-pressed={tier === "paid"} disabled={!d.paid_ready} title={needsKey} onClick={() => setTier("paid")}>
              Trả phí
            </button>
          </div>
        </div>
        <div className="adm-tier-col adm-tier-limit">
          {tier === "paid" ? (
            <>
              <label className="adm-label" htmlFor="coach-budget">
                Ngân sách mỗi ngày (USD)
              </label>
              <input id="coach-budget" type="number" min={0.5} max={500} step={0.5} inputMode="decimal" value={budget} onChange={(e) => setBudget(e.target.value)} />
              <Approx usd={budget} />
            </>
          ) : (
            <>
              <label className="adm-label" htmlFor="coach-overflow">
                Tràn sang trả phí (USD/ngày)
              </label>
              <input
                id="coach-overflow"
                type="number"
                min={0}
                max={500}
                step={0.5}
                inputMode="decimal"
                value={overflow}
                disabled={!d.paid_ready}
                title={needsKey}
                onChange={(e) => setOverflow(e.target.value)}
              />
              <Approx usd={overflow} />
            </>
          )}
        </div>
        <button type="button" className="adm-tier-save" onClick={handleSave} disabled={saveTier.isPending || !changed}>
          <Icon name="check" /> Lưu
        </button>
      </div>
    </div>
  );
}

/** The history: a period filter, the range's totals, a chart (bars or a line) and the rows. */
function History({ d }: { d: Coach }) {
  const today = d.today.day;
  const [period, setPeriod] = useState<Period>("day");
  const [kind, setKind] = useState<"bar" | "line">("bar");
  const [from, setFrom] = useState(dayMinus(today, 29));
  const [to, setTo] = useState(today);
  const problem = period === "custom" ? customProblem(from, to, today) : null;
  const range = rangeFor(period, today, { start: from, end: to < today ? to : today });
  const q = useQuery({
    queryKey: [...keys.coach, range.start, range.end],
    queryFn: () => api.get("/api/v1/admin/coach", { query: { start: range.start, end: range.end } }),
    enabled: !problem,
    placeholderData: (prev) => prev,
  });
  const rows = q.data ? bucketize(q.data.days, range.bucket) : [];
  const sum = total(rows);
  const paid = d.tier === "paid" || sum.cost > 0;
  const unit = BUCKET_NAMES[range.bucket];

  return (
    <Panel
      id="coach-history"
      icon="chart"
      title="Lịch sử sử dụng"
      titleId="coach-days-h"
      actions={
        <button type="button" className="secondary small" onClick={() => q.refetch()} disabled={q.isFetching || !!problem}>
          <Icon name="refresh" /> Làm mới
        </button>
      }
    >
      <div className="adm-toolbar adm-history-bar">
        <div className="adm-seg" role="radiogroup" aria-label="Khoảng thời gian">
          {(Object.keys(PERIOD_NAMES) as Period[]).map((p) => (
            <button key={p} type="button" role="radio" aria-checked={period === p} aria-pressed={period === p} onClick={() => setPeriod(p)}>
              {PERIOD_NAMES[p]}
            </button>
          ))}
        </div>
        {period === "custom" && (
          <div className="adm-dates">
            <label className="visually-hidden" htmlFor="coach-from">
              Từ ngày
            </label>
            <input id="coach-from" type="date" value={from} max={today} onChange={(e) => setFrom(e.target.value)} />
            <span aria-hidden="true">–</span>
            <label className="visually-hidden" htmlFor="coach-to">
              Đến ngày
            </label>
            <input id="coach-to" type="date" value={to} max={today} onChange={(e) => setTo(e.target.value)} />
          </div>
        )}
        <span className="muted adm-range-note">
          {dayMonth(range.start)}/{range.start.slice(0, 4)} – {dayMonth(range.end)}/{range.end.slice(0, 4)}
        </span>
        <div className="adm-seg adm-chart-kind" role="radiogroup" aria-label="Kiểu biểu đồ">
          <button type="button" role="radio" aria-checked={kind === "bar"} aria-pressed={kind === "bar"} onClick={() => setKind("bar")}>
            <Icon name="chart" /> Cột
          </button>
          <button type="button" role="radio" aria-checked={kind === "line"} aria-pressed={kind === "line"} onClick={() => setKind("line")}>
            <Icon name="trend" /> Đường
          </button>
        </div>
      </div>
      {problem && <div className="notice notice-warn">{problem}</div>}
      {!problem && q.isPending && <Loading rows={4} />}
      {!problem && q.isError && <ErrorBox error={q.error} retry={() => q.refetch()} />}
      {!problem && q.data && (
        <>
          <div className="adm-stats">
            <Stat value={int(sum.requests)} label="Yêu cầu" />
            <Stat value={int(sum.written)} label="Viết xong" />
            <Stat value={int(sum.failed)} label="Lỗi" attention={sum.failed > 0} />
            <Stat value={int(sum.refused)} label="Bị từ chối" attention={sum.capDays > 0} />
            {paid && <Stat value={<Dong value={sum.cost * VND_PER_USD} />} label="Chi phí ước tính" />}
          </div>
          <TrendChart rows={rows} kind={kind} range={range} today={today} cap={d.tier === "free" && range.bucket === "day" ? d.daily_requests : 0} />
          {sum.capDays >= Math.max(2, Math.ceil(sum.days * CAP_SHARE_SIGNAL)) && d.tier === "free" && (
            <div className="notice">
              Hạn mức chung đã chặn người dùng{" "}
              <b>
                {sum.capDays}/{sum.days} ngày
              </b>
              .
            </div>
          )}
          {/* SCRUM-182: the chart and the totals tell the period; the rows open on request. */}
          <details className="adm-block adm-disclose">
            <summary>
              <Icon name="chevron-right" />
              <h3>Số liệu theo {unit}</h3>
              <span className="muted">{rows.length} dòng</span>
            </summary>
            <div className="table-scroll adm-table-wrap">
              <table className="adm-table adm-history-table">
                <thead>
                  <tr>
                    <th scope="col">{unit[0]!.toUpperCase() + unit.slice(1)}</th>
                    <th scope="col" className="num">Yêu cầu</th>
                    <th scope="col" className="num">Viết xong</th>
                    <th scope="col" className="num">Lỗi</th>
                    <th scope="col" className="num">Bị từ chối</th>
                    {paid && <th scope="col" className="num">Chi phí</th>}
                  </tr>
                </thead>
                <tbody>
                  {[...rows].reverse().map((r) => (
                    <HistoryRow key={r.key} r={r} paid={paid} today={today} />
                  ))}
                </tbody>
                <tfoot>
                  <tr>
                    <th scope="row">Tổng</th>
                    <td className="num">{int(sum.requests)}</td>
                    <td className="num">{int(sum.written)}</td>
                    <td className="num">{int(sum.failed)}</td>
                    <td className="num">{int(sum.refused)}</td>
                    {paid && <td className="num">{usdAsDong(sum.cost)}</td>}
                  </tr>
                </tfoot>
              </table>
            </div>
          </details>
          <TopErrors days={q.data.days} />
        </>
      )}
    </Panel>
  );
}

function HistoryRow({ r, paid, today }: { r: Row; paid: boolean; today: string }) {
  return (
    <tr>
      <th scope="row">
        {r.label}
        {r.last === today && <span className="adm-upto">đến hôm nay</span>}
      </th>
      <td className="num">{int(r.requests)}</td>
      <td className="num">{int(r.written)}</td>
      <td className="num">{int(r.failed)}</td>
      <td className="num">{int(r.refused)}</td>
      {paid && <td className="num">{usdAsDong(r.cost)}</td>}
    </tr>
  );
}

const dayMinus = (day: string, n: number) => new Date(Date.parse(`${day}T00:00:00Z`) - n * 86_400_000).toISOString().slice(0, 10);

/**
 * The range's requests, one mark per row. Bars: the part written in the brand
 * colour, failures and retries in amber. Line: requests and written answers as two
 * lines. The dashed line is the free daily cap (by-day view only); a dot marks a row
 * in which the cap turned someone away. Every figure is also in the table below.
 */
function TrendChart({ rows, kind, range, today, cap }: { rows: Row[]; kind: "bar" | "line"; range: Range; today: string; cap: number }) {
  const W = 720, H = 220, L = 40, R = 10, T = 16, B = 26;
  // Round value lines just above the tallest bar or the cap, whichever is higher.
  const ticks = axisTicks(Math.max(cap, ...rows.map((x) => x.requests)));
  const top = ticks[ticks.length - 1]!;
  const step = (W - L - R) / Math.max(1, rows.length);
  const bw = Math.min(36, Math.max(4, step * 0.62));
  const y = (v: number) => T + (H - T - B) * (1 - v / top);
  const cx = (i: number) => L + step * i + step / 2;
  // At most about eight labels under the axis, the newest always among them.
  const every = Math.max(1, Math.ceil(rows.length / 8));
  const labelled = (i: number) => i === rows.length - 1 || (rows.length - 1 - i) % every === 0;
  const short = (r: Row) => (r.last === today && range.bucket === "day" ? "hôm nay" : range.bucket === "day" ? r.label : r.label.replace("Tuần ", ""));
  const path = (pick: (r: Row) => number) => rows.map((r, i) => `${i ? "L" : "M"}${cx(i).toFixed(1)},${y(pick(r)).toFixed(1)}`).join(" ");
  const what = `Số yêu cầu gửi nhà cung cấp theo ${BUCKET_NAMES[range.bucket]}, ${rows.length} mốc; số liệu chi tiết ở bảng bên dưới.`;

  return (
    <div className="adm-figure">
      <svg className="adm-chart" viewBox={`0 0 ${W} ${H}`} role="img" aria-label={what}>
        {ticks.map((v) => (
          <g key={v}>
            <line className="grid" x1={L} x2={W - R} y1={y(v)} y2={y(v)} />
            <text className="axis" x={L - 8} y={y(v) + 4} textAnchor="end">
              {int(v)}
            </text>
          </g>
        ))}
        {kind === "line" && rows.length > 0 && (
          <>
            <path className="line-area" d={`${path((r) => r.requests)} L${cx(rows.length - 1).toFixed(1)},${y(0)} L${cx(0).toFixed(1)},${y(0)} Z`} />
            <path className="line-rest" d={path((r) => r.requests)} />
            <path className="line-ok" d={path((r) => Math.min(r.written, r.requests))} />
          </>
        )}
        {rows.map((r, i) => {
          const ok = Math.min(r.written, r.requests);
          const last = i === rows.length - 1;
          return (
            <g key={r.key}>
              <title>{`${r.label}: ${int(r.requests)} yêu cầu, ${int(r.written)} bản viết xong, ${int(r.failed)} lỗi, ${int(r.refused)} bị từ chối${r.capDays ? `, hết hạn mức chung ${r.capDays} ngày` : ""}`}</title>
              {kind === "bar" ? (
                <>
                  {ok > 0 && <rect className="bar-ok" x={cx(i) - bw / 2} y={y(ok)} width={bw} height={y(0) - y(ok)} rx={2} />}
                  {r.requests > ok && <rect className="bar-rest" x={cx(i) - bw / 2} y={y(r.requests)} width={bw} height={y(ok) - y(r.requests)} rx={2} />}
                  {!r.requests && <rect className="bar-none" x={cx(i) - bw / 2} y={y(0) - 2} width={bw} height={2} />}
                </>
              ) : (
                <>
                  <rect className="hit" x={cx(i) - step / 2} y={T} width={step} height={H - T - B} />
                  <circle className={last ? "dot-ok last" : "dot-ok"} cx={cx(i)} cy={y(ok)} r={last ? 4 : 2.5} />
                </>
              )}
              {r.capDays > 0 && <circle className="cap-hit" cx={cx(i)} cy={y(r.requests) - 8} r={3.5} />}
              {labelled(i) && (
                <text className={`axis${last ? " today" : ""}`} x={cx(i)} y={H - 7} textAnchor="middle">
                  {short(r)}
                </text>
              )}
            </g>
          );
        })}
        {/* The legend names the line and its figure; a label here would sit on the bars that reach it. */}
        {cap > 0 && <line className="cap-line" x1={L} x2={W - R} y1={y(cap)} y2={y(cap)} />}
      </svg>
      <div className="adm-legend">
        <span>
          <i className="key bar-ok" />
          viết xong
        </span>
        <span>
          <i className="key bar-rest" />
          {kind === "bar" ? "lỗi và gọi lại" : "tổng yêu cầu"}
        </span>
        {cap > 0 && (
          <span>
            <i className="key cap-line" />
            hạn mức chung {int(cap)} yêu cầu/ngày
          </span>
        )}
        {rows.some((r) => r.capDays > 0) && (
          <span>
            <i className="key cap-hit" />
            ngày chạm hạn mức
          </span>
        )}
      </div>
    </div>
  );
}

function TopErrors({ days }: { days: Coach["days"] }) {
  const errors: Record<string, number> = {};
  days.forEach((x) => Object.entries(x.errors ?? {}).forEach(([k, n]) => (errors[k] = (errors[k] ?? 0) + n)));
  const top = Object.entries(errors)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 5);
  if (!top.length) return null;
  return (
    <div className="adm-block">
      <h3>Lỗi thường gặp</h3>
      <ul className="adm-list">
        {top.map(([k, n]) => (
          <li key={k}>
            <span>{k}</span>
            <b>{int(n)}</b>
          </li>
        ))}
      </ul>
    </div>
  );
}
