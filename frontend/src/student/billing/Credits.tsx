// "Lượt của tôi" (D049, D053, D114): the balance and where each run comes from, the
// monthly plans, the run packs, the ledger of runs spent, and the orders.
//
// Two services answer: metering for the balance and the ledger, billing for the
// plans, packs and orders. A purchase is paid on the gateway's own page; runs reach
// the wallet when the payment is settled, not when this page says so.
import { useEffect, useRef, useState, type KeyboardEvent, type ReactNode } from "react";
import { HISTORY_PAGE_SIZE, useBillingHistory, useCreditPacks, useWallet } from "./queries";
import { useBillingMutations } from "./useBillingMutations";
import { ALL_DAYS, ListPager, PeriodFilter, type PeriodValue } from "../../ui/PeriodFilter";
import { Icon } from "../../ui/Icon";
import { Packs } from "./Packs";
import { Plans } from "./Plans";
import { ledgerView, dayMonth, num, ORDER_ICON, ORDER_PILL, totalOf, vnd, when } from "./model";
import { CostRule, Wallet, WalletSkeleton, WalletState } from "./Wallet";
import type { Attempt, Credits, CreditPacks, Order } from "./types";

type Tab = "ledger" | "orders";

export function CreditsScreen() {
  const credits = useWallet();
  const packs = useCreditPacks();
  const { placeOrder, pending, failure } = useBillingMutations();

  const [tab, setTab] = useState<Tab>(() =>
    new URLSearchParams(location.search).get("tab") === "orders" ? "orders" : "ledger",
  );
  const [period, setPeriod] = useState<PeriodValue>(ALL_DAYS);
  const [pages, setPages] = useState({ ledger: 0, orders: 0 });
  const [chosen, setChosen] = useState("");
  const ledgerTab = useRef<HTMLButtonElement>(null);
  const ordersTab = useRef<HTMLButtonElement>(null);

  const c = credits.isSuccess && credits.data.metering ? credits.data : null;
  const pk = c && packs.isSuccess ? packs.data : null;
  const onSale = !!pk?.on_sale;
  const offer = pk?.plan_offer ?? null;
  const gateways = pk?.gateways ?? [];
  const gateway = gateways.find((g) => g.name === chosen)?.name ?? gateways[0]?.name ?? "";
  const showOrders = !!pk && (onSale || !!offer);
  const active: Tab = showOrders ? tab : "ledger";
  const historyPages = useBillingHistory(period.range, pages, active, !!c && !packs.isPending);
  const activeHistory = historyPages[active];
  const entries = historyPages.ledger.data?.items ?? [];
  const orders = historyPages.orders.data?.items ?? [];
  const lastPage = activeHistory.data ? Math.max(0, Math.ceil(activeHistory.data.total / HISTORY_PAGE_SIZE) - 1) : null;
  const walletFailed = credits.isError && !credits.isFetching;

  // Reset a page that no longer exists when its server result arrives.
  if (lastPage !== null && pages[active] > lastPage) {
    setPages({ ...pages, [active]: lastPage });
  }

  const historyBody = (children: ReactNode) => {
    if (activeHistory.isError) {
      return (
        <div className="cr-empty" role="alert">
          <span>Chưa tải được danh sách.</span>
          <button type="button" className="cr-btn compact" onClick={() => void activeHistory.refetch()}>Thử lại</button>
        </div>
      );
    }
    if (activeHistory.isPending) return <div className="cr-empty" role="status">Đang tải danh sách…</div>;
    return children;
  };

  // The address shows the tab in use, so a reload or a shared link opens the same list.
  useEffect(() => {
    if (!c || packs.isPending) return;
    const q = new URLSearchParams(location.search);
    if (active === "orders") q.set("tab", "orders");
    else q.delete("tab");
    history.replaceState(null, "", q.toString() ? `?${q}` : location.pathname);
  }, [active, c, packs.isPending]);

  const failureKey = failure?.key;
  // A refused order keeps the learner's place: the button that asked is focused again.
  useEffect(() => {
    if (failureKey) document.querySelector<HTMLElement>(`[data-order="${failureKey}"]`)?.focus();
  }, [failureKey]);

  function handleOrder(attempt: Attempt) {
    if (!pk || !gateway || pending) return;
    placeOrder({ attempt, gateway });
  }

  const failedIn = (area: Attempt["area"]) => (failure && failure.area === area ? failure : null);
  const retry = () => {
    if (failure) handleOrder({ area: failure.area, key: failure.key, req: failure.req });
  };

  function selectTab(next: Tab, focus: boolean) {
    setTab(next);
    if (focus) (next === "orders" ? ordersTab : ledgerTab).current?.focus();
  }

  function onTabKey(e: KeyboardEvent) {
    if (e.key !== "ArrowRight" && e.key !== "ArrowLeft") return;
    if (!showOrders) return;
    selectTab(active === "ledger" ? "orders" : "ledger", true);
  }

  // Thanh phan trang nam trong panel dang mo, nhu trang credits.js cu (SCRUM-212).
  const pager = c && activeHistory.isSuccess && (
    <ListPager
      label={active === "ledger" ? "Trang lượt đã dùng" : "Trang đơn mua lượt"}
      page={pages[active]}
      size={HISTORY_PAGE_SIZE}
      shown={activeHistory.data.items.length}
      total={activeHistory.data.total}
      onPage={(page) => setPages((current) => ({ ...current, [active]: page }))}
    />
  );

  return (
    <div className="cr-page">
      <header className="cr-head">
        <h1>Lượt của tôi</h1>
      </header>

      {walletFailed ? (
        <WalletState icon="alert" title="Không tải được số lượt" body="Kiểm tra kết nối mạng rồi thử lại.">
          <button type="button" className="cr-btn primary compact" id="retry-load" onClick={() => void credits.refetch()}>
            <Icon name="refresh" /> Thử lại
          </button>
        </WalletState>
      ) : !credits.isSuccess || (credits.data.metering && packs.isPending) ? (
        <WalletSkeleton />
      ) : !c ? (
        <WalletState icon="info" title="Bản triển khai này không tính lượt" body="Mọi bài nói đều được chấm, không cần mua lượt." />
      ) : (
        <Wallet c={c} />
      )}

      {c && !packs.isPending && <CostRule c={c} />}

      <div id="notices">
        {c && !packs.isPending && (
          <Notices
            c={c}
            pk={pk}
            onSale={onSale}
            hasOffer={!!offer}
            onOpenOrders={() => {
              selectTab("orders", true);
              document.getElementById("history-card")?.scrollIntoView({ behavior: "smooth" });
            }}
          />
        )}
      </div>

      {offer && (
        <Plans
          offer={offer}
          canPay={gateways.length > 0}
          pending={pending}
          failure={failedIn("plans")}
          onOrder={handleOrder}
          onRetry={retry}
        />
      )}

      {onSale && (
        <Packs
          packs={pk?.packs ?? []}
          gateways={gateways}
          gateway={gateway}
          onGateway={setChosen}
          pending={pending}
          failure={failedIn("packs")}
          onOrder={handleOrder}
          onRetry={retry}
        />
      )}

      <section className="cr-card cr-history" id="history-card" aria-label="Lịch sử lượt và đơn mua" hidden={!c || packs.isPending}>
        <div className="cr-tabs" role="tablist" aria-label="Lịch sử" onKeyDown={onTabKey}>
          <button
            ref={ledgerTab}
            type="button"
            role="tab"
            id="tab-ledger"
            aria-controls="panel-ledger"
            aria-selected={active === "ledger"}
            tabIndex={active === "ledger" ? 0 : -1}
            onClick={() => selectTab("ledger", false)}
          >
            Lượt đã dùng gần đây
          </button>
          <button
            ref={ordersTab}
            type="button"
            role="tab"
            id="tab-orders"
            aria-controls="panel-orders"
            aria-selected={active === "orders"}
            tabIndex={active === "orders" ? 0 : -1}
            hidden={!showOrders}
            onClick={() => selectTab("orders", false)}
          >
            Đơn mua lượt
          </button>
        </div>

        <div id="history-filter">
          <PeriodFilter value={period} onChange={(next) => {
            setPeriod(next);
            setPages({ ledger: 0, orders: 0 });
          }} />
        </div>
        <div role="tabpanel" id="panel-ledger" aria-labelledby="tab-ledger" hidden={active !== "ledger"}>
          {c && active === "ledger" && historyBody(entries.length ? (
              <>
                <div className="cr-list-head" aria-hidden="true">
                  <span>Thời gian</span>
                  <span>Nội dung</span>
                  <span>Số lượt</span>
                </div>
                <ul className="cr-list">
                  {entries.map((e, i) => {
                    const v = ledgerView(e);
                    return (
                      <li key={`${e.created_at}-${i}`} className="cr-row">
                        <span className="mark">
                          <Icon name={v.icon} />
                        </span>
                        <span className="when">{when(e.created_at)}</span>
                        <span className="what">
                          <b>{v.title}</b>
                          <small>{v.note}</small>
                        </span>
                        <span className={`cr-amt ${v.kind}`}>
                          {v.sign}
                          {v.amount} lượt
                        </span>
                      </li>
                    );
                  })}
                </ul>
              </>
            ) : (
              <div className="cr-empty">
                <Icon name="inbox" />
                <span>{period.kind === "all" ? "Chưa có bài nào được tính lượt." : "Không có mục nào trong khoảng này."}</span>
              </div>
            ))}
          {active === "ledger" && pager}
        </div>

        <div role="tabpanel" id="panel-orders" aria-labelledby="tab-orders" hidden={active !== "orders"}>
          {c && active === "orders" && historyBody(orders.length ? (
              <ul className="cr-list">
                {orders.map((o) => (
                  <OrderRow key={o.order_id} o={o} />
                ))}
              </ul>
            ) : (
              <div className="cr-empty">
                <Icon name="file-check" />
                <span>{period.kind === "all" ? "Chưa có đơn mua lượt." : "Không có mục nào trong khoảng này."}</span>
              </div>
            ))}
          {active === "orders" && pager}
        </div>
      </section>
    </div>
  );
}

/** One order in "Đơn mua lượt". Paid orders keep their receipt (D131). */
function OrderRow({ o }: { o: Order }) {
  return (
    <li className="cr-order">
      <span className="mark">
        <Icon name={ORDER_ICON[o.status] ?? "x"} />
      </span>
      <span className="what">
        <b>
          {o.plan_name} · {vnd(o.amount_vnd)}
        </b>
        <small>
          <span className={`cr-badge ${ORDER_PILL[o.status] ?? "off"}`}>{o.status_name}</span>
          {o.status === "paid" && !o.credited && <span className="cr-badge pending">Đang cộng lượt</span>}
          <span>{when(o.created_at)}</span>
        </small>
      </span>
      <span className="side">
        {o.status === "paid" && (
          <a className="cr-btn compact" href={`/billing/orders/${encodeURIComponent(o.order_id)}/receipt`}>
            <Icon name="file-check" /> Biên nhận
          </a>
        )}
      </span>
    </li>
  );
}

/** The notes above the offers: email not verified, runs used up, a plan awaiting payment, sales paused. */
function Notices({
  c,
  pk,
  onSale,
  hasOffer,
  onOpenOrders,
}: {
  c: Credits;
  pk: CreditPacks | null;
  onSale: boolean;
  hasOffer: boolean;
  onOpenOrders: () => void;
}) {
  const planAwaitingPayment = !!pk?.orders?.some((o) => o.order_type === "plan" && o.status === "pending");
  return (
    <>
      {c.free_locked && (
        <a className="cr-notice info" href="/account#email-card">
          <Icon name="message" />
          <div>
            <b>Xác minh email để nhận {num(c.free_runs_per_cycle)} lượt miễn phí mỗi tháng</b>
            <span>Lượt miễn phí đang bị khóa tới khi email được xác minh.</span>
          </div>
          <Icon name="chevron-right" />
        </a>
      )}
      {totalOf(c) === 0 && !c.free_locked && (
        <div className="cr-notice warn">
          <Icon name="alert" />
          <div>
            <b>Bạn đã dùng hết lượt</b>
            <span>
              {onSale ? "Chọn một gói bên dưới để luyện tiếp." : `Lượt miễn phí làm mới vào ${dayMonth(c.free_runs_renew_on)}.`}
            </span>
          </div>
        </div>
      )}
      {pk && hasOffer && planAwaitingPayment && (
        <div className="cr-notice warn">
          <Icon name="clock" />
          <div>
            <b>Đang chờ thanh toán gói tháng</b>
            <span>
              Bạn có một đơn gói tháng chưa thanh toán.{" "}
              <a
                href="#panel-orders"
                data-open-orders
                onClick={(e) => {
                  e.preventDefault();
                  onOpenOrders();
                }}
              >
                Xem đơn mua lượt
              </a>
            </span>
          </div>
        </div>
      )}
      {pk && !onSale && !hasOffer && (
        <div className="cr-notice off">
          <Icon name="ban" />
          <div>
            <b>Tạm ngừng bán gói</b>
            <span>Hiện chưa thể mua hoặc gia hạn gói. Lượt đang có vẫn dùng bình thường.</span>
          </div>
        </div>
      )}
      {!pk && (
        <div className="cr-notice off">
          <Icon name="alert" />
          <div>
            <b>Chưa tải được gói mua lượt</b>
            <span>Tải lại trang để xem gói và đơn mua.</span>
          </div>
        </div>
      )}
    </>
  );
}
