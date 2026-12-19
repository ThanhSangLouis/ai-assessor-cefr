// Staff work laid out like the faculty timetable: days as columns, the hours of the day
// ruled down the side, every waiting response a block in its prompt's band colour, placed
// when it arrived and as tall as the recording is long. Being reviewed by someone is a
// dashed outline, waiting over three days is hatched: the state is in the form, not only
// the colour. A month, or a custom range over a week, is a grid of days with a count each.
import type { CSSProperties } from "react";
import { reasonName } from "../../student/legacy";
import type { QueueRow } from "../types";
import { DAY_MS, FIRST_HOUR, HOURS, LATE_DAYS, WEEKDAYS, clock, compareQueueKeys, dayMonth, isoDay, placeDay, rowsOfDay, startOfDay, waited } from "./rules";

const hourPx = () => (window.matchMedia("(max-width: 720px)").matches ? 22 : 26);

export interface Names {
  [taskId: string]: { title: string; band: string } | undefined;
}

interface CalendarProps {
  rows: readonly QueueRow[];
  days: readonly number[];
  names: Names;
  /** When the queue was last read, so the sheet moves on with a refresh and renders the same twice. */
  now: number;
  hrefOf: (responseId: string) => string;
  onDay: (day: number) => void;
}

function Legend({ rows, names }: { rows: readonly QueueRow[]; names: Names }) {
  const used = Array.from(new Set(rows.map((r) => names[r.task_id]?.band || r.overall_band || "").filter(Boolean))).sort(compareQueueKeys);
  return (
    <div className="tt-legend">
      {used.map((b) => (
        <span key={b} className="band-chip" data-band={b}>
          {b}
        </span>
      ))}
      <span className="tt-forms">
        <span>
          <i className="tt-key is-late" />
          chờ quá {LATE_DAYS} ngày
        </span>
        {rows.some((r) => r.locked_by) && (
          <span>
            <i className="tt-key is-held" />
            đang có giảng viên duyệt
          </span>
        )}
      </span>
    </div>
  );
}

export function Calendar(props: CalendarProps) {
  const { rows, days, names } = props;
  return (
    <>
      <Legend rows={rows} names={names} />
      {days.length <= 7 ? <Columns {...props} /> : <Grid {...props} />}
    </>
  );
}

/** Up to a week: one column a day, a block at the hour the response arrived. */
function Columns({ rows, days, names, now, hrefOf }: CalendarProps) {
  const hour = hourPx();
  const sheetH = HOURS * hour;
  const today = startOfDay(now);
  const laid = days.map((d) => placeDay(rowsOfDay(rows, d), sheetH));
  const tallest = Math.max(sheetH, ...laid.map((l) => l.bottom));
  const nowD = new Date(now);
  const nowTop = ((nowD.getHours() + nowD.getMinutes() / 60 - FIRST_HOUR) / HOURS) * sheetH;
  const showNow = nowTop > 0 && nowTop < sheetH && days.includes(today);
  const bandOf = (r: QueueRow) => names[r.task_id]?.band || r.overall_band || "";

  return (
    <div
      className="tt-scroll"
      tabIndex={0}
      role="region"
      aria-label="Bài chờ theo ngày nộp"
      ref={(el) => {
        // Today is the last column: when the sheet has to scroll, start at today.
        if (el) el.scrollLeft = el.scrollWidth;
      }}
    >
      <div className="tt" style={{ "--days": days.length, "--hour": `${hour}px`, gridTemplateRows: `auto ${tallest}px` } as CSSProperties}>
        <div className="tt-corner" />
        {days.map((d) => (
          <div key={d} className={`tt-dayhead${d === today ? " is-today" : ""}`}>
            {WEEKDAYS[new Date(d).getDay()]} <small>{dayMonth(d)}</small>
            {d === today && <em className="today-tag">hôm nay</em>}
          </div>
        ))}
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
        {days.map((d, i) => (
          <div key={d} className={`tt-day${d === today ? " is-today" : ""}`}>
            {(laid[i]?.placed ?? []).map(({ row: r, top, height }) => {
              const band = bandOf(r);
              const late = now - new Date(r.created_at).getTime() > LATE_DAYS * DAY_MS;
              const who = r.student_name || "Học viên";
              const title = names[r.task_id]?.title || (band ? `Đề ${band}` : "Đề");
              const first = (r.reasons ?? [])[0];
              const len = clock(r.duration_s);
              const label = `${who}, ${names[r.task_id]?.title || "đề"}, ${waited(r.created_at, now)}${r.locked_by ? `, ${r.locked_by} đang duyệt` : ""}`;
              return (
                <a
                  key={r.response_id}
                  className={["tt-block", r.locked_by ? "is-held" : "", late ? "is-late" : ""].join(" ").trim()}
                  data-band={band}
                  href={hrefOf(r.response_id)}
                  style={{ top, height }}
                  aria-label={label}
                >
                  <b>{who}</b>
                  <span>
                    {title}
                    {len ? <small className="tt-len">{len}</small> : null}
                  </span>
                  {r.locked_by ? <span>{r.locked_by} đang duyệt</span> : first ? <span>{reasonName(first)}</span> : null}
                </a>
              );
            })}
            {d === today && showNow && <div className="tt-now" style={{ top: Math.round(nowTop) }} />}
          </div>
        ))}
      </div>
    </div>
  );
}

/** More than a week: a grid of days, Monday first; a day opens as one column. */
function Grid({ rows, days, names, now, onDay }: CalendarProps) {
  const today = startOfDay(now);
  const lead = (new Date(days[0] ?? today).getDay() + 6) % 7;
  const bandOf = (r: QueueRow) => names[r.task_id]?.band || r.overall_band || "";
  return (
    <div className="tt-month" role="group" aria-label="Bài chờ theo ngày nộp">
      {["T2", "T3", "T4", "T5", "T6", "T7", "CN"].map((w) => (
        <div key={w} className="tt-month-head">
          {w}
        </div>
      ))}
      {Array.from({ length: lead }, (_, i) => (
        <div key={`pad${i}`} className="tt-cell-pad" />
      ))}
      {days.map((d) => {
        const items = rowsOfDay(rows, d);
        const bands = Array.from(new Set(items.map(bandOf).filter(Boolean))).sort(compareQueueKeys);
        const isToday = d === today;
        return (
          <button
            key={d}
            type="button"
            className={`tt-cell${items.length ? " has-items" : ""}${isToday ? " is-today" : ""}`}
            data-day={isoDay(d)}
            aria-label={`${WEEKDAYS[new Date(d).getDay()]} ${dayMonth(d)}: ${items.length} bài chờ`}
            disabled={!items.length}
            onClick={() => onDay(d)}
          >
            <span className="tt-cell-day">
              {new Date(d).getDate()}
              {isToday && <em className="today-tag">hôm nay</em>}
            </span>
            {items.length > 0 && (
              <>
                <b>{items.length}</b>
                <span className="tt-cell-sub">bài chờ</span>
                <span className="tt-cell-bands">
                  {bands.map((b) => (
                    <i key={b} className="band-dot" data-band={b} title={b} />
                  ))}
                </span>
              </>
            )}
          </button>
        );
      })}
    </div>
  );
}
