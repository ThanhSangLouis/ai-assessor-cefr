import { useQuery } from "@tanstack/react-query";
import { api } from "../../api/client";
import type { Account, CoachDay } from "../../api/types";
import { dong, int } from "../../lib/format";
import { Badge, Dong, ErrorBox, Loading, Panel, Stat } from "../../ui/Panel";
import { ROLE_NAMES, ROLES } from "../accounts/rules";
import { Gauge } from "../coach/CoachTab";
import { ALL_ORDERS, keys, useAccounts, useOrders } from "../queries";

// The same words as shell/services.ts STATUS_NAMES, which every other screen uses.
const STATUS_NAMES: Record<string, string> = {
  QUEUED: "Đang chờ xử lý",
  RUNNING: "Đang chấm",
  COMPLETED: "Đã chấm xong",
  REVIEW_REQUIRED: "Chờ giảng viên duyệt",
  REJECTED: "Bản ghi bị từ chối",
  FAILED: "Xử lý thất bại",
};
const BANDS = ["A1", "A2", "B1", "B2", "C1", "C2"];

const DAY_MS = 86_400_000;

/**
 * The overview: what has been submitted, then one card per area an administrator
 * watches (accounts, the AI rewrite quota, sales). The sidebar is the way into each
 * area's details, so the cards carry no buttons of their own. The cards read the same
 * query keys as those areas, so nothing loads twice.
 */
export function OpsTab() {
  return (
    <>
      <StatsPanel />
      <div className="adm-overview-grid">
        <AccountsCard />
        <CoachCard />
        <OrdersCard />
      </div>
    </>
  );
}

/** Who uses the system: people by role, and the accounts that need a look. */
export function accountFigures(list: Account[], now = Date.now()) {
  const byRole = Object.fromEntries(ROLES.map((r) => [r, 0])) as Record<(typeof ROLES)[number], number>;
  let disabled = 0;
  let locked = 0;
  let recent = 0;
  for (const a of list) {
    byRole[a.role] += 1;
    if (a.disabled) disabled += 1;
    if (a.locked_until && Date.parse(a.locked_until) > now) locked += 1;
    if (a.last_login_at && now - Date.parse(a.last_login_at) <= 7 * DAY_MS) recent += 1;
  }
  return { total: list.length, byRole, disabled, locked, recent };
}

function AccountsCard() {
  const q = useAccounts();
  const f = q.data ? accountFigures(q.data) : null;
  return (
    <Panel id="overview-accounts" icon="users" title="Tài khoản" titleId="overview-accounts-h">
      {q.isPending && <Loading rows={3} />}
      {q.isError && <ErrorBox error={q.error} retry={() => q.refetch()} />}
      {f && (
        <>
          <div className="adm-stats adm-stats-2">
            <Stat value={int(f.total)} label="Tài khoản" />
            <Stat value={int(f.recent)} label="Đăng nhập 7 ngày qua" />
          </div>
          <ul className="adm-list">
            {ROLES.map((r) => (
              <li key={r}>
                <span>{ROLE_NAMES[r]}</span>
                <b>{int(f.byRole[r])}</b>
              </li>
            ))}
            <li>
              <span>Đã tắt</span>
              <b>{int(f.disabled)}</b>
            </li>
            <li className={f.locked ? "adm-list-warn" : undefined}>
              <span>Đang tạm khoá</span>
              <b>{int(f.locked)}</b>
            </li>
          </ul>
        </>
      )}
    </Panel>
  );
}

function CoachCard() {
  const q = useQuery({ queryKey: keys.coach, queryFn: () => api.get("/api/v1/admin/coach") });
  const d = q.data;
  const written = (x: CoachDay) => (x.upgrades ?? 0) + (x.drafts ?? 0) + (x.passages ?? 0);
  return (
    <Panel
      id="overview-coach"
      icon="sparkle"
      title="AI viết lại"
      titleId="overview-coach-h"
      actions={d && (d.enabled ? <Badge>{d.tier === "paid" ? "Trả phí" : "Miễn phí"}</Badge> : <Badge tone="REJECTED">Chưa bật</Badge>)}
    >
      {q.isPending && <Loading rows={3} />}
      {q.isError && <ErrorBox error={q.error} retry={() => q.refetch()} />}
      {d && (
        <>
          <div className="adm-stats adm-stats-2">
            <Stat value={int(written(d.today))} label="Bản viết hôm nay" />
            <Stat value={int(d.days.reduce((n, x) => n + written(x), 0))} label={`Bản viết ${d.days.length} ngày`} />
          </div>
          {d.enabled && <Gauge d={d} />}
        </>
      )}
    </Panel>
  );
}

function OrdersCard() {
  // The Orders page's first view (every order, page one), so the two share one copy.
  const q = useOrders(ALL_ORDERS);
  const d = q.data;
  const days = d?.days ?? [];
  const revenue = days.reduce((s, x) => s + x.revenue_vnd, 0);
  const paid = days.reduce((s, x) => s + x.paid, 0);
  const most = Math.max(1, ...days.map((x) => x.revenue_vnd));
  return (
    <Panel
      id="overview-orders"
      icon="clipboard"
      title="Doanh thu"
      titleId="overview-orders-h"
    >
      {q.isPending && <Loading rows={3} />}
      {q.isError && <ErrorBox error={q.error} retry={() => q.refetch()} />}
      {d &&
        // With billing off the server answers only { on_sale: false }: no orders, no counts.
        (!d.on_sale && !d.orders?.length ? (
          <p className="muted">Chưa bán gói lượt.</p>
        ) : (
          <>
            <div className="adm-stats adm-stats-2">
              <Stat value={<Dong value={revenue} />} label={`${days.length} ngày`} />
              <Stat value={int(paid)} label="Đã thanh toán" />
            </div>
            {revenue > 0 ? (
              // One bar per day, oldest first; the height is that day's money.
              <div className="adm-spark" role="img" aria-label={`Doanh thu ${days.length} ngày gần nhất, tổng ${dong(revenue)}`}>
                {days.map((x) => (
                  <span
                    key={x.date}
                    title={`${x.date}: ${dong(x.revenue_vnd)}`}
                    className={x.revenue_vnd ? undefined : "zero"}
                    style={{ height: `${Math.max(6, (x.revenue_vnd / most) * 100).toFixed(1)}%` }}
                  />
                ))}
              </div>
            ) : (
              <p className="adm-spark adm-spark-empty muted">Chưa có doanh thu.</p>
            )}
            {(d.counts?.pending ?? 0) > 0 && (
              <p className="muted adm-card-note">
                <b>{int(d.counts?.pending ?? 0)}</b> đơn chờ thanh toán
              </p>
            )}
          </>
        ))}
    </Panel>
  );
}

function StatsPanel() {
  const q = useQuery({ queryKey: keys.stats, queryFn: () => api.get("/api/v1/stats") });
  const d = q.data;
  const total = Number(d?.total ?? 0);
  const verified = Number(d?.teacher_verified ?? 0);
  const byStatus = Object.entries(d?.by_status ?? {}).sort((x, y) => y[1] - x[1]);
  const waiting = Number(d?.by_status?.REVIEW_REQUIRED ?? 0);
  const failed = Number(d?.by_status?.FAILED ?? 0);
  const byBand = d?.by_band ?? {};
  const most = Math.max(1, ...BANDS.map((b) => Number(byBand[b] ?? 0)));
  // SCRUM-182: every answer the machine gave a band, waiting for a teacher or not, so the
  // bars add up to this and not to "Đã chấm xong".
  const banded = BANDS.reduce((sum, b) => sum + Number(byBand[b] ?? 0), 0);
  return (
    <Panel id="stats-body" icon="inbox" title="Bài nộp" titleId="stats-h">
      {q.isPending && <Loading rows={3} />}
      {q.isError && <ErrorBox error={q.error} retry={() => q.refetch()} />}
      {d && (
        <>
          <div className="adm-stats">
            <Stat value={int(total)} label="Tổng số bài nộp" />
            <Stat value={int(verified)} label={`Giảng viên đã duyệt${total ? ` (${Math.round((verified / total) * 100)}%)` : ""}`} />
            <Stat value={int(waiting)} label="Chờ giảng viên duyệt" attention={waiting > 0} />
            <Stat value={int(failed)} label="Xử lý thất bại" attention={failed > 0} />
          </div>
          <div className="adm-split">
            <div className="adm-block">
              <h3>Theo trạng thái xử lý</h3>
              {byStatus.length ? (
                <ul className="adm-list">
                  {byStatus.map(([k, v]) => (
                    <li key={k}>
                      <span className={`badge ${k}`}>{STATUS_NAMES[k] ?? k}</span>
                      <b>{int(v)}</b>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="muted">Chưa có bài nào.</p>
              )}
            </div>
            <div className="adm-block">
              <h3>
                Theo band CEFR <span className="adm-seg-n">{int(banded)}</span>
              </h3>
              {banded > 0 && <p className="muted adm-block-note">Bài máy đã cho band, gồm cả bài chờ giảng viên duyệt.</p>}
              {Object.keys(byBand).length ? (
                // One A1–C2 scale, every band in its band colour, even the ones no answer reached yet.
                <div className="adm-band-bars">
                  {BANDS.map((b) => {
                    const n = Number(byBand[b] ?? 0);
                    return (
                      <div key={b} className="adm-band-bar">
                        <span className="band-chip" data-band={b}>
                          {b}
                        </span>
                        <span className="adm-band-track">
                          <span className="adm-band-fill" data-band={b} style={{ width: `${((n / most) * 100).toFixed(1)}%` }} />
                        </span>
                        <b>{int(n)}</b>
                      </div>
                    );
                  })}
                </div>
              ) : (
                <p className="muted">Chưa có bài nào được chấm xong.</p>
              )}
            </div>
          </div>
        </>
      )}
    </Panel>
  );
}
