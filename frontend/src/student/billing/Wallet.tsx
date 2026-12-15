// The balance at the top of "Lượt dùng của tôi": the total that can be used, where each
// part comes from, and the line of what a run covers (D107, D094, D106).
import { type ReactNode, useState } from "react";
import { Icon } from "../../ui/Icon";
import { costRuleParts, dayMonth, num, planLabel, totalOf } from "./model";
import type { Credits } from "./types";

/** The skeleton shown while the balance loads (the same shape as the design). */
export function WalletSkeleton() {
  return (
    <section className="cr-wallet" id="wallet" aria-live="polite" aria-busy="true" aria-label="Số lượt của bạn">
      <div className="cr-total">
        <img className="cr-balance-art" src="/static/billing/credits/owl-credit.webp" width={72} height={72} alt="" />
        <div style={{ flex: 1 }}>
          <span className="cr-skel" style={{ width: 150, height: 34 }} />
          <span className="cr-skel" style={{ width: 110, height: 14, marginTop: 10 }} />
        </div>
      </div>
      <div className="cr-source">
        <span className="cr-skel" style={{ width: 90, height: 14 }} />
        <span className="cr-skel" style={{ width: 70, height: 22, marginTop: 10 }} />
      </div>
      <div className="cr-source">
        <span className="cr-skel" style={{ width: 90, height: 14 }} />
        <span className="cr-skel" style={{ width: 70, height: 22, marginTop: 10 }} />
      </div>
      <span className="visually-hidden">Đang tải số lượt</span>
    </section>
  );
}

/** A state in place of the balance: the deployment does not meter, or the load failed. */
export function WalletState({ icon, title, body, children }: { icon: string; title: string; body: string; children?: ReactNode }) {
  return (
    <section className="cr-wallet is-state" id="wallet" aria-live="polite" aria-label="Số lượt của bạn">
      <span className="cr-state-icon" aria-hidden="true">
        <Icon name={icon} />
      </span>
      <h2>{title}</h2>
      <p>{body}</p>
      {children}
    </section>
  );
}

export function Wallet({ c }: { c: Credits }) {
  const [expanded, setExpanded] = useState(false);
  const plan = c.plan?.current;
  const sources = [
    <div key="free" className={`cr-source${c.free_locked ? " locked" : ""}`}>
      <span className="lab"><Icon name="star" /> Miễn phí</span>
      <b>{num(c.free_runs_left)} lượt</b>
      <small>{c.free_locked ? "Cần xác minh email" : `Làm mới ngày ${dayMonth(c.free_runs_renew_on)}`}</small>
    </div>,
  ];
  if (plan) {
    sources.push(
      <div key="plan" className="cr-source plan">
        <span className="lab"><Icon name="calendar" /> {planLabel(plan.name)}</span>
        <b>{num(plan.left)} lượt</b>
        <small>Đến {dayMonth(plan.ends_at)}</small>
      </div>,
    );
  }
  sources.push(
    <div key="wallet" className="cr-source">
      <span className="lab"><Icon name="wallet" /> Đã mua lẻ</span>
      <b>{num(c.wallet_runs)} lượt</b>
      <small>Không hết hạn</small>
    </div>,
  );
  return (
    <section className="cr-wallet cr-balance" id="wallet" aria-label="Số lượt của bạn">
      <div className="cr-balance-banner">
        <img className="cr-balance-art" src="/static/billing/credits/owl-credit.webp" width={80} height={80} alt="" />
        <div className="cr-balance-copy">
          <h1><span>Lượt dùng</span> của tôi</h1>
          {c.free_locked && <span>Xác minh email để nhận lượt miễn phí</span>}
          {plan && <span>{planLabel(plan.name)} còn {num(plan.left)} lượt đến {dayMonth(plan.ends_at)}</span>}
        </div>
        <div className="cr-available" aria-live="polite">
          <strong>{num(totalOf(c))}</strong> lượt khả dụng
        </div>
        <button type="button" className="cr-balance-toggle" aria-expanded={expanded} aria-controls="wallet-details" onClick={() => setExpanded(!expanded)}>
          {expanded ? "Thu gọn" : "Chi tiết"} <Icon name="chevron-down" />
        </button>
      </div>
      <div id="wallet-details" inert={!expanded}>
        <div className="cr-details-inner">
          <div className="cr-breakdown">{sources}</div>
          <details className="cr-pricing">
            <summary>
              <Icon name="info" /> Cách tính lượt <Icon name="chevron-down" />
            </summary>
            <CostRule c={c} />
          </details>
        </div>
      </div>
    </section>
  );
}

/** Keep each pricing rule readable when it wraps. */
function CostRule({ c }: { c: Credits }) {
  return (
    <ul className="cr-rule" id="cost-rule">
      {costRuleParts(c).map((part) => (
        <li key={part}>{part.charAt(0).toUpperCase() + part.slice(1)}</li>
      ))}
    </ul>
  );
}
