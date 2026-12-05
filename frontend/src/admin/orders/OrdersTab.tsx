import { useQuery } from "@tanstack/react-query";
import { Fragment, useState } from "react";
import { api } from "../../api/client";
import type { Order, OrderDay, OrderStatus } from "../../api/types";
import { dayMonth, dong, int, vnShort } from "../../lib/format";
import { Badge, Empty, ErrorBox, Loading, Panel, Stat } from "../../ui/Panel";
import { keys } from "../queries";

const STATUSES: [OrderStatus | "", string][] = [
  ["", "Tất cả"],
  ["paid", "Đã trả"],
  ["pending", "Đang chờ"],
  ["expired", "Hết hạn"],
  ["cancelled", "Đã huỷ"],
  ["failed", "Lỗi"],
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

/** D099: the run-pack orders, the money of each of the last 14 days, and what the gateway said. */
export function OrdersTab() {
  const [status, setStatus] = useState<OrderStatus | "">("");
  const q = useQuery({
    queryKey: keys.orders(status),
    queryFn: () => api.get("/api/v1/admin/credit-orders", { query: { status } }),
    placeholderData: (prev) => prev,
  });
  const d = q.data;

  if (q.isPending) return <Panel icon="chart" title="Doanh thu"><Loading rows={4} /></Panel>;
  if (q.isError) return <Panel icon="chart" title="Doanh thu"><ErrorBox error={q.error} retry={() => q.refetch()} /></Panel>;
  if (!d) return null;
  if (!d.on_sale && !d.orders?.length)
    return (
      <Panel icon="chart" title="Doanh thu">
        <Empty>Chưa bán gói lượt trên bản triển khai này.</Empty>
      </Panel>
    );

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
          <Stat value={dong(today.revenue_vnd)} label={`Hôm nay · ${today.paid} đơn`} />
          <Stat value={dong(total)} label={`${d.days.length} ngày`} />
          <Stat value={int(d.counts.paid ?? 0)} label="Đơn đã trả" />
          <Stat value={int(waiting)} label="Đang chờ" attention={waiting > 0} />
        </div>
        <RevenueChart days={d.days} />
      </Panel>
      <Panel icon="clipboard" title="Danh sách đơn" titleId="order-list-h">
        <div className="adm-chipbar" role="group" aria-label="Lọc theo trạng thái">
          {STATUSES.map(([value, label]) => (
            <button key={value || "all"} type="button" aria-pressed={status === value} onClick={() => setStatus(value)}>
              {label}
              {value && d.counts[value] ? <span className="adm-seg-n">{int(d.counts[value])}</span> : null}
            </button>
          ))}
        </div>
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
              {d.orders.length ? (
                d.orders.map((o) => <OrderRow key={o.order_id} o={o} />)
              ) : (
                <tr>
                  <td colSpan={6} className="muted">
                    Không có đơn nào.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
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
          <button type="button" className="link-button adm-mono" aria-expanded={open} onClick={() => setOpen((v) => !v)}>
            {o.order_id}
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
  if (!events.length) return <p className="muted">Chưa có sự kiện.</p>;
  return (
    <ol className="adm-timeline">
      {events.map((e, i) => {
        const x = e.detail ?? {};
        const facts = [x.outcome, x.code, x.reference, x.via, x.amount != null ? dong(x.amount) : ""].filter(Boolean) as string[];
        return (
          <li key={i} className={e.kind === "rejected" ? "bad" : x.applied ? "ok" : undefined}>
            <b>{KINDS[e.kind] ?? e.kind}</b>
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
