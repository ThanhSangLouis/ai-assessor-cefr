// The review queue (FR-29, D071): the responses the machine was not sure of, oldest first.
// Two views of the same rows, the calendar (default) and a table. SCRUM-172: which days are
// on screen (a day, a week, a month, any range); SCRUM-182: one class at a time and one
// filter, the flag reason. The table pages; "Duyệt bài tiếp theo" opens the oldest response
// nobody holds. Names are text in React, so a student's name cannot run script here.
import { useState } from "react";
import { reasonName } from "../../student/legacy";
import { localTime } from "../../lib/format";
import { notify } from "../../lib/shell";
import { Icon } from "../../ui/Icon";
import { ClassFilter, NO_CLASS, useClassChoice } from "../ClassFilter";
import { PAGE_SIZE, TablePager, usePaging } from "../Paging";
import { Loading, PageHead } from "../PageHead";
import { TableScroll } from "../../ui/TableScroll";
import { loadError } from "../support";
import type { QueueRow } from "../types";
import { Calendar, type Names } from "./Calendar";
import {
  PERIODS,
  byReason,
  daysOf,
  dayMonth,
  inRange,
  isoDay,
  nextFree,
  outside,
  periodUnit,
  rangeLabel,
  rangeOf,
  reasonsSeen,
  startOfDay,
  stepAnchor,
  waited,
  type Custom,
  type Period,
} from "./rules";
import { useLiveRefresh, useQueue, useRefresh, useTaskNames } from "./useQueue";

const VIEW_KEY = "su-queue-view";
const PERIOD_KEY = "su-queue-period";
type View = "calendar" | "table";

/** The calendar is the default; the choice is kept per browser. */
function keptView(): View {
  try {
    return localStorage.getItem(VIEW_KEY) === "table" ? "table" : "calendar";
  } catch {
    return "calendar"; // no storage: the default view
  }
}

/** A reload on "Tùy chọn" starts from the last seven days. */
function keptPeriod(): Period {
  try {
    const kept = localStorage.getItem(PERIOD_KEY);
    if (kept === "day" || kept === "week" || kept === "month") return kept;
  } catch {
    /* no storage: the default */
  }
  return "week";
}

const keep = (key: string, value: string) => {
  try {
    localStorage.setItem(key, value);
  } catch {
    /* kept for this page only */
  }
};

// AC-09.2 again: a rejected or failed response shows no score and no band.
const NO_SCORE = ["REJECTED", "FAILED"];

function Result({ r }: { r: QueueRow }) {
  if (NO_SCORE.includes(r.status)) return <span className="muted">Không áp dụng</span>;
  if (r.overall_score == null) return <span className="muted">Máy chưa chấm</span>;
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
      <span className="muted">{Number(r.overall_score).toFixed(2)}</span>
    </>
  );
}

export function QueueApp({ isAdmin }: { isAdmin: boolean }) {
  const choice = useClassChoice(isAdmin, true);
  const queue = useQueue(choice.classId, choice.ready);
  const names = useTaskNames().data as Names | undefined;
  const refresh = useRefresh();
  useLiveRefresh();
  const [view, setView] = useState<View>(keptView);
  const [period, setPeriod] = useState<Period>(keptPeriod);
  const [anchor, setAnchor] = useState(() => startOfDay(Date.now()));
  const [custom, setCustom] = useState<Custom>({ from: "", to: "" });
  const [reason, setReason] = useState("");
  const [opened] = useState(() => Date.now());

  const rows = queue.data?.rows ?? [];
  const total = queue.data?.total ?? 0;
  const now = queue.dataUpdatedAt || opened;
  const span = rangeOf(period, anchor, custom);
  const days = daysOf(span);
  const seen = reasonsSeen(rows);
  // A reason that no waiting response carries any more filters nothing.
  const reasonNow = seen.includes(reason) ? reason : "";
  const afterReason = byReason(rows, reasonNow);
  const visible = afterReason.filter((r) => inRange(r, span));
  const hidden = outside(afterReason, span);
  const paging = usePaging(visible, PAGE_SIZE);
  const free = nextFree(rows);
  const hrefOf = (id: string) => `/teach/review/${encodeURIComponent(id)}` + (choice.classId ? `?class=${encodeURIComponent(choice.classId)}` : "");

  const chooseView = (v: View) => {
    setView(v);
    keep(VIEW_KEY, v);
  };
  const choosePeriod = (next: Period, day?: number) => {
    // A custom range starts as the range that was on screen.
    if (next === "custom" && period !== "custom") setCustom({ from: isoDay(span[0]), to: isoDay(span[1]) });
    setPeriod(next);
    if (day !== undefined) setAnchor(startOfDay(day));
    if (next !== "custom") keep(PERIOD_KEY, next);
    paging.setPage(0);
  };
  const step = (direction: 1 | -1) => {
    setAnchor((a) => stepAnchor(period, a, direction));
    paging.setPage(0);
  };

  const oldest = rows[0];
  const cut = total > rows.length ? `, đang hiện ${rows.length} bài cũ nhất` : "";
  const lede = oldest
    ? `${total} bài chờ${cut}, lâu nhất ${waited(oldest.created_at, now).replace("chờ ", "")}. Mọi lần sửa được ghi lại kèm lý do.`
    : "Bài máy chưa chắc chắn. Mọi lần sửa được ghi lại kèm lý do.";

  return (
    <>
      <PageHead
        row
        icon="inbox"
        title="Hàng đợi duyệt"
        lede={lede}
        tools={
          <div className="button-row head-tools" id="queue-tools">
            <ClassFilter choice={choice} isAdmin={isAdmin} id="filter-class" />
            <div className="view-switch" role="group" aria-label="Cách xem">
              {(["calendar", "table"] as View[]).map((v) => (
                <button key={v} type="button" aria-pressed={view === v} onClick={() => chooseView(v)}>
                  {v === "calendar" ? "Lịch" : "Bảng"}
                </button>
              ))}
            </div>
            <button type="button" className="secondary" id="queue-refresh" onClick={() => void refresh()}>
              Tải lại
            </button>
            <a
              className="button"
              id="next-review"
              href={free ? hrefOf(free.response_id) : "/teach/review"}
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
          Bài chờ duyệt <span className="count">{total}</span>
        </h2>
        {queue.isPending ? (
          <Loading />
        ) : queue.isError ? (
          <p className="error">{loadError(queue.error, "hàng đợi duyệt")}</p>
        ) : !rows.length ? (
          <div className="empty-state">
            <div className="empty-mark" aria-hidden="true">
              ✓
            </div>
            <h2>Hàng đợi trống</h2>
            <p>
              {choice.picked
                ? `Lớp ${choice.picked.name} không có bài nào chờ duyệt.`
                : choice.classId === NO_CLASS
                  ? "Không có bài chờ duyệt nào của sinh viên chưa có lớp."
                  : "Không có bài nào chờ duyệt. Bài mới sẽ tự xuất hiện ở đây khi hệ thống gắn cờ vì không đủ chắc chắn."}
            </p>
            <div className="button-row">
              <a className="button secondary" href={`/teach/stats${choice.picked ? `?class=${encodeURIComponent(choice.picked.class_id)}` : ""}`}>
                Xem thống kê lớp
              </a>
            </div>
          </div>
        ) : (
          <>
            <div className="filter-bar queue-bar" id="filters">
              <div className="view-switch" role="radiogroup" aria-label="Khoảng thời gian" id="period">
                {PERIODS.map((p) => (
                  <button key={p.value} type="button" role="radio" aria-checked={period === p.value} onClick={() => choosePeriod(p.value)}>
                    {p.label}
                  </button>
                ))}
              </div>
              {period === "custom" ? (
                <div className="range-custom" id="custom-range">
                  <label htmlFor="range-from">Từ</label>
                  <input type="date" id="range-from" value={custom.from} onChange={(e) => setCustom({ ...custom, from: e.target.value })} />
                  <label htmlFor="range-to">đến</label>
                  <input type="date" id="range-to" value={custom.to} onChange={(e) => setCustom({ ...custom, to: e.target.value })} />
                </div>
              ) : (
                <div className="range-step" id="range-step">
                  <button type="button" className="icon-only" id="range-prev" aria-label={`Lùi một ${periodUnit(period)}`} onClick={() => step(-1)}>
                    <Icon name="chevron-left" />
                  </button>
                  <button type="button" className="icon-only" id="range-next" aria-label={`Tới một ${periodUnit(period)}`} onClick={() => step(1)}>
                    <Icon name="chevron-right" />
                  </button>
                  <button type="button" className="secondary small" id="range-today" onClick={() => setAnchor(startOfDay(Date.now()))}>
                    Hôm nay
                  </button>
                </div>
              )}
              <b className="range-label" id="range-label" aria-live="polite">
                {rangeLabel(period, span, now)}
              </b>
              <span className="spacer" />
              {seen.length > 0 && (
                <div className="filter" id="reason-filter">
                  <label className="visually-hidden" htmlFor="filter-reason">
                    Lý do gắn cờ
                  </label>
                  <select
                    id="filter-reason"
                    value={reasonNow}
                    onChange={(e) => {
                      setReason(e.target.value);
                      paging.setPage(0);
                    }}
                  >
                    <option value="">Mọi lý do</option>
                    {seen.map((c) => (
                      <option key={c} value={c}>
                        {reasonName(c)}
                      </option>
                    ))}
                  </select>
                </div>
              )}
              <p className="result-count" id="filter-count">
                {visible.length} / {rows.length} bài
              </p>
            </div>
            {hidden && (
              <p className="queue-outside" id="outside-note">
                <span>
                  <b>{hidden.count}</b> bài chờ nằm ngoài khoảng này, cũ nhất nộp {dayMonth(hidden.oldestDay)}/{new Date(hidden.oldestDay).getFullYear()}.
                </span>
                <button type="button" className="link-button" onClick={() => choosePeriod("day", hidden.oldestDay)}>
                  Xem ngày đó
                </button>
              </p>
            )}
            {!visible.length ? (
              <div className="empty-state">
                <div className="empty-mark" aria-hidden="true">
                  ⌕
                </div>
                <h2>Không có bài nào khớp bộ lọc</h2>
                <p>Chọn khoảng ngày khác hoặc bỏ bộ lọc lý do gắn cờ để thấy thêm bài.</p>
                <div className="button-row">
                  <button
                    type="button"
                    className="secondary"
                    id="reset-filters"
                    onClick={() => {
                      setReason("");
                      setAnchor(startOfDay(Date.now()));
                      choosePeriod("week");
                    }}
                  >
                    Bỏ mọi bộ lọc
                  </button>
                </div>
              </div>
            ) : view === "calendar" ? (
              <Calendar rows={visible} days={days} names={names ?? {}} now={now} hrefOf={hrefOf} onDay={(d) => choosePeriod("day", d)} />
            ) : (
              <>
                <QueueTable rows={paging.shown} names={names ?? {}} now={now} hrefOf={hrefOf} />
                <TablePager at={paging.at} pages={paging.pages} total={visible.length} from={paging.from} count={paging.shown.length} onPage={paging.setPage} label="Trang hàng đợi duyệt" />
              </>
            )}
          </>
        )}
      </section>
    </>
  );
}

function QueueTable({ rows, names, now, hrefOf }: { rows: readonly QueueRow[]; names: Names; now: number; hrefOf: (id: string) => string }) {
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
            const href = hrefOf(r.response_id);
            const why = r.reasons ?? [];
            return (
              <tr key={r.response_id} className={r.locked_by ? "is-locked" : undefined}>
                <td>
                  <b>{r.student_name || "Học viên"}</b>
                  <span className="cell-sub">{names[r.task_id]?.title || "Đề"}</span>
                  <span className="cell-sub">
                    <span title={localTime(r.created_at)}>{waited(r.created_at, now)}</span> ·{" "}
                    <a className="open-link" href={`/responses/${encodeURIComponent(r.response_id)}`}>
                      Xem báo cáo
                      <Icon name="chevron-right" />
                    </a>
                  </span>
                </td>
                <td>
                  <Result r={r} />
                </td>
                <td>
                  {why.length ? (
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
