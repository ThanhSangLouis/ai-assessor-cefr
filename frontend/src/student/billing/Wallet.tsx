// The balance at the top of "Lượt của tôi": the total that can be used, where each
// part comes from, and the line of what a run covers (D107, D094, D106).
import type { CSSProperties, ReactNode } from "react";
import { Icon } from "../../ui/Icon";
import { costRuleParts, dayMonth, num, planLabel, totalOf } from "./model";
import type { Credits } from "./types";

/** The skeleton shown while the balance loads (the same shape as the design). */
export function WalletSkeleton() {
  return (
    <section className="cr-wallet" id="wallet" aria-live="polite" aria-busy="true" aria-label="Số lượt của bạn">
      <div className="cr-total">
        <span className="cr-tile-icon" aria-hidden="true">
          <Icon name="coins" />
        </span>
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
  const plan = c.plan?.current;
  const sources = [
    <div key="free" className={`cr-source${c.free_locked ? " locked" : ""}`}>
      <span className="lab">Miễn phí</span>
      <b>{num(c.free_runs_left)} lượt</b>
      <small>{c.free_locked ? "Cần xác minh email" : `Làm mới ${dayMonth(c.free_runs_renew_on)}`}</small>
    </div>,
  ];
  if (plan) {
    sources.push(
      <div key="plan" className="cr-source plan">
        <span className="lab">{planLabel(plan.name)}</span>
        <b>{num(plan.left)} lượt</b>
        <small>Đến {dayMonth(plan.ends_at)}</small>
      </div>,
    );
  }
  sources.push(
    <div key="wallet" className="cr-source">
      <span className="lab">Đã mua lẻ</span>
      <b>{num(c.wallet_runs)} lượt</b>
      <small>Không hết hạn</small>
    </div>,
  );
  return (
    <section
      className={`cr-wallet${sources.length > 2 ? " three" : ""}`}
      id="wallet"
      aria-live="polite"
      aria-label="Số lượt của bạn"
      style={{ "--cr-sources": sources.length } as CSSProperties}
    >
      <div className="cr-total">
        <span className="cr-tile-icon" aria-hidden="true">
          <Icon name="coins" />
        </span>
        <div>
          <b>{num(totalOf(c))} lượt</b>
          <small>Còn dùng được</small>
        </div>
      </div>
      {sources}
    </section>
  );
}

/** The one-line rule under the balance. */
export function CostRule({ c }: { c: Credits }) {
  return (
    <p className="cr-rule" id="cost-rule">
      <Icon name="info" />
      <span>{costRuleParts(c).join(" · ")}</span>
    </p>
  );
}
