import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { api } from "../../api/client";
import type { Coach, CoachDay } from "../../api/types";
import { dayMonth, int, localTime, usd, vnClock } from "../../lib/format";
import { notify } from "../../lib/shell";
import { useConfirm } from "../../ui/Confirm";
import { Icon } from "../../ui/Icon";
import { Badge, ErrorBox, Loading, Panel, Stat } from "../../ui/Panel";
import { keys } from "../queries";

const PROVIDER: Record<string, string> = { gemini: "Gemini", groq: "Groq", openrouter: "OpenRouter", anthropic: "Claude", off: "Tắt" };
// Days the global cap refused someone, out of 14, from which a paid tier is worth weighing.
const CAP_DAYS_SIGNAL = 3;

// Answers written: learners' upgrades, (D075) teachers' lesson drafts and (D090) reading passages.
const written = (d: CoachDay) => (d.upgrades ?? 0) + (d.drafts ?? 0) + (d.passages ?? 0);
const sum = (days: CoachDay[], k: keyof CoachDay) => days.reduce((a, d) => a + (Number(d[k]) || 0), 0);
const perAnswer = (days: CoachDay[]) => {
  const n = days.reduce((a, x) => a + written(x), 0);
  return n ? sum(days, "cost_usd") / n : 0;
};

/**
 * D072, D073: the language model behind the upgraded answer. Today's use against
 * the provider's daily quota (or the paid budget), the switch between the two, and
 * the last 14 days. Days are the provider's, because that is the day its quota counts.
 */
export function CoachTab() {
  const q = useQuery({ queryKey: keys.coach, queryFn: () => api.get("/api/v1/admin/coach") });
  const d = q.data;
  if (q.isPending) return <Panel icon="sparkle" title="Viết lại bằng AI"><Loading rows={4} /></Panel>;
  if (q.isError || !d) return <Panel icon="sparkle" title="Viết lại bằng AI"><ErrorBox error={q.error} retry={() => q.refetch()} /></Panel>;

  const name = d.provider === "off" ? "Viết lại bằng AI" : `Viết lại bằng AI · ${PROVIDER[d.provider] ?? d.provider}`;
  const t = d.today;
  const refused = t.refused_global + t.refused_user;
  return (
    <>
      <Panel icon="sparkle" title={name} titleId="coach-h" actions={d.enabled ? <Badge tone="COMPLETED">Đang bật</Badge> : <Badge tone="REJECTED">Chưa bật</Badge>}>
        <p className="muted">
          Mỗi người tối đa <b>{int(d.per_student_daily)}</b> bản/ngày.
          {!d.enabled &&
            (d.missing_key ? (
              <>
                {" "}
                Thiếu khoá <code>{d.missing_key}</code> trong <code>.env</code>.
              </>
            ) : (
              <>
                {" "}
                Chưa đặt <code>AICEFR_COACH_PROVIDER</code> trong <code>.env</code>.
              </>
            ))}
        </p>
        <Gauge d={d} />
        <div className="adm-stats">
          <Stat value={int(written(t))} label={`bản viết xong cho ${int(t.accounts)} người`} />
          <Stat value={int(t.failed)} label="lỗi" attention={t.failed > 0} />
          <Stat value={int(refused)} label="lượt bị từ chối vì hết giới hạn" attention={t.refused_global > 0} />
          {d.tier === "paid" && <Stat value={usd(t.paid_cost_usd)} label="đã tiêu hôm nay" />}
        </div>
        <TierBox key={d.tier} d={d} />
      </Panel>
      <Panel
        icon="chart"
        title={`${d.days.length} ngày gần nhất`}
        titleId="coach-days-h"
        actions={
          <button type="button" className="secondary small" onClick={() => q.refetch()} disabled={q.isFetching}>
            <Icon name="refresh" /> Làm mới
          </button>
        }
      >
        <TrendChart d={d} />
        <Period d={d} />
        <details className="adm-history">
          <summary>Số liệu từng ngày</summary>
          <div className="table-scroll">
            <table className="adm-table">
              <thead>
                <tr>
                  <th scope="col">Ngày</th>
                  <th scope="col" className="num">Yêu cầu</th>
                  <th scope="col" className="num">Viết xong</th>
                  <th scope="col" className="num">Lỗi</th>
                  <th scope="col" className="num">Bị từ chối</th>
                  <th scope="col" className="num">Người dùng</th>
                </tr>
              </thead>
              <tbody>
                {[...d.days].reverse().map((x) => (
                  <tr key={x.day}>
                    <th scope="row">{dayMonth(x.day)}</th>
                    <td className="num">{int(x.requests)}</td>
                    <td className="num">{int(written(x))}</td>
                    <td className="num">{int(x.failed)}</td>
                    <td className="num">{int(x.refused_global + x.refused_user)}</td>
                    <td className="num">{int(x.accounts)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </details>
      </Panel>
    </>
  );
}

function Gauge({ d }: { d: Coach }) {
  const budget = d.tier === "paid";
  const share = d.cap_today > 0 ? d.used_today / d.cap_today : 0;
  const fmt = budget ? usd : int;
  const what = budget ? "ngân sách gói trả phí hôm nay" : "yêu cầu miễn phí gửi nhà cung cấp hôm nay";
  return (
    <div className={`adm-gauge${share >= 1 ? " full" : share >= 0.8 ? " high" : ""}`}>
      <p className="adm-gauge-num">
        <b>{fmt(d.used_today)}</b> <span>/ {fmt(d.cap_today)}</span>
      </p>
      <p className="muted">
        {what} · còn <b>{fmt(Math.max(0, d.cap_today - d.used_today))}</b> · {Math.round(share * 100)}%
      </p>
      <div className="adm-meter" role="meter" aria-valuemin={0} aria-valuemax={d.cap_today} aria-valuenow={d.used_today} aria-label={what}>
        <span style={{ width: `${Math.min(100, share * 100).toFixed(1)}%` }} />
      </div>
      <p className="muted">
        Đặt lại lúc <b>{vnClock(d.resets_at)}</b> (giờ Việt Nam).
      </p>
    </div>
  );
}

/** D073: the administrator's switch; nothing switches by itself. */
function TierBox({ d }: { d: Coach }) {
  const qc = useQueryClient();
  const ask = useConfirm();
  const [tier, setTier] = useState(d.tier);
  const [budget, setBudget] = useState(String(d.budget_usd > 0 ? d.budget_usd : 2));
  const each = perAnswer(d.days);

  async function save() {
    const b = Number(budget);
    if (tier === "paid" && !(b > 0)) {
      notify("Hãy nhập ngân sách mỗi ngày lớn hơn 0.", "error");
      return;
    }
    if (tier === d.tier && tier === "free") return;
    const sure = await ask({
      title: tier === "paid" ? "Chuyển sang gói trả phí?" : "Quay về gói miễn phí?",
      message:
        tier === "paid"
          ? `Chuyển sang gói trả phí với ngân sách tối đa ${usd(b)} mỗi ngày? Google sẽ tính tiền theo token vào thẻ của project trả phí.`
          : "Quay về gói miễn phí? Giới hạn chung lại tính theo số yêu cầu miễn phí của ngày.",
      ok: "Lưu",
    });
    if (!sure) return;
    try {
      await api.put("/api/v1/admin/coach/tier", tier === "paid" ? { tier, budget_usd: b } : { tier });
      notify(tier === "paid" ? `Đã chuyển sang gói trả phí, ${usd(b)}/ngày.` : "Đã quay về gói miễn phí.", "ok");
      await qc.invalidateQueries({ queryKey: keys.coach });
    } catch (e) {
      notify(e instanceof Error ? e.message : "Không đổi được gói.", "error", true);
    }
  }

  return (
    <div className="adm-block adm-tier">
      <h3>Gói đang dùng</h3>
      {d.tier === "free" && d.free_used_up && (
        <div className="notice notice-danger">
          Hôm nay đã dùng hết <b>{int(d.daily_requests)}</b> yêu cầu miễn phí: học viên đang bị từ chối tới {vnClock(d.resets_at)}. Chuyển sang gói trả phí nếu muốn mở lại
          ngay.
        </div>
      )}
      <div className="adm-inline">
        <div className="adm-seg" role="radiogroup" aria-label="Gói">
          <button type="button" role="radio" aria-checked={tier === "free"} aria-pressed={tier === "free"} onClick={() => setTier("free")}>
            Miễn phí
          </button>
          <button
            type="button"
            role="radio"
            aria-checked={tier === "paid"}
            aria-pressed={tier === "paid"}
            disabled={!d.paid_ready}
            onClick={() => setTier("paid")}
          >
            Trả phí
          </button>
        </div>
        {tier === "paid" && (
          <div className="field adm-field-narrow">
            <label htmlFor="coach-budget">Ngân sách mỗi ngày (USD)</label>
            <input id="coach-budget" type="number" min={0.5} max={500} step={0.5} inputMode="decimal" value={budget} onChange={(e) => setBudget(e.target.value)} />
            {each > 0 && <span className="cell-sub">≈ {int((Number(budget) || 0) / each)} bản nâng cấp/ngày theo mức dùng 14 ngày qua</span>}
          </div>
        )}
        <button type="button" onClick={save}>
          <Icon name="check" /> Lưu
        </button>
      </div>
      {!d.paid_ready && (
        <p className="cell-sub">
          Chưa có khoá trả phí <code>{d.paid_key_env}</code> trong <code>.env</code>.
        </p>
      )}
      {d.tier_changed_by && (
        <p className="cell-sub">
          Đổi lần cuối bởi <b>{d.tier_changed_by}</b> lúc {localTime(d.tier_changed_at)}.
        </p>
      )}
    </div>
  );
}

/**
 * One bar a day: requests sent, the part written in the brand colour, failures and
 * retries in amber. The dashed line is the free daily cap; a dot marks a day the cap
 * turned someone away. Every figure is also in the table below the chart.
 */
function TrendChart({ d }: { d: Coach }) {
  const days = d.days;
  const W = 640, H = 200, L = 36, R = 8, T = 14, B = 24;
  const cap = d.tier === "free" ? d.daily_requests : 0;
  const peak = Math.max(cap, ...days.map((x) => x.requests), 1) * 1.08;
  const unit = peak > 200 ? 100 : peak > 40 ? 20 : 5;
  const top = Math.ceil(peak / unit) * unit;
  const step = (W - L - R) / Math.max(1, days.length);
  const bw = Math.max(6, step * 0.62);
  const y = (v: number) => T + (H - T - B) * (1 - v / top);
  return (
    <>
      <svg className="adm-chart" viewBox={`0 0 ${W} ${H}`} role="img" aria-label={`Số yêu cầu gửi nhà cung cấp mỗi ngày trong ${days.length} ngày; số liệu chi tiết ở bảng bên dưới.`}>
        {[0, Math.round(top / 2), top].map((v) => (
          <g key={v}>
            <line className="grid" x1={L} x2={W - R} y1={y(v)} y2={y(v)} />
            <text className="axis" x={L - 6} y={y(v) + 4} textAnchor="end">
              {int(v)}
            </text>
          </g>
        ))}
        {days.map((x, i) => {
          const cx = L + step * i + (step - bw) / 2;
          const ok = Math.min(written(x), x.requests);
          const last = i === days.length - 1;
          return (
            <g key={x.day}>
              <title>{`${dayMonth(x.day)}: ${int(x.requests)} yêu cầu, ${int(written(x))} bản viết xong, ${int(x.failed)} lỗi, ${int(x.refused_global + x.refused_user)} bị từ chối`}</title>
              {ok > 0 && <rect className="bar-ok" x={cx} y={y(ok)} width={bw} height={y(0) - y(ok)} rx={2} />}
              {x.requests > ok && <rect className="bar-rest" x={cx} y={y(x.requests)} width={bw} height={y(ok) - y(x.requests)} rx={2} />}
              {!x.requests && <rect className="bar-none" x={cx} y={y(0) - 2} width={bw} height={2} />}
              {x.refused_global > 0 && <circle className="cap-hit" cx={cx + bw / 2} cy={y(x.requests) - 7} r={3.5} />}
              {(i % 2 === days.length % 2 || last) && (
                <text className={`axis${last ? " today" : ""}`} x={cx + bw / 2} y={H - 6} textAnchor="middle">
                  {last ? "hôm nay" : dayMonth(x.day)}
                </text>
              )}
            </g>
          );
        })}
        {cap > 0 && <line className="cap-line" x1={L} x2={W - R} y1={y(cap)} y2={y(cap)} />}
      </svg>
      <div className="adm-legend">
        <span>
          <i className="key bar-ok" />
          viết xong
        </span>
        <span>
          <i className="key bar-rest" />
          lỗi và gọi lại
        </span>
        {cap > 0 && (
          <span>
            <i className="key cap-line" />
            giới hạn {int(cap)}/ngày
          </span>
        )}
        <span>
          <i className="key cap-hit" />
          có người bị từ chối vì giới hạn chung
        </span>
      </div>
    </>
  );
}

function Period({ d }: { d: Coach }) {
  const days = d.days;
  const ups = days.reduce((a, x) => a + written(x), 0);
  const cost = sum(days, "cost_usd");
  const capDays = days.filter((x) => x.refused_global > 0).length;
  const busiest = Math.max(0, ...days.map((x) => x.requests));
  const errors: Record<string, number> = {};
  days.forEach((x) => Object.entries(x.errors ?? {}).forEach(([k, n]) => (errors[k] = (errors[k] ?? 0) + n)));
  const top = Object.entries(errors)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 5);
  return (
    <>
      <dl className="adm-facts adm-facts-row">
        <div>
          <dt>Bản viết xong</dt>
          <dd>{int(ups)}</dd>
        </div>
        <div>
          <dt>Ngày nhiều nhất</dt>
          <dd>{int(busiest)} yêu cầu</dd>
        </div>
        {d.tier === "paid" && (
          <div>
            <dt>Chi phí ước tính</dt>
            <dd>{usd(cost)}</dd>
          </div>
        )}
      </dl>
      {capDays >= CAP_DAYS_SIGNAL && d.tier === "free" && (
        <div className="notice">
          Giới hạn chung đã từ chối người dùng trong{" "}
          <b>
            {capDays}/{days.length} ngày
          </b>
          : nhu cầu thường xuyên vượt gói miễn phí. Cân nhắc chuyển sang gói trả phí ở trên (khoảng {usd(ups ? cost / ups : 0)} mỗi bản theo giá hiện đặt).
        </div>
      )}
      {top.length > 0 && (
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
      )}
    </>
  );
}
