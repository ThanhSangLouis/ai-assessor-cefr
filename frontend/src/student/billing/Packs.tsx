// "Mua thêm lượt": the run packs on sale, the gateway to pay with, and the link to the
// terms a buyer accepts by paying (D099, D102).
import { Icon } from "../../ui/Icon";
import { colsStyle, Cta, OrderFeedback } from "./Order";
import { num, vnd } from "./model";
import type { Attempt, Failure, Gateway, Pack } from "./types";

export function Packs({
  packs,
  gateways,
  gateway,
  onGateway,
  pending,
  failure,
  onOrder,
  onRetry,
}: {
  packs: Pack[];
  gateways: Gateway[];
  gateway: string;
  onGateway: (name: string) => void;
  pending: Attempt | null;
  failure: Failure | null;
  onOrder: (attempt: Attempt) => void;
  onRetry: () => void;
}) {
  const test = gateways.length > 0 && gateways.every((g) => !g.live);
  const locked = pending !== null;
  const cheapest = packs.length ? Math.min(...packs.map((p) => p.per_run_vnd)) : 0;
  const best = (p: Pack) => packs.length > 1 && p.per_run_vnd === cheapest;

  return (
    <section className="cr-card" id="packs-card" aria-labelledby="packs-h">
      <div className="cr-card-head">
        <span className="cr-tile-icon" aria-hidden="true">
          <Icon name="coins" />
        </span>
        <div>
          <h2 id="packs-h">Mua thêm lượt</h2>
        </div>
        <span className={`cr-pill${test ? " test" : ""}`} id="packs-note">
          {test ? "Môi trường thử" : "Không hết hạn"}
        </span>
      </div>

      <label className="cr-gateway" id="gateway-field" hidden={gateways.length < 2}>
        <span>Cổng thanh toán</span>
        <select id="gateway" value={gateway} onChange={(e) => onGateway(e.target.value)}>
          {gateways.map((g) => (
            <option key={g.name} value={g.name}>
              {g.title}
            </option>
          ))}
        </select>
      </label>

      {gateways.length === 0 ? (
        <div className="cr-packs" id="packs" style={colsStyle(1)}>
          <div className="cr-empty">
            <Icon name="ban" />
            <b>Thanh toán hiện chưa khả dụng</b>
            <span>Hiện chưa có cổng thanh toán phù hợp. Vui lòng quay lại sau.</span>
          </div>
        </div>
      ) : (
        <div className="cr-packs" id="packs" style={colsStyle(Math.min(4, packs.length))}>
          {packs.map((p, i) => {
            const coin = Math.min(3, Math.round((i / Math.max(1, packs.length - 1)) * 3)) + 1;
            const key = `pack:${p.runs}`;
            return (
              <article key={p.runs} className={`cr-pack${best(p) ? " best" : ""}`} aria-label={`Gói ${num(p.runs)} lượt`}>
                <img className="coins" src={`/static/billing/credits/coins-${coin}.webp`} alt="" />
                <div className="runs">
                  {num(p.runs)} lượt
                  {best(p) && <span className="cr-flag">Lợi nhất</span>}
                </div>
                <div className="vnd">{vnd(p.price_vnd)}</div>
                <div className="unit">{vnd(p.per_run_vnd)} / lượt</div>
                <Cta
                  label="Chọn gói"
                  ariaLabel={`Mua gói ${p.runs} lượt, ${vnd(p.price_vnd)}`}
                  orderKey={key}
                  pending={pending?.key === key}
                  locked={locked}
                  dataAttrs={{ "data-runs": String(p.runs) }}
                  onClick={() => onOrder({ area: "packs", key, req: { kind: "pack", runs: p.runs } })}
                />
              </article>
            );
          })}
        </div>
      )}

      <OrderFeedback id="packs-feedback" failure={failure} onRetry={onRetry} />
      <p className="cr-terms">
        <Icon name="lock" />
        <a href="/payment-terms">Điều khoản mua lượt</a>
      </p>
    </section>
  );
}
