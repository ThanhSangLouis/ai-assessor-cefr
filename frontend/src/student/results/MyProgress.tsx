// A learner watches their own results over time. FR-27.
//
// The hard part of this screen is not drawing a chart but NOT overstating. The
// scoring model errs by about half a point on its own validation set, so 0.2
// between two responses sits inside the instrument's error. The threshold for
// calling something a trend is the server's, computed from the model's RMSE; the
// screen only repeats it. Verified scores and machine estimates are drawn apart:
// merged, a number nobody checked would look like a conclusion.
import { useQuery } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { api } from "../../api/client";
import { Icon } from "../../ui/Icon";
import { inRange } from "../../ui/period";
import { ALL_DAYS, ListPager, PeriodFilter, type PeriodValue } from "../../ui/PeriodFilter";
import { pronunciationHtml } from "../legacy";
import { CardTitle, Hero, LoadError, ResponseRow, ResultsNav, score, SkeletonList, StagePage, StatePanel, TableHead, useTaskTitles } from "../stage";
import type { Achievement, Level, Progress, ReplayNote } from "../types";
import { HabitChart, HabitMovement, placeOf, shortDate, TrendChart } from "./charts";
import { levelNext, levelView } from "./level";
import { PrintReport } from "./PrintReport";
import { trendOf, useAchievements, useDrillOverview, useProgress, usePronunciation } from "./queries";

function Metric({ icon, value, text }: { icon: string; value: string | number; text: string }) {
  return (
    <div className="rs-metric">
      <Icon name={icon} />
      <div>
        <b>{value}</b>
        <span>{text}</span>
      </div>
    </div>
  );
}

// D119: one band for the learner, from several recent responses; a dash and what
// is missing while there are too few.
function LevelLine({ level }: { level?: Level }) {
  if (!level) return null;
  const v = levelView(level);
  // D124: until there is a level, how far the learner is and the way to the next task.
  const next = levelNext(level);
  return (
    <div className="rs-level" id="current-level" data-state={level.status} data-band={level.band ?? undefined}>
      <b>{v.value}</b>
      <div className="rs-level-text">
        <strong>Trình độ hiện tại</strong>
        <span>{v.note}</span>
      </div>
      {next ? (
        <div className="rs-level-next">
          <div className="rs-level-pips" role="img" aria-label={`Đã có ${next.done} trên ${next.needed} đề`}>
            {Array.from({ length: next.needed }, (_, i) => (
              <i key={i} className={i < next.done ? "is-done" : undefined} />
            ))}
          </div>
          <a className="rs-primary" href={next.href}>
            Làm đề tiếp theo
          </a>
        </div>
      ) : null}
    </div>
  );
}

function Results({ d }: { d: Progress }) {
  const rows = d.results ?? [];
  const last = rows[rows.length - 1];
  if (!last) {
    return (
      <StatePanel
        title="Chưa có bài nào được chấm"
        body="Sau khi bạn nộp vài bài, màn hình này sẽ vẽ lại kết quả theo thời gian để bạn tự thấy mình đang ở đâu."
        actions={
          <a className="rs-primary" href="/">
            Nộp bài đầu tiên
          </a>
        }
      />
    );
  }
  const label = trendOf(d.trend?.direction);
  return (
    <>
      <LevelLine level={d.level} />
      <div className="rs-metrics">
        <Metric icon="file-check" value={rows.length} text="Bài đã có điểm" />
        <Metric icon="check-circle" value={Number(d.verified_count) || 0} text="Giảng viên đã xác nhận" />
        <Metric icon="star" value={score(last.overall_score)} text={`Điểm gần nhất · ${last.overall_band || "—"}${placeOf(last)}`} />
      </div>
      <p className="rs-legend">
        <span className="rs-legend-verified">● Giảng viên đã xác nhận</span>
        <span className="rs-legend-estimate">○ Máy ước lượng</span>
      </p>
      <TrendChart rows={rows} limits={d.band_thresholds ?? {}} />
      <div className={`rs-notice ${label.kind}`}>
        <Icon name={label.icon} />
        <div>
          <b>{label.text}</b>
          <br />
          {d.trend?.note || ""}
        </div>
      </div>
      <p className="rs-muted">{d.note || ""} Mọi điểm ở đây là ước lượng phục vụ luyện tập, không phải chứng chỉ CEFR.</p>
    </>
  );
}

function ProgressCards() {
  const q = useProgress();
  const { titles, ready } = useTaskTitles();
  const loading = q.isPending || !ready;
  const rows = q.data?.results ?? [];
  return (
    <>
      <section className="rs-card" id="progress-panel" aria-labelledby="progress-h" aria-busy={loading || undefined} aria-live="polite">
        <CardTitle icon="trend" text="Kết quả theo thời gian" id="progress-h" />
        {loading ? (
          <>
            <div className="rs-skeleton-metrics">
              <span />
              <span />
              <span />
            </div>
            <div className="rs-skeleton-chart" />
          </>
        ) : q.isError ? (
          <LoadError title="Chưa tải được kết quả" />
        ) : (
          <Results d={q.data} />
        )}
      </section>

      {/* "Từng bài": every scored result, newest first, in the rows of the responses tab. */}
      <section className="rs-card" id="progress-rows" aria-labelledby="rows-h" hidden={loading || !rows.length}>
        <CardTitle icon="file-check" text="Từng bài" id="rows-h" />
        <div id="progress-rows-body">{!loading && rows.length > 0 && <ScoredRows rows={rows} titles={titles} />}</div>
      </section>
    </>
  );
}

// SCRUM-212: the scored rows, ten a page, over the days the filter picks. The
// progress answer already holds every scored result, so both happen here.
const ROWS_PAGE = 10;

function ScoredRows({ rows, titles }: { rows: Progress["results"]; titles: Record<string, string> }) {
  const [period, setPeriod] = useState<PeriodValue>(ALL_DAYS);
  const [page, setPage] = useState(0);
  const picked = [...rows].reverse().filter((r) => inRange(r.created_at, period.range));
  const at = Math.min(page, Math.max(0, Math.ceil(picked.length / ROWS_PAGE) - 1));
  const shown = picked.slice(at * ROWS_PAGE, (at + 1) * ROWS_PAGE);
  return (
    <>
      <PeriodFilter
        value={period}
        onChange={(next) => {
          setPeriod(next);
          setPage(0);
        }}
      />
      {shown.length ? (
        <>
          <TableHead />
          {shown.map((r) => (
            <ResponseRow
              key={r.response_id}
              r={r}
              title={titles[r.task_id] || r.task_id}
              when={shortDate(r.created_at)}
              bandText={`${r.overall_band || "—"}${placeOf(r)}`}
            />
          ))}
          <ListPager label="Trang từng bài" page={at} size={ROWS_PAGE} shown={shown.length} total={picked.length} onPage={setPage} />
        </>
      ) : (
        <StatePanel compact title="Không có bài nào trong khoảng này" />
      )}
    </>
  );
}

// ---------------------------------------------------------------- achievements (D032)
// Effort, not scores. Each tile says what was done and how far the next step is.

// The 17 pictures of the approved atlas (art/results/achievements-v4.webp), 5 per
// row, in the order of practice/achievements.py's CATALOG. A code the atlas does not
// know yet falls back to its icon.
const ATLAS = [
  "streak_3", "streak_7", "streak_30", "goal_1", "goal_10",
  "comeback", "take_1", "minutes_10", "minutes_60", "lesson_1",
  "lesson_10", "unit_1", "free_1", "retry_1", "review_10",
  "assessment_1", "assessment_5",
];

function MedalArt({ a }: { a: Achievement }) {
  const i = ATLAS.indexOf(a.code);
  if (i < 0) {
    return (
      <span className="rs-medal-art rs-medal-icon" aria-hidden="true">
        <Icon name={a.icon} />
      </span>
    );
  }
  const pos = `${(i % 5) * 25}% ${((Math.floor(i / 5) * 100) / 3).toFixed(3)}%`;
  return <span className="rs-medal-art" aria-hidden="true" style={{ backgroundPosition: pos }} />;
}

function Medal({ a }: { a: Achievement }) {
  const value = Number(a.value) || 0;
  const target = Math.max(1, Number(a.target) || 1);
  return (
    <li className={`rs-medal ${a.unlocked ? "earned" : "locked"}`}>
      <MedalArt a={a} />
      <div>
        <b>{a.title}</b>
        <span className="rs-medal-desc">{a.description}</span>
        {a.unlocked ? (
          <small className="rs-earned">
            <Icon name="check-circle" />
            <span className="visually-hidden">Đạt ngày </span>
            {dayOfAch(a.unlocked_at)}
          </small>
        ) : (
          <>
            <div
              className="rs-bar"
              role="progressbar"
              aria-label={`Tiến độ: ${a.title}`}
              aria-valuemin={0}
              aria-valuemax={target}
              aria-valuenow={value}
            >
              <span style={{ width: `${Math.min(100, Math.round((value / target) * 100))}%` }} />
            </div>
            <small>
              {value}/{target} {a.unit} · chưa đạt
            </small>
          </>
        )}
      </div>
    </li>
  );
}

function dayOfAch(iso?: string | null) {
  const d = new Date(iso ?? "");
  if (Number.isNaN(d.getTime())) return iso || "—";
  const two = (n: number) => String(n).padStart(2, "0");
  return `${two(d.getDate())}/${two(d.getMonth() + 1)}/${d.getFullYear()}`;
}

function AchievementsCard() {
  const q = useAchievements();
  return (
    <section className="rs-card" id="achievements" aria-labelledby="ach-title" aria-busy={q.isPending || undefined}>
      <CardTitle icon="trophy" text="Thành tựu" id="ach-title" />
      {q.isPending ? (
        <SkeletonList />
      ) : q.isError ? (
        <LoadError title="Chưa tải được thành tựu" />
      ) : (
        <>
          <div className="rs-ach-summary">
            <p>
              Ghi nhận công sức luyện tập: thời gian nói, số ngày, bài đã xong, những lần thử lại. Không dựa vào điểm,
              không so với ai và chỉ bạn thấy; đã đạt thì giữ mãi.
            </p>
            <strong>
              {Number(q.data.unlocked)}
              <span>/{Number(q.data.total)} đã đạt</span>
            </strong>
          </div>
          {q.data.groups.map((g) => {
            const items = q.data.items.filter((i) => i.group === g.key);
            if (!items.length) return null;
            return (
              <div key={g.key} className="rs-ach-group">
                <h3>{g.name}</h3>
                <ul className="rs-medals">
                  {items.map((a) => (
                    <Medal key={a.code} a={a} />
                  ))}
                </ul>
              </div>
            );
          })}
        </>
      )}
    </section>
  );
}

// ---------------------------------------------------------------- details

function PronunciationCard() {
  const q = usePronunciation();
  return (
    <section className="rs-card rs-detail" id="pronunciation" aria-labelledby="pron-title" aria-busy={q.isPending || undefined}>
      <CardTitle icon="volume" text="Phát âm cần chú ý" id="pron-title" />
      {q.isError ? (
        <LoadError title="Chưa tải được phần phát âm" />
      ) : q.isPending ? (
        <div className="rs-detail-body" id="pronunciation-body">
          <SkeletonList rows={2} />
        </div>
      ) : (
        // D039: the list the class page shows too, built once in shell/services.ts.
        <div className="rs-detail-body" id="pronunciation-body" dangerouslySetInnerHTML={{ __html: pronunciationHtml(q.data) }} />
      )}
    </section>
  );
}

function DrillWordsCard() {
  const { data: d } = useDrillOverview();
  if (!d || !d.practised) return null;
  // D090: three words or more still open can be read in a passage around them.
  const distinct = new Set(d.open.map((w) => w.word)).size;
  return (
    <section className="rs-card rs-detail" id="drill-words-card" aria-labelledby="drill-words-title">
      <CardTitle icon="book-open" text="Từ cần luyện" id="drill-words-title" />
      <div className="rs-detail-body" id="drill-words-body">
        {d.open.length ? (
          <>
            <p className="rs-muted">
              Đã luyện lại {d.practised} từ · {d.passed} từ máy đã nghe rõ
            </p>
            <div className="rs-words">
              {d.open.map((w) => (
                <div key={`${w.response_id}-${w.word}`} className="rs-word">
                  <div className="rs-word-context">
                    <a href={`/responses/${encodeURIComponent(w.response_id)}/drill`} lang="en">
                      {w.word}
                    </a>
                    <small lang="en">{w.phrase}</small>
                  </div>
                  <span>
                    <Icon name={w.streak ? "clock" : "refresh"} />
                    {w.streak}/{d.pass_streak} lượt rõ liên tiếp
                  </span>
                </div>
              ))}
            </div>
            {distinct >= 3 && (
              <a className="rs-detail-action" href="/practice/passage">
                Đọc đoạn văn có các từ này
              </a>
            )}
          </>
        ) : (
          <StatePanel
            kind="success"
            title="Đã luyện hết từ đang dở"
            body={`Đã luyện lại ${d.practised} từ; ${d.passed} từ máy đã nghe rõ.`}
            compact
          />
        )}
      </div>
    </section>
  );
}

// D070. The habits the next-band targets name, one small chart each.
function HabitsCard() {
  const { data } = useProgress();
  const shown = (data?.habits ?? []).filter((h) => h.points.length);
  if (!shown.length) return null;
  return (
    <section className="rs-card rs-wide" id="habits" aria-labelledby="habits-h">
      <CardTitle icon="chart" text="Thói quen nói qua các bài" id="habits-h" />
      <p className="rs-muted">Đề dài ngắn khác nhau; xem nhiều bài cùng nhau, đừng so hai bài lẻ.</p>
      <div className="rs-habit-grid" id="habits-body">
        {shown.map((h) => {
          const last = h.points[h.points.length - 1]!.value;
          return (
            <figure key={h.label} className="rs-habit">
              <figcaption>
                <span>
                  {h.label}
                  <small>{h.unit}</small>
                </span>
                <strong>{String(last).replace(".", ",")}</strong>
              </figcaption>
              <p className="rs-habit-direction">{h.better === "up" ? "Cao hơn là tốt" : "Thấp hơn là tốt"}</p>
              <HabitChart h={h} />
              <HabitMovement h={h} />
            </figure>
          );
        })}
      </div>
    </section>
  );
}

const mmss = (seconds: number) => {
  const s = Math.max(0, Math.floor(Number(seconds) || 0));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
};

// D056: what I said when listening back, newest last, linked to the report.
function ReplayNotesCard() {
  const { data } = useQuery({
    queryKey: ["me", "replay-labels"],
    queryFn: () => api.get("/api/v1/me/replay-labels") as Promise<ReplayNote[]>,
    retry: false,
  });
  if (!data?.length) return null;
  return (
    <section className="rs-card rs-wide" id="replay-notes" aria-labelledby="replay-notes-h">
      <CardTitle icon="pencil" text="Ghi chú khi nghe lại" id="replay-notes-h" />
      <div id="replay-notes-body">
        <ul className="rs-notes">
          {data.map((n) => (
            <li key={`${n.response_id}-${n.start_s}-${n.created_at}`} className="rs-note">
              <a href={`/responses/${encodeURIComponent(n.response_id)}`}>
                <Icon name="headphones" />
                {new Date(n.created_at).toLocaleDateString("vi-VN")} · đoạn {mmss(n.start_s)}–{mmss(n.end_s)}
              </a>
              <p>{n.answer}</p>
              {n.intended && (
                <blockquote>
                  <small>Bạn định nói</small>“{n.intended}”
                </blockquote>
              )}
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}

// Arriving at #achievements from the practice page: the browser jumped before the
// cards above had grown, so jump again once progress and achievements are drawn.
function useJumpToAchievements(ready: boolean) {
  useEffect(() => {
    if (ready && window.location.hash === "#achievements") {
      document.getElementById("achievements")?.scrollIntoView({ block: "start" });
    }
  }, [ready]);
}

export function MyProgress({ name }: { name: string }) {
  const progress = useProgress();
  const achievements = useAchievements();
  useJumpToAchievements(!progress.isPending && !achievements.isPending);
  return (
    <>
      <StagePage>
        <Hero accent="Tiến độ" title="của tôi" lede="Theo dõi điểm số và thành tích qua từng bài nói." />
        <ResultsNav current="progress" />
        <div className="rs-actions">
          <button type="button" className="rs-ghost" id="print-progress" onClick={() => window.print()}>
            <Icon name="printer" />
            <span>In báo cáo</span>
          </button>
        </div>
        <ProgressCards />
        <AchievementsCard />
        <div className="rs-details">
          <PronunciationCard />
          <DrillWordsCard />
          <HabitsCard />
          <ReplayNotesCard />
        </div>
      </StagePage>
      <PrintReport name={name} />
    </>
  );
}
