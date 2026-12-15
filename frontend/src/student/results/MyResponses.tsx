// "Bài của tôi": submission history (FR-04).
//
// A list rather than a seven-column table: on a phone the table scrolled sideways
// and its first column was a twelve-character id. Each row leads with what the
// student recognises -- the task -- and reads as one sentence: when, what state,
// what result. Rows are grouped by the day they were sent, newest first.
// SCRUM-212: ten a page, over the days the filter picks.
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { Fragment, useState } from "react";
import { api } from "../../api/client";
import { pageQuery } from "../../ui/period";
import { ALL_DAYS, ListPager, PeriodFilter, type PeriodValue } from "../../ui/PeriodFilter";
import { CardTitle, Hero, ResponseRow, ResultsNav, SkeletonList, StagePage, StatePanel, TableHead, useTaskTitles } from "../stage";
import type { ResultRow } from "../types";

const two = (n: number) => String(n).padStart(2, "0");

/** "27 tháng 11, 2026": the day heading the rows submitted on it. */
function dayKey(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  return `${d.getDate()} tháng ${d.getMonth() + 1}, ${d.getFullYear()}`;
}

function clock(iso: string): string {
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? "" : `${two(d.getHours())}:${two(d.getMinutes())}`;
}

function byDay(rows: ResultRow[]): { key: string; rows: ResultRow[] }[] {
  const days: { key: string; rows: ResultRow[] }[] = [];
  for (const r of rows) {
    const key = dayKey(r.created_at);
    const last = days[days.length - 1];
    if (last && last.key === key) last.rows.push(r);
    else days.push({ key, rows: [r] });
  }
  return days;
}

const PAGE = 10;

interface ResponsePage {
  items: ResultRow[];
  total: number;
}

function History() {
  const { titles, ready } = useTaskTitles();
  const [period, setPeriod] = useState<PeriodValue>(ALL_DAYS);
  const [page, setPage] = useState(0);
  const q = useQuery({
    queryKey: ["me", "responses", "page", period.range.from ?? "", period.range.to ?? "", page],
    queryFn: () => api.get("/api/v1/me/responses/page", { query: pageQuery(period.range, page, PAGE) }) as Promise<ResponsePage>,
    placeholderData: keepPreviousData,
  });
  const filter = (
    <PeriodFilter
      value={period}
      onChange={(next) => {
        setPeriod(next);
        setPage(0);
      }}
    />
  );

  if (q.isPending || !ready) {
    return (
      <div id="list" aria-busy="true" aria-live="polite">
        <SkeletonList />
      </div>
    );
  }
  const rows = q.data?.items;
  const total = q.data?.total ?? 0;
  let body;
  if (q.isError || !Array.isArray(rows)) {
    body = (
      <StatePanel
        kind="error"
        title={q.isError ? "Không kết nối được máy chủ" : "Không đọc được danh sách bài"}
        body="Kiểm tra kết nối rồi thử lại."
        actions={
          <button type="button" className="rs-ghost" onClick={() => q.refetch()}>
            Thử lại
          </button>
        }
      />
    );
  } else if (!rows.length && page > 0) {
    // The rows moved away under this page (one deleted elsewhere).
    body = (
      <StatePanel
        compact
        title="Trang này không còn bài nào"
        actions={
          <button type="button" className="rs-ghost" onClick={() => setPage(0)}>
            Về trang đầu
          </button>
        }
      />
    );
  } else if (!rows.length && period.kind !== "all") {
    body = (
      <StatePanel
        compact
        title="Không có bài nào trong khoảng này"
        actions={
          <a className="rs-ghost" href="/my-responses">
            Xem tất cả
          </a>
        }
      />
    );
  } else if (!rows.length) {
    body = (
      <StatePanel
        title="Bạn chưa nộp bài nói nào"
        body={
          "Ghi âm khoảng một phút trả lời một đề bài, hệ thống sẽ trả về một ước lượng tổng thể " +
          "kèm bằng chứng cụ thể để bạn biết nên luyện tiếp phần nào."
        }
        actions={
          <>
            <a className="rs-primary" href="/">
              Nộp bài đầu tiên
            </a>
            <a className="rs-ghost" href="/practice">
              Học theo lộ trình trước
            </a>
          </>
        }
      />
    );
  } else {
    body = (
      <>
        <TableHead />
        {byDay(rows).map((d) => (
          <Fragment key={d.key || "?"}>
            <div className="rs-day">
              <span>{d.key || "Không rõ ngày"}</span>
              <span>{d.rows.length} bài</span>
            </div>
            {d.rows.map((r) => (
              // FR-21: a band the teacher has not verified carries the "estimate" label.
              <ResponseRow
                key={r.response_id}
                r={r}
                title={titles[r.task_id] || r.task_id}
                when={[clock(r.created_at), `Mã bài ${r.response_id}`].filter(Boolean).join(" · ")}
                bandText={r.overall_band || ""}
              />
            ))}
          </Fragment>
        ))}
        <ListPager label="Trang lịch sử nộp bài" page={page} size={PAGE} shown={rows.length} total={total} onPage={setPage} />
      </>
    );
  }
  const count = total ? `${total} bài nói` : "";
  return (
    <>
      <p className="rs-muted rs-count" id="list-count">
        {count}
      </p>
      {(total > 0 || period.kind !== "all") && filter}
      <div id="list" aria-live="polite" aria-busy={q.isFetching || undefined}>
        {body}
      </div>
    </>
  );
}

export function MyResponses() {
  return (
    <StagePage>
      <Hero accent="Bài" title="của tôi" lede="Điểm chưa được giảng viên xác nhận là ước lượng." />
      <ResultsNav current="mine" />
      <div className="rs-actions">
        <a className="rs-primary" href="/">
          Nộp bài mới <span aria-hidden="true">↗</span>
        </a>
      </div>
      <section className="rs-card" aria-labelledby="list-h">
        <CardTitle icon="folder" text="Lịch sử nộp bài" id="list-h" />
        <History />
      </section>
    </StagePage>
  );
}
