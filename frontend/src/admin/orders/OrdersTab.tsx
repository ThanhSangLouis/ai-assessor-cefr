import { useQuery } from "@tanstack/react-query";
import { Fragment, useEffect, useState } from "react";
import { api } from "../../api/client";
import type { Order, OrderDay, OrderStatus } from "../../api/types";
import { dayMonth, dong, int, vnShort } from "../../lib/format";
import { Icon } from "../../ui/Icon";
import { Pager } from "../../ui/Pager";
import { Badge, Dong, Empty, ErrorBox, Loading, Panel, Stat } from "../../ui/Panel";
import { Select } from "../../ui/Select";
import { ALL_ORDERS, keys, ORDER_PAGE_SIZE, useOrders, type OrderFilter } from "../queries";

// The same words the server gives each order (billing/order_state.py), so the filter
// and the rows it keeps read alike.
const STATUS_NAMES: Record<OrderStatus, string> = {
  paid: "Đã thanh toán",
  pending: "Chờ thanh toán",
  expired: "Hết hạn chờ",
  cancelled: "Đã huỷ",
  failed: "Không thành công",
};
// Placed in the last N days, today included; 0 is every day.
const PERIODS: [days: number, label: string][] = [
  [0, "Tất cả"],
  [1, "Hôm nay"],
  [7, "7 ngày"],
  [30, "30 ngày"],
];
const PILL: Partial<Record<OrderStatus, string>> = { paid: "COMPLETED", pending: "REVIEW_REQUIRED", failed: "FAILED" };
// How an event reached the order, for its timeline.
const KINDS: Record<string, string> = {
  created: "Tạo đơn",
  checkout: "Mở cổng",
  return: "Người mua quay về",
  notify: "Webhook",
  reconcile: "Tự đối soát",
  credited: "Cộng lượt",
  rejected: "Từ chối",
};
const SEARCH_WAIT_MS = 300;

/**
 * D099: the money of each of the last 14 days, then the orders. The list is the
 * server's, a page at a time (SCRUM-172): the search (an order's code, or the
 * buyer's name or email), the period and the status are sent with each request.
 */
export function OrdersTab() {
  const [filter, setFilter] = useState<OrderFilter>(ALL_ORDERS);
  // What is typed is sent once the typing pauses, so each letter is not a request.
  const [typed, setTyped] = useState("");
  useEffect(() => {
    const wait = setTimeout(() => setFilter((f) => (f.q === typed.trim() ? f : { ...f, q: typed.trim(), page: 1 })), SEARCH_WAIT_MS);
    return () => clearTimeout(wait);
  }, [typed]);
  const q = useOrders(filter);
  const d = q.data;

  if (q.isPending) return <Panel icon="chart" title="Doanh thu"><Loading rows={4} /></Panel>;
  if (q.isError) return <Panel icon="chart" title="Doanh thu"><ErrorBox error={q.error} retry={() => q.refetch()} /></Panel>;
  if (!d) return null;
  // With billing off the server answers only { on_sale: false }: no orders, no counts.
  const every = Object.values(d.counts ?? {}).reduce((s, n) => s + (n ?? 0), 0);
  if (!d.on_sale && !every)
    return (
      <Panel icon="chart" title="Doanh thu">
        <Empty>Chưa bán gói lượt.</Empty>
      </Panel>
    );

  const change = (patch: Partial<OrderFilter>) => setFilter((f) => ({ ...f, page: 1, ...patch }));
  const clear = () => {
    setTyped("");
    setFilter(ALL_ORDERS);
  };
  const narrowed = !!(filter.status || filter.q || filter.days);
  const today = d.days[d.days.length - 1] ?? { paid: 0, revenue_vnd: 0, date: "" };
  const total = d.days.reduce((s, x) => s + x.revenue_vnd, 0);
  const waiting = d.counts.pending ?? 0;
  return (
    <>
      <Panel
        icon="chart"
        title="Doanh thu"
        titleId="orders-h"
        actions={d.live ? <Badge tone="COMPLETED">Tiền thật</Badge> : <Badge>Chế độ thử</Badge>}
      >
        <div className="adm-stats">
          <Stat value={<Dong value={today.revenue_vnd} />} label="Hôm nay" />
          <Stat value={<Dong value={total} />} label={`${d.days.length} ngày`} />
          <Stat value={int(d.counts.paid ?? 0)} label={STATUS_NAMES.paid} />
          <Stat value={int(waiting)} label={STATUS_NAMES.pending} attention={waiting > 0} />
        </div>
        <RevenueChart days={d.days} />
      </Panel>
      <Panel icon="clipboard" title="Danh sách đơn" titleId="order-list-h">
        <div className="adm-toolbar">
          <div className="adm-search">
            <Icon name="search" />
            <label className="visually-hidden" htmlFor="order-search">
              Tìm theo mã đơn hoặc người mua
            </label>
            <input
              id="order-search"
              type="search"
              placeholder="Tìm theo mã đơn hoặc người mua"
              autoComplete="off"
              maxLength={80}
              value={typed}
              onChange={(e) => setTyped(e.target.value)}
            />
          </div>
          <div className="adm-seg" role="group" aria-label="Lọc theo thời gian">
            {PERIODS.map(([days, label]) => (
              <button key={days} type="button" aria-pressed={filter.days === days} onClick={() => change({ days })}>
                {label}
              </button>
            ))}
          </div>
          <Select<OrderStatus | "">
            label="Lọc theo trạng thái"
            value={filter.status as OrderStatus | ""}
            onChange={(status) => change({ status })}
            options={[
              { value: "", label: "Mọi trạng thái", count: every },
              ...(Object.entries(STATUS_NAMES) as [OrderStatus, string][]).map(([k, v]) => ({ value: k, label: v, count: d.counts[k] ?? 0 })),
            ]}
          />
        </div>

        <div id="orders-body" aria-live="polite" aria-busy={q.isFetching}>
          {d.orders.length ? (
            <div className="table-scroll adm-table-wrap">
              <table className="adm-table order-table">
                <thead>
                  <tr>
                    <th>Mã đơn</th>
                    <th>Người mua</th>
                    <th className="num">Lượt</th>
                    <th className="num">Số tiền</th>
                    <th>Trạng thái</th>
                    <th>Lúc</th>
                  </tr>
                </thead>
                <tbody>
                  {d.orders.map((o) => (
                    <OrderRow key={o.order_id} o={o} />
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <div className="adm-empty">
              <Icon name="clipboard" />
              <div>
                <p>{narrowed ? "Không có đơn nào khớp." : "Chưa có đơn nào."}</p>
                {narrowed && (
                  <button type="button" className="secondary small" onClick={clear}>
                    Bỏ lọc
                  </button>
                )}
              </div>
            </div>
          )}
        </div>

        <Pager
          label="Trang danh sách đơn"
          page={d.page - 1}
          pageSize={d.page_size ?? ORDER_PAGE_SIZE}
          shown={d.orders.length}
          total={d.total}
          onPage={(page) => setFilter((f) => ({ ...f, page: page + 1 }))}
        />
      </Panel>
    </>
  );
}

function OrderRow({ o }: { o: Order }) {
  const [open, setOpen] = useState(false);
  return (
    <Fragment>
      <tr>
        <td>
          <button
            type="button"
            className="adm-disclose"
            aria-expanded={open}
            title="Tin cổng thanh toán gửi về đơn này"
            onClick={() => setOpen((v) => !v)}
          >
            <Icon name="chevron-right" />
            <span className="adm-mono">{o.order_id}</span>
          </button>
        </td>
        <td>{o.buyer}</td>
        <td className="num">{int(o.runs)}</td>
        <td className="num">{dong(o.amount_vnd)}</td>
        <td>
          <span className="adm-chips">
            <Badge tone={PILL[o.status] ?? ""}>{o.status_name}</Badge>
            {!o.live && <Badge>thử</Badge>}
          </span>
        </td>
        <td className="muted">{vnShort(o.created_at)}</td>
      </tr>
      {open && (
        <tr className="adm-subrow">
          <td colSpan={6}>
            <OrderEvents id={o.order_id} />
          </td>
        </tr>
      )}
    </Fragment>
  );
}

function OrderEvents({ id }: { id: string }) {
  const q = useQuery({
    queryKey: keys.orderEvents(id),
    queryFn: () => api.get("/api/v1/admin/credit-orders/{order_id}/events", { slots: { order_id: id } }),
  });
  if (q.isPending) return <Loading rows={1} />;
  if (q.isError) return <p className="muted">Không đọc được.</p>;
  const events = q.data.events;
  // SCRUM-182: an order nobody paid yet has heard nothing from the gateway; say that, not "no events".
  if (!events.length) return <p className="muted">Cổng thanh toán chưa gửi tin nào về đơn này.</p>;
  return (
    <ol className="adm-timeline" aria-label="Tin từ cổng thanh toán">
      {events.map((e, i) => {
        const x = e.detail ?? {};
        const facts = [x.outcome, x.code, x.reference, x.via, x.amount != null ? dong(x.amount) : ""].filter(Boolean) as string[];
        return (
          <li key={i} className={e.event_type === "rejected" ? "bad" : x.applied ? "ok" : undefined}>
            <b>{KINDS[e.event_type] ?? e.event_type}</b>
            {e.repeats ? <Badge>×{e.repeats + 1}</Badge> : null}
            <span className="muted"> {vnShort(e.created_at)}</span>{" "}
            {facts.map((f) => (
              <code key={f}>{f}</code>
            ))}
          </li>
        );
      })}
    </ol>
  );
}

/** One bar a day of paid revenue, the newest on the right; every bar names its figure. */
function RevenueChart({ days }: { days: OrderDay[] }) {
  const top = Math.max(1, ...days.map((d) => d.revenue_vnd));
  return (
    <ol className="adm-bars" aria-label={`Doanh thu ${days.length} ngày`}>
      {days.map((d) => {
        const tip = `${dayMonth(d.date)}: ${d.paid} đơn, ${dong(d.revenue_vnd)}`;
        return (
          <li key={d.date} title={tip}>
            <span className={`adm-bar${d.revenue_vnd ? "" : " empty"}`} style={{ height: `${Math.round((d.revenue_vnd / top) * 100)}%` }} />
            <small>{dayMonth(d.date)}</small>
            <span className="visually-hidden">{tip}</span>
          </li>
        );
      })}
    </ol>
  );
}
