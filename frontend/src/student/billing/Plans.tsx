// "Gói tháng" (D114): the plan the learner runs now, the offer to renew or upgrade it,
// and the plans on sale. One plan a cycle; past its recordings, run packs as before.
import { Icon } from "../../ui/Icon";
import { Cta, OrderFeedback } from "./Order";
import { dayMonth, num, planLabel, vnd } from "./model";
import type { Attempt, Failure, PlanNow, PlanOffer } from "./types";

export function Plans({
  offer,
  canPay,
  pending,
  failure,
  onOrder,
  onRetry,
}: {
  offer: PlanOffer;
  canPay: boolean;
  pending: Attempt | null;
  failure: Failure | null;
  onOrder: (attempt: Attempt) => void;
  onRetry: () => void;
}) {
  const now = offer.current;
  const locked = pending !== null;
  const mine = (tier: string) => !!now && now.tier === tier;
  const most = Math.max(...offer.plans.map((p) => p.runs));
  const isPending = (key: string) => pending?.key === key;
  const place = (a: { key: string; req: Attempt["req"] }) => onOrder({ area: "plans", ...a });

  const rule = !canPay
    ? "Thanh toán hiện chưa khả dụng."
    : offer.why_not || (offer.renews ? "Gói mới chạy tiếp ngay khi gói này hết hạn." : "Mỗi chu kỳ một gói. Hết lượt thì mua thêm lượt lẻ.");

  return (
    <section className="cr-card" id="plans-card" aria-labelledby="plans-h">
      <div className="cr-card-head">
        <span className="cr-tile-icon" aria-hidden="true">
          <Icon name="calendar" />
        </span>
        <div>
          <h2 id="plans-h">Gói tháng</h2>
          <p className="cr-sub">Chọn nhịp luyện phù hợp với bạn.</p>
        </div>
        <span className="cr-pill" id="plans-note">
          {now ? "Đang dùng" : "30 ngày · Không tự gia hạn"}
        </span>
      </div>

      <div id="plan-now">{now && <RunningPlan now={now} offer={offer} canPay={canPay} locked={locked} pending={isPending} onOrder={place} />}</div>

      <div className="cr-plans" id="plans">
        {offer.plans.map((p) => {
          const pro = p.tier === "pro";
          const isMine = mine(p.tier);
          const showBuy = canPay && offer.can_buy && !(offer.renews && isMine);
          const key = `plan:${p.tier}`;
          return (
            <article key={p.tier} className={`cr-plan${pro ? " pro" : ""}${isMine ? " mine" : ""}`} aria-label={`Gói ${p.name}`}>
              <div className="cr-plan-copy">
                <div className="cr-plan-title">
                  {isMine && <span className="cr-mine">Đang dùng</span>}
                  <h3 className="name">{p.name}</h3>
                  <div className="quota">{num(p.runs)} lượt</div>
                  {p.runs === most && offer.plans.length > 1 && <span className="cr-flag">Nhiều lượt nhất</span>}
                </div>
                <div className="price">
                  {vnd(p.price_vnd)} <small>/ {Number(p.days)} ngày</small>
                </div>
                <span className="cr-per">{vnd(Math.round(p.price_vnd / p.runs))} / lượt</span>
              </div>
              <img className="art" src={`/static/billing/credits/chest-${pro ? "pro" : "plus"}.webp`} alt="" />
              {showBuy && (
                <Cta
                  primary={pro && offer.renews}
                  label={offer.renews ? `Gia hạn bằng ${p.name}` : `Chọn ${p.name}`}
                  ariaLabel={`${offer.renews ? "Gia hạn bằng" : "Chọn"} gói ${p.name}: ${p.runs} lượt, ${vnd(p.price_vnd)} cho ${p.days} ngày`}
                  orderKey={key}
                  pending={isPending(key)}
                  locked={locked}
                  dataAttrs={{ "data-plan": p.tier }}
                  onClick={() => place({ key, req: { kind: "plan", tier: p.tier } })}
                />
              )}
            </article>
          );
        })}
      </div>

      <p className="cr-foot" id="plan-rule">
        <Icon name="help" />
        <span>{rule}</span>
      </p>
      <OrderFeedback id="plans-feedback" failure={failure} onRetry={onRetry} />
    </section>
  );
}

function RunningPlan({
  now,
  offer,
  canPay,
  locked,
  pending,
  onOrder,
}: {
  now: PlanNow;
  offer: PlanOffer;
  canPay: boolean;
  locked: boolean;
  pending: (key: string) => boolean;
  onOrder: (a: { key: string; req: Attempt["req"] }) => void;
}) {
  const share = Number(now.runs) ? Math.min(100, (Number(now.used) / Number(now.runs)) * 100) : 0;
  const pro = now.tier === "pro";
  const plan = offer.plans.find((p) => p.tier === now.tier);
  const canRenew = offer.renews && offer.can_buy && canPay && !!plan;
  const canUpgrade = !!offer.upgrade && canPay && offer.can_buy;
  const renewKey = `plan:${now.tier}`;

  return (
    <div className={`cr-now${pro ? " pro" : ""}`}>
      <div>
        <h3>{planLabel(now.name)}</h3>
        <div className="meta">
          <span>
            Còn <b>{num(now.left)}/{num(now.runs)} lượt</b>
          </span>
          <span>Đã dùng {num(now.used)} lượt</span>
          <span>
            Hết hạn: <b>{dayMonth(now.ends_at)}</b>
          </span>
        </div>
      </div>
      {canRenew && plan ? (
        <div className="cr-renew">
          <Cta
            compact
            primary
            label={`Gia hạn ${now.name} · ${vnd(plan.price_vnd)}`}
            ariaLabel={`Gia hạn gói ${now.name}, 30 ngày`}
            orderKey={renewKey}
            pending={pending(renewKey)}
            locked={locked}
            dataAttrs={{ "data-plan": now.tier }}
            onClick={() => onOrder({ key: renewKey, req: { kind: "plan", tier: now.tier } })}
          />
        </div>
      ) : (
        <img className="art" src={`/static/billing/credits/chest-${pro ? "pro" : "plus"}.webp`} alt="" />
      )}
      <div
        className="cr-meter"
        role="meter"
        aria-label="Lượt đã dùng của gói"
        aria-valuemin={0}
        aria-valuemax={Number(now.runs)}
        aria-valuenow={Number(now.used)}
        aria-valuetext={`Đã dùng ${num(now.used)} trên ${num(now.runs)} lượt`}
      >
        <span style={{ width: `${share.toFixed(1)}%` }} />
      </div>
      {offer.next && (
        <p className="cr-next">
          <Icon name="info" />
          <span>
            <b>Đã gia hạn</b> · {planLabel(offer.next.name)} bắt đầu từ {dayMonth(offer.next.starts_at)}
          </span>
        </p>
      )}
      {canUpgrade && offer.upgrade && (
        <div className="cr-upgrade">
          <span className="up" aria-hidden="true">
            <Icon name="arrow-up" />
          </span>
          <div>
            <b>Nâng lên {offer.upgrade.name}</b>
            <span>
              +{num(offer.upgrade.add_runs)} lượt, dùng tới {dayMonth(now.ends_at)}
            </span>
          </div>
          <Cta
            compact
            primary
            label={vnd(offer.upgrade.price_vnd)}
            ariaLabel={`Nâng lên ${offer.upgrade.name}, thêm ${offer.upgrade.add_runs} lượt, ${vnd(offer.upgrade.price_vnd)}`}
            orderKey="upgrade"
            pending={pending("upgrade")}
            locked={locked}
            dataAttrs={{ "data-upgrade": "1" }}
            onClick={() => onOrder({ key: "upgrade", req: { kind: "upgrade" } })}
          />
        </div>
      )}
    </div>
  );
}
