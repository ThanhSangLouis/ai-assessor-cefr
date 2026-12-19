// Class-level statistics (FR-29): how many bài the class submitted, the machine scored and
// teachers settled, the spread of bands, and the same counted over a time the teacher
// picks. SCRUM-182: one class at a time (the class picked stays in the address); the
// agreement, the by-prompt-band table and the pronunciation patterns left the screen by the
// project owner's decision, and the API still answers the first two for the research report.
// Counts only; nobody is ranked.
import { useState } from "react";
import { int } from "../../lib/format";
import { Icon } from "../../ui/Icon";
import { ActivityChart, bucketLabel } from "../../ui/ActivityChart";
import { PAGE_SIZE, TablePager, usePaging } from "../Paging";
import { RangeFilter, type RangeValue } from "../../ui/RangeFilter";
import { lastDays } from "../../ui/range";
import { TableScroll } from "../../ui/TableScroll";
import { localTime } from "../../lib/format";
import { ClassFilter, useClassChoice, type ClassChoice } from "../ClassFilter";
import { Loading, PageHead } from "../PageHead";
import { loadError } from "../support";
import type { ActivityBucket, CohortStats } from "../types";
import { useActivity, useCohortStats } from "./useStats";

const BAND_ORDER = ["A1", "A2", "B1", "B2", "C1", "C2"];
const SERIES = [
  { key: "submitted", label: "Lượt nộp" },
  { key: "scored", label: "Đã chấm" },
  { key: "reviewed", label: "Đã duyệt" },
] as const;

const pct = (n: number, of: number) => (of ? Math.round((n / of) * 100) : 0);

/** What the numbers on screen are about, in words: the heading and the print stamp. */
function scopeName(choice: ClassChoice, isAdmin: boolean): string {
  if (choice.picked) return choice.picked.name;
  if (isAdmin) return "Toàn hệ thống";
  return choice.classes.length === 1 ? (choice.classes[0]?.name ?? "") : "Tất cả lớp của tôi";
}

function scopeNote(choice: ClassChoice, isAdmin: boolean): string {
  const one = choice.picked ?? (!isAdmin && choice.classes.length === 1 ? choice.classes[0] : null);
  if (one) return `${one.members} sinh viên${one.archived ? " · đã lưu trữ" : ""}`;
  // An administrator's total also counts learners who are in no class at all.
  return !isAdmin && choice.classes.length ? `${choice.classes.length} lớp` : "";
}

export function StatsApp({ isAdmin }: { isAdmin: boolean }) {
  const choice = useClassChoice(isAdmin);
  const stats = useCohortStats(choice.classId, choice.ready);
  const [stamp, setStamp] = useState("");
  const scope = scopeName(choice, isAdmin);
  // The page prints as it stands: the stamp says when the numbers were read, because paper outlives the screen.
  const print = () => {
    setStamp(`SpeakUp, ${scope}, số liệu lúc ${localTime(new Date().toISOString())}`);
    window.setTimeout(() => window.print(), 0);
  };
  return (
    <>
      <PageHead
        row
        icon="chart"
        title="Thống kê lớp"
        lede="Bức tranh chung của cả lớp. Không xếp hạng sinh viên hay giảng viên."
        tools={
          <div className="button-row head-tools">
            <ClassFilter choice={choice} isAdmin={isAdmin} id="stats-class" />
            <button type="button" className="secondary" id="print-stats" onClick={print}>
              <Icon name="printer" />
              In hoặc lưu PDF
            </button>
          </div>
        }
      />
      <p className="print-only" id="print-stamp">
        {stamp}
      </p>
      <div className="card" id="stats-panel" aria-live="polite" aria-busy={stats.isPlaceholderData || undefined}>
        {stats.isPending ? (
          <Loading />
        ) : stats.isError ? (
          <div className="empty-state">
            <h2>Không xem được thống kê</h2>
            <p>{loadError(stats.error, "thống kê lớp")}</p>
          </div>
        ) : (
          <Totals d={stats.data} scope={scope} note={scopeNote(choice, isAdmin)} />
        )}
      </div>
      <ActivityPanel classId={choice.classId} ready={choice.ready} />
    </>
  );
}

function ActivityPanel({ classId, ready }: { classId: string; ready: boolean }) {
  const [range, setRange] = useState<RangeValue>({ ...lastDays(30), granularity: "day" });
  const q = useActivity(range, classId, ready);
  // The newest first: what a teacher opens the table for.
  const rows: ActivityBucket[] = q.data ? [...q.data.buckets].reverse() : [];
  const paging = usePaging(rows, PAGE_SIZE);
  const sum = (k: keyof Omit<ActivityBucket, "start">) => rows.reduce((a, r) => a + r[k], 0);

  return (
    <section className="card" aria-labelledby="activity-h">
      <div className="card-head">
        <h2 id="activity-h">Hoạt động theo thời gian</h2>
      </div>
      <RangeFilter
        value={range}
        onChange={(next) => {
          setRange(next);
          paging.setPage(0);
        }}
      />
      {q.isPending ? (
        <Loading />
      ) : q.isError ? (
        <p className="error" role="alert">
          {loadError(q.error, "biểu đồ")}
        </p>
      ) : (
        <>
          <p className="muted">
            Trong khoảng này: <b>{int(sum("submitted"))}</b> lượt nộp, <b>{int(sum("scored"))}</b> lượt máy chấm được,{" "}
            <b>{int(sum("reviewed"))}</b> lượt giảng viên duyệt.
          </p>
          <ActivityChart rows={q.data.buckets} series={SERIES} granularity={q.data.granularity} unit="lượt" label="Hoạt động của lớp" />
          {/* A box of fixed height and fixed column widths: 1 row or 25, day or week labels, the card
              keeps its size and the pager below stays under the pointer. */}
          <TableScroll label="Số lượt theo thời gian" className="activity-scroll">
            <table className="activity-table">
              <colgroup>
                <col style={{ width: "34%" }} />
                <col span={3} style={{ width: "22%" }} />
              </colgroup>
              <thead>
                <tr>
                  <th scope="col">Thời gian</th>
                  <th scope="col">Lượt nộp</th>
                  <th scope="col">Đã chấm</th>
                  <th scope="col">Đã duyệt</th>
                </tr>
              </thead>
              <tbody>
                {paging.shown.map((r) => (
                  <tr key={r.start}>
                    <th scope="row">{bucketLabel(r.start, q.data.granularity)}</th>
                    <td>{int(r.submitted)}</td>
                    <td>{int(r.scored)}</td>
                    <td>{int(r.reviewed)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </TableScroll>
          {/* The pager's place is kept when one page holds every row, so nothing moves up. */}
          <div className="pager-slot">
            <TablePager at={paging.at} pages={paging.pages} total={rows.length} from={paging.from} count={paging.shown.length} onPage={paging.setPage} label="Trang bảng số lượt theo thời gian" />
          </div>
        </>
      )}
    </section>
  );
}

function Totals({ d, scope, note }: { d: CohortStats; scope: string; note: string }) {
  const head = (
    <div className="card-head">
      <h2>
        {scope}
        {note && <span className="count"> {note}</span>}
      </h2>
    </div>
  );
  if (!d.responses) {
    return (
      <>
        {head}
        <div className="empty-state">
          <div className="empty-mark" aria-hidden="true">
            ◎
          </div>
          <h2>Chưa có bài nào được chấm</h2>
          <p>Thống kê xuất hiện khi lớp bắt đầu nộp bài.</p>
        </div>
      </>
    );
  }
  const total = Object.values(d.by_band).reduce((a, b) => a + b, 0) || 1;
  const most = Math.max(1, ...BAND_ORDER.map((b) => d.by_band[b] ?? 0));
  return (
    <>
      {head}
      <div className="stat-grid">
        <div className="stat">
          <b>{int(d.responses)}</b>
          <span>bài đã nộp</span>
        </div>
        <div className="stat">
          <b>{int(d.scored)}</b>
          <span>bài máy chấm được</span>
        </div>
        <div className="stat">
          <b>{int(d.speakers)}</b>
          <span>người nộp bài</span>
        </div>
        <div className={`stat${d.waiting_for_review ? " attention" : ""}`}>
          <b>{int(d.waiting_for_review)}</b>
          <span>bài đang chờ duyệt</span>
        </div>
        <div className="stat">
          <b>{int(d.teacher_verified)}</b>
          <span>bài đã xác nhận</span>
        </div>
      </div>

      <h2 style={{ marginTop: "var(--sp-6)" }}>Phân bố band</h2>
      {/* One A1–C2 scale, one colour per band: every band keeps its row, so an empty band reads as empty, not missing. */}
      <div className="band-bars">
        {BAND_ORDER.map((b) => {
          const n = d.by_band[b] ?? 0;
          return (
            <div className="band-bar" data-band={b} key={b}>
              <span className="band-chip">{b}</span>
              <span className="band-bar-track">
                <span className="band-bar-fill" style={{ width: `${((n / most) * 100).toFixed(1)}%` }} />
              </span>
              <span className="band-bar-n">
                <b>{n}</b>
                <span>{pct(n, total)}%</span>
              </span>
            </div>
          );
        })}
      </div>
    </>
  );
}
