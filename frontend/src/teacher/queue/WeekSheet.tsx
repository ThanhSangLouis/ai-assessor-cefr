// Staff work laid out like the faculty timetable: the last seven days as columns, the
// hours of the day ruled down the side, every waiting response a block in its prompt's
// band colour, placed when it arrived and as tall as the recording is long. Being
// reviewed is an outline, waiting over three days is hatched: the state is in the
// form, not only the colour.
import { reasonName } from "../../student/legacy";
import type { QueueRow } from "../types";
import { DAY_MS, FIRST_HOUR, HOURS, LATE_DAYS, clock, placeColumn, startOfDay, waited, weekColumns, type Reasons } from "./rules";

const WEEKDAYS = ["CN", "T2", "T3", "T4", "T5", "T6", "T7"];
const hourPx = () => (window.matchMedia("(max-width: 720px)").matches ? 22 : 26);

export interface Names {
  [taskId: string]: { title: string; band: string } | undefined;
}

/** `now` is when the queue was last read, so the sheet moves on with a refresh and renders the same twice. */
export function WeekSheet({ rows, reasons, names, now }: { rows: readonly QueueRow[]; reasons: Reasons; names: Names; now: number }) {
  const hour = hourPx();
  const sheetH = HOURS * hour;
  const cols = weekColumns(rows, now);
  const today = startOfDay(now);
  const bandOf = (r: QueueRow) => names[r.task_id]?.band || r.overall_band || "";
  const laid = cols.map((c) => placeColumn(c, sheetH));
  const tallest = Math.max(sheetH, ...laid.map((l) => l.bottom));
  const used = Array.from(new Set(rows.map(bandOf).filter(Boolean))).sort();
  const nowD = new Date(now);
  const nowTop = ((nowD.getHours() + nowD.getMinutes() / 60 - FIRST_HOUR) / HOURS) * sheetH;
  const showNow = nowTop > 0 && nowTop < sheetH;
  const older = cols.find((c) => c.older);
  const firstDay = new Date(cols.find((c) => !c.older)?.day ?? today);

  return (
    <>
      <div className="tt-legend">
        {used.map((b) => (
          <span key={b}>
            <span className="band-chip" data-band={b}>
              {b}
            </span>
          </span>
        ))}
        <span className="tt-forms">
          <span>
            <i className="tt-key" />
            chờ
          </span>
          <span>
            <i className="tt-key is-held" />
            có người đang xem
          </span>
          <span>
            <i className="tt-key is-late" />
            chờ quá {LATE_DAYS} ngày
          </span>
          <span>cao theo độ dài bản ghi</span>
        </span>
      </div>
      <div className="tt-scroll" tabIndex={0} role="region" aria-label="Bài chờ theo ngày nộp" ref={(el) => {
          if (el) el.scrollLeft = el.scrollWidth;
        }}>
        <div className="tt" style={{ "--days": cols.length, "--hour": `${hour}px`, gridTemplateRows: `auto ${tallest}px` } as React.CSSProperties}>
          <div className="tt-corner" />
          {cols.map((c, i) => {
            if (c.older)
              return (
                <div key="older" className="tt-dayhead is-older">
                  Cũ hơn <small>{c.items.length}</small>
                </div>
              );
            const d = new Date(c.day ?? 0);
            const isToday = c.day === today;
            return (
              <div key={i} className={`tt-dayhead${isToday ? " is-today" : ""}`}>
                {WEEKDAYS[d.getDay()]}{" "}
                <small>
                  {d.getDate()}/{d.getMonth() + 1}
                  {isToday ? " · hôm nay" : ""}
                </small>
              </div>
            );
          })}
          <div className="tt-hours">
            {Array.from({ length: HOURS / 2 }, (_, i) => FIRST_HOUR + i * 2).map((hh) => (
              <span key={hh} style={{ top: (hh - FIRST_HOUR) * hour }}>
                {hh}:00
              </span>
            ))}
            {showNow && (
              <b className="tt-now-label" style={{ top: Math.round(nowTop) }}>
                {String(nowD.getHours()).padStart(2, "0")}:{String(nowD.getMinutes()).padStart(2, "0")}
              </b>
            )}
          </div>
          {cols.map((c, i) => {
            const isToday = !c.older && c.day === today;
            return (
              <div key={c.older ? "older" : c.day} className={`tt-day${c.older ? " is-older" : ""}${isToday ? " is-today" : ""}`}>
                {(laid[i]?.placed ?? []).map(({ row: r, top, height }) => {
                  const band = bandOf(r);
                  const late = now - new Date(r.created_at).getTime() > LATE_DAYS * DAY_MS;
                  const who = r.student_name || "Học viên";
                  const title = names[r.task_id]?.title || (band ? `Đề ${band}` : "Đề");
                  const first = (reasons[r.response_id] ?? [])[0];
                  const len = clock(r.duration_s);
                  const label = `${who}, ${names[r.task_id]?.title || "đề"}, ${waited(r.created_at, now)}${r.locked_by ? `, ${r.locked_by} đang xem` : ""}`;
                  return (
                    <a
                      key={r.response_id}
                      className={["tt-block", r.locked_by ? "is-held" : "", late ? "is-late" : ""].join(" ").trim()}
                      data-band={band}
                      href={`/teach/review/${encodeURIComponent(r.response_id)}`}
                      style={{ top, height }}
                      aria-label={label}
                    >
                      <b>{who}</b>
                      <span>
                        {title}
                        {len ? ` · ${len}` : ""}
                      </span>
                      {r.locked_by ? <span>{r.locked_by} đang xem</span> : first ? <span>{reasonName(first)}</span> : null}
                    </a>
                  );
                })}
                {isToday && showNow && <div className="tt-now" style={{ top: Math.round(nowTop) }} />}
              </div>
            );
          })}
        </div>
      </div>
      {older && (
        <p className="tt-foot">
          {older.items.length} bài nộp trước {firstDay.getDate()}/{firstDay.getMonth() + 1} xếp ở cột "Cũ hơn", cũ nhất ở trên.
        </p>
      )}
    </>
  );
}
