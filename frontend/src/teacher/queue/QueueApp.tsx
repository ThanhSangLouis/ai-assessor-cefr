// The review queue (FR-29, D071): the responses the machine was not sure of, oldest first.
// Two views of the same rows, the week sheet (default) and a table, filtered by flag reason
// and by who is looking. The table pages; "Duyệt bài tiếp theo" opens the oldest response
// nobody holds. Names are text in React, so a student's name cannot run script here.
import { useState } from "react";
import { reasonName } from "../../student/legacy";
import { localTime } from "../../lib/format";
import { notify } from "../../lib/shell";
import { PAGE_SIZE, Pager, usePaging } from "../../ui/Pager";
import { TableScroll } from "../../ui/TableScroll";
import { Loading, PageHead } from "../PageHead";
import { loadError } from "../support";
import type { QueueRow } from "../types";
import { nextFree, visibleRows, waited, type Filters, type Reasons } from "./rules";
import { useLiveRefresh, useQueue, useReasons, useRefresh, useTaskNames } from "./useQueue";
import { WeekSheet, type Names } from "./WeekSheet";

const VIEW_KEY = "su-queue-view";
type View = "week" | "table";

function keptView(): View {
  try {
    return localStorage.getItem(VIEW_KEY) === "table" ? "table" : "week";
  } catch {
    return "week"; // no storage: the default view
  }
}

// AC-09.2 again: a rejected or failed response shows no score and no band.
const NO_SCORE = ["REJECTED", "FAILED"];

function Result({ r }: { r: QueueRow }) {
  if (NO_SCORE.includes(r.status)) return <span className="muted">Không áp dụng</span>;
  if (r.overall_0_6 == null) return <span className="muted">Máy chưa chấm</span>;
  return (
    <>
      {r.overall_band ? (
        <>
          <span className="band-chip" data-band={r.overall_band}>
            {r.overall_band}
          </span>{" "}
        </>
      ) : (
        <b>— </b>
      )}
      <span className="muted">{Number(r.overall_0_6).toFixed(2)}</span>
    </>
  );
}

export function QueueApp() {
  const queue = useQueue();
  const names = useTaskNames().data as Names | undefined;
  const refresh = useRefresh();
  useLiveRefresh();
  const [view, setView] = useState<View>(keptView);
  const [filters, setFilters] = useState<Filters>({ reason: "", lock: "" });

  const rows = queue.data ?? [];
  const reasons = useReasons(rows);
  const seen = Array.from(new Set(Object.values(reasons).flat())).sort();
  const visible = visibleRows(rows, reasons, filters);
  const paging = usePaging(visible, PAGE_SIZE);
  const free = nextFree(rows);

  const chooseView = (v: View) => {
    setView(v);
    try {
      localStorage.setItem(VIEW_KEY, v);
    } catch {
      /* kept for this page only */
    }
  };
  const filter = (patch: Partial<Filters>) => {
    setFilters((f) => ({ ...f, ...patch }));
    paging.setPage(0);
  };

  const oldest = rows[0];
  const lede = oldest
    ? `${rows.length} bài chờ · lâu nhất ${waited(oldest.created_at).replace("chờ ", "")}. Mọi lần sửa được ghi lại kèm lý do.`
    : "Bài máy chưa chắc chắn. Mọi lần sửa được ghi lại kèm lý do.";

  return (
    <>
      <PageHead
        icon="inbox"
        title="Hàng đợi duyệt"
        lede={lede}
        tools={
          <div className="button-row head-tools">
            <div className="view-switch" role="group" aria-label="Cách xem">
              {(["week", "table"] as View[]).map((v) => (
                <button key={v} type="button" aria-pressed={view === v} onClick={() => chooseView(v)}>
                  {v === "week" ? "Tuần" : "Bảng"}
                </button>
              ))}
            </div>
            <button type="button" className="secondary" onClick={() => void refresh()}>
              Tải lại
            </button>
            <a
              className="button"
              href={free ? `/teach/review/${encodeURIComponent(free.response_id)}` : "/teach/review"}
              aria-disabled={free ? undefined : "true"}
              onClick={(e) => {
                if (!free) {
                  e.preventDefault();
                  notify("Không còn bài nào chưa có người duyệt.", "info");
                }
              }}
            >
              Duyệt bài tiếp theo
            </a>
          </div>
        }
      />
      <section className="card" aria-labelledby="queue-h">
        <h2 id="queue-h" className="visually-hidden">
          Bài chờ duyệt <span className="count">{rows.length}</span>
        </h2>
        {queue.isPending ? (
          <Loading />
        ) : queue.isError ? (
          <p className="error">{loadError(queue.error, "hàng đợi duyệt")}</p>
        ) : !rows.length ? (
          <div className="empty-state">
            <h2>Hàng đợi trống</h2>
            <p>Không có bài nào chờ duyệt. Bài mới sẽ tự xuất hiện ở đây khi hệ thống gắn cờ vì không đủ chắc chắn.</p>
            <div className="button-row">
              <a className="button secondary" href="/teach/stats">
                Xem thống kê lớp
              </a>
            </div>
          </div>
        ) : (
          <>
            <div className="filter-bar">
              <div className="filter">
                <label htmlFor="filter-reason">Lý do gắn cờ</label>
                <select id="filter-reason" value={filters.reason} onChange={(e) => filter({ reason: e.target.value })}>
                  <option value="">Tất cả lý do</option>
                  {seen.map((c) => (
                    <option key={c} value={c}>
                      {reasonName(c)}
                    </option>
                  ))}
                </select>
              </div>
              <div className="filter">
                <label htmlFor="filter-lock">Người đang xem</label>
                <select id="filter-lock" value={filters.lock} onChange={(e) => filter({ lock: e.target.value as Filters["lock"] })}>
                  <option value="">Cả bài đang có người xem</option>
                  <option value="free">Chỉ bài chưa ai xem</option>
                </select>
              </div>
              <p className="result-count">{visible.length < rows.length ? `Hiện ${visible.length} / ${rows.length} bài` : ""}</p>
            </div>
            {!visible.length ? (
              <div className="empty-state">
                <h2>Không có bài nào khớp bộ lọc</h2>
                <p>Hãy nới bộ lọc lý do gắn cờ hoặc người đang xem để thấy thêm bài.</p>
                <div className="button-row">
                  <button type="button" className="secondary" onClick={() => filter({ reason: "", lock: "" })}>
                    Bỏ mọi bộ lọc
                  </button>
                </div>
              </div>
            ) : view === "week" ? (
              <WeekSheet rows={visible} reasons={reasons} names={names ?? {}} now={queue.dataUpdatedAt} />
            ) : (
              <QueueTable rows={paging.shown} reasons={reasons} names={names ?? {}} />
            )}
            {view === "table" && visible.length > 0 && (
              <Pager at={paging.at} pages={paging.pages} total={visible.length} from={paging.from} count={paging.shown.length} onPage={paging.setPage} label="Trang hàng đợi duyệt" />
            )}
          </>
        )}
      </section>
    </>
  );
}

function QueueTable({ rows, reasons, names }: { rows: readonly QueueRow[]; reasons: Reasons; names: Names }) {
  return (
    <TableScroll label="Bài chờ duyệt">
      <table className="queue-table">
        <thead>
          <tr>
            <th>Bài nộp</th>
            <th>Máy chấm</th>
            <th>Lý do gắn cờ</th>
            <th>Xử lý</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => {
            const href = `/teach/review/${encodeURIComponent(r.response_id)}`;
            const why = reasons[r.response_id];
            return (
              <tr key={r.response_id} className={r.locked_by ? "is-locked" : undefined}>
                <td>
                  <b>{r.student_name || "Học viên"}</b>
                  <span className="cell-sub">{names[r.task_id]?.title || "Đề"}</span>
                  <span className="cell-sub">
                    <span title={localTime(r.created_at)}>{waited(r.created_at)}</span> · <a href={`/responses/${encodeURIComponent(r.response_id)}`}>Xem báo cáo</a>
                  </span>
                </td>
                <td>
                  <Result r={r} />
                </td>
                <td>
                  {why === undefined ? (
                    <span className="muted">đang tải…</span>
                  ) : why.length ? (
                    why.map((c) => (
                      <span key={c} className="badge">
                        {reasonName(c)}
                      </span>
                    ))
                  ) : (
                    <span className="muted">—</span>
                  )}
                </td>
                <td className="action-cell">
                  {r.locked_by ? (
                    <>
                      <a className="button small secondary" href={href}>
                        Xem
                      </a>
                      <span className="muted lock-note">Đang được {r.locked_by} duyệt</span>
                    </>
                  ) : (
                    <a className="button small" href={href}>
                      Duyệt
                    </a>
                  )}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </TableScroll>
  );
}
