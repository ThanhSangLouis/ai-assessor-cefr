// Class-level statistics (FR-29): the figures of the whole class, how many bài were
// submitted, scored and reviewed over a time the teacher picks, and the class's
// pronunciation patterns. Counts of "lượt" only; nobody is ranked.
import { useState } from "react";
import { int } from "../../lib/format";
import { ActivityChart, bucketLabel } from "../../ui/ActivityChart";
import { PAGE_SIZE, Pager, usePaging } from "../../ui/Pager";
import { RangeFilter, type RangeValue } from "../../ui/RangeFilter";
import { lastDays } from "../../ui/range";
import { TableScroll } from "../../ui/TableScroll";
import { pronunciationHtml } from "../../student/legacy";
import { Loading } from "../PageHead";
import { loadError } from "../support";
import type { ActivityBucket, CohortStats } from "../types";
import { useActivity, useClassPronunciation, useCohortStats } from "./useStats";

const BAND_ORDER = ["A1", "A2", "B1", "B2", "C1", "C2"];
const SERIES = [
  { key: "submitted", label: "Lượt nộp" },
  { key: "scored", label: "Đã chấm" },
  { key: "reviewed", label: "Đã duyệt" },
] as const;

const pct = (n: number, of: number) => (of ? Math.round((n / of) * 100) : 0);

export function StatsApp({ isAdmin }: { isAdmin: boolean }) {
  const stats = useCohortStats();
  return (
    <>
      <div className="page-toolbar">
        <button type="button" className="button secondary" onClick={() => window.print()}>
          In hoặc lưu PDF
        </button>
        <span className="spacer" />
        <a className="button secondary" href="/teach/review">
          Về hàng đợi duyệt
        </a>
      </div>
      <ActivityPanel />
      <div className="card" id="stats-panel">
        {stats.isPending ? (
          <Loading />
        ) : stats.isError ? (
          <div className="empty-state">
            <h2>Không xem được thống kê</h2>
            <p>{loadError(stats.error, "thống kê lớp")}</p>
          </div>
        ) : (
          <Totals d={stats.data} isAdmin={isAdmin} />
        )}
      </div>
      <Pronunciation />
    </>
  );
}

function ActivityPanel() {
  const [range, setRange] = useState<RangeValue>({ ...lastDays(30), granularity: "day" });
  const q = useActivity(range);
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
          <TableScroll label="Số lượt theo thời gian">
            <table>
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
          <Pager at={paging.at} pages={paging.pages} total={rows.length} from={paging.from} count={paging.shown.length} onPage={paging.setPage} label="Trang bảng số lượt theo thời gian" />
        </>
      )}
    </section>
  );
}

function Totals({ d, isAdmin }: { d: CohortStats; isAdmin: boolean }) {
  if (!d.responses) {
    return (
      <div className="empty-state">
        <h2>Chưa có bài nào được chấm</h2>
        <p>Thống kê xuất hiện khi lớp bắt đầu nộp bài.</p>
      </div>
    );
  }
  const total = Object.values(d.by_band).reduce((a, b) => a + b, 0) || 1;
  const most = Math.max(1, ...BAND_ORDER.map((b) => d.by_band[b] ?? 0));
  return (
    <>
      <div className="card-head">
        <h2>Toàn lớp</h2>
      </div>
      <div className="stat-grid">
        <div className="stat">
          <b>{int(d.responses)}</b>
          <span>lượt đã nộp</span>
        </div>
        <div className="stat">
          <b>{int(d.scored)}</b>
          <span>lượt máy chấm được</span>
        </div>
        <div className="stat">
          <b>{int(d.speakers)}</b>
          <span>người nộp bài</span>
        </div>
        <div className={`stat${d.waiting_for_review ? " attention" : ""}`}>
          <b>{int(d.waiting_for_review)}</b>
          <span>lượt đang chờ duyệt</span>
        </div>
        <div className="stat">
          <b>{int(d.teacher_verified)}</b>
          <span>lượt đã xác nhận</span>
        </div>
      </div>

      {isAdmin && <Agreement d={d} />}

      <h2 style={{ marginTop: "var(--sp-6)" }}>Phân bố band</h2>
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
                <b>{n}</b> · {pct(n, total)}%
              </span>
            </div>
          );
        })}
      </div>
      <p className="muted">
        Band <b>máy ước lượng</b>, chưa phải trình độ thật của lớp.
      </p>

      <h2 style={{ marginTop: "var(--sp-6)" }}>Theo band của đề</h2>
      <TableScroll label="Theo band của đề">
        <table>
          <thead>
            <tr>
              <th>Đề band</th>
              <th>Số lượt</th>
              <th>Người nộp</th>
              <th>Đạt đúng band</th>
              <th>Thấp hơn</th>
              <th>Cao hơn</th>
              <th>Chờ duyệt</th>
            </tr>
          </thead>
          <tbody>
            {d.by_prompt_band.map((t) => {
              const share = (k: number) => (t.n ? <span className="muted"> {pct(k, t.n)}%</span> : null);
              return (
                <tr key={t.band}>
                  <td>
                    <span className="band-chip" data-band={t.band}>
                      {t.band}
                    </span>
                  </td>
                  <td>{t.n}</td>
                  <td>{t.learners}</td>
                  <td>
                    <b>{t.at}</b>
                    {share(t.at)}
                  </td>
                  <td>
                    {t.below}
                    {share(t.below)}
                  </td>
                  <td>
                    {t.above}
                    {share(t.above)}
                  </td>
                  <td>{t.waiting}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </TableScroll>
      <p className="muted">Bài làm đề band nào thì so với chính band đó. Nhiều bài "thấp hơn" nghĩa là đề đang khó so với lớp.</p>
    </>
  );
}

/** How often teachers keep the machine's band: a measure of the model, for administrators (D068). */
function Agreement({ d }: { d: CohortStats }) {
  const ag = d.agreement;
  const title = <h2 style={{ marginTop: "var(--sp-6)" }}>Giảng viên và máy có đồng ý với nhau không</h2>;
  if (!ag?.decisions) {
    return (
      <>
        {title}
        <div className="notice notice-info">Chưa có lượt duyệt nào để so sánh. Con số này chỉ có nghĩa sau vài chục quyết định.</div>
      </>
    );
  }
  const rate = ag.rate == null ? null : Math.round(ag.rate * 100);
  const weak = rate != null && rate < 70;
  return (
    <>
      {title}
      <div className="stat-grid">
        <div className="stat">
          <b>{ag.decisions}</b>
          <span>lượt duyệt có band của máy</span>
        </div>
        <div className="stat">
          <b>{ag.band_kept}</b>
          <span>lần giữ nguyên band</span>
        </div>
        <div className={`stat${weak ? " attention" : ""}`}>
          <b>{ag.band_changed}</b>
          <span>lần giảng viên đổi band</span>
        </div>
        <div className={`stat${weak ? " attention" : ""}`}>
          <b>{rate}%</b>
          <span>tỷ lệ đồng ý</span>
        </div>
      </div>
      <div className={`notice ${weak ? "notice-warn" : "notice-info"}`}>
        {weak ? (
          <>
            <b>Giảng viên đang sửa nhiều.</b> Dưới 70% đồng ý nghĩa là band của máy chưa đủ ổn định để dùng như một kết quả; hãy tiếp tục coi nó là gợi ý và duyệt từng bài.
          </>
        ) : (
          <>
            <b>Đây là số đo về mô hình, không phải về giảng viên.</b> Tỷ lệ đồng ý cao không có nghĩa mô hình đúng — có thể giảng viên đang tin máy quá mức.
          </>
        )}
      </div>
    </>
  );
}

/** D039: the class's pronunciation patterns, counts only (the list is the one the progress page uses). */
function Pronunciation() {
  const q = useClassPronunciation();
  const d = q.data as { learners?: number; steps?: number } | undefined;
  return (
    <section className="card" id="class-pronunciation" aria-labelledby="class-pron-title">
      <div className="card-head">
        <h2 id="class-pron-title">Phát âm của cả lớp</h2>
      </div>
      <p className="muted">Gộp từ bài đọc to, nhắc lại và điền từ của mọi sinh viên, để chọn nội dung luyện chung. Không chỉ ra ai.</p>
      {q.isPending ? (
        <Loading />
      ) : q.isError ? (
        <p className="error">{loadError(q.error, "phần phát âm")}</p>
      ) : (
        <div id="class-pronunciation-body">
          {d?.learners ? <p className="muted">{d.learners} sinh viên, {d.steps} bước đã đo.</p> : null}
          <div dangerouslySetInnerHTML={{ __html: pronunciationHtml(q.data) }} />
        </div>
      )}
    </section>
  );
}
