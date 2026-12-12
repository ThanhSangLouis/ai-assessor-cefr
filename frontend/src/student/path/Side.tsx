// The column beside the trail: what to study next, today's speaking time and goal, the
// course's progress and the level of each band, and what reviews wait. No score and no
// ranking; a card that has nothing to say is left out.
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type { ReactNode } from "react";
import { api } from "../../api/client";
import { notify } from "../../lib/shell";
import { Icon } from "../../ui/Icon";
import { AppSelect } from "../account/AppSelect";
import type { PhraseBook } from "../phrases/model";
import { Bolt, Glyph, Play } from "./Glyphs";
import { learnKey, PHRASES_KEY } from "./queries";
import {
  actionFor,
  BANDS,
  bandLessons,
  calendarWeek,
  dmy,
  findLesson,
  minutes,
  orderOf,
  type Part,
  shownSeconds,
  topicName,
  type WeekCell,
} from "./model";
import type { LearnView, PathView, Today } from "./types";

export function Side({ data, parts, chosen, goals }: { data: LearnView; parts: Part[]; chosen: string | null; goals: number[] }) {
  const phrases = useQuery({
    queryKey: PHRASES_KEY,
    queryFn: () => api.get("/api/v1/me/phrases") as Promise<PhraseBook>,
  });
  return (
    <>
      <NextCard next={data.next} parts={parts} path={data.path} />
      {data.today && <TodayCard today={data.today} goals={goals} chosen={chosen} />}
      <ProgressCard parts={parts} />
      <LevelCard parts={parts} />
      <ReviewCard reviews={data.reviews_due ?? 0} phrases={phrases.data} achievements={data.achievements} />
    </>
  );
}

function NextCard({ next, parts, path }: { next: LearnView["next"]; parts: Part[]; path: PathView | null }) {
  if (!next) {
    return (
      <section className="rm-card rm-next next-card" aria-labelledby="next-h">
        <div className="rm-card-head">
          <p className="rm-card-title">
            <Bolt />
            Nên học tiếp
          </p>
        </div>
        <h2 id="next-h" className="rm-next-empty">
          Lộ trình chưa có bài học
        </h2>
      </section>
    );
  }
  const found = findLesson(next.lesson_id, parts, path);
  const order = found ? orderOf(next.lesson_id, parts) : 0;
  const meta = found ? [minutes(found), topicName(found.unit)].filter(Boolean).join(" · ") : "";
  return (
    <section className="rm-card rm-next next-card" aria-labelledby="next-h" title={next.reason || undefined}>
      <div className="rm-card-head">
        <p className="rm-card-title">
          <Bolt />
          {next.basis === "review_all" ? "Học lại" : "Nên học tiếp"}
        </p>
        {found?.band && <span className="rm-chip">{found.band}</span>}
      </div>
      <div className="rm-next-info">
        <span className="rm-next-icon" aria-hidden="true">
          <Glyph name="book" className="rm-book" />
        </span>
        <div className="rm-next-text">
          <div className="rm-next-name">
            {order > 0 && <span>Bài {order}: </span>}
            <h2 id="next-h">{next.title}</h2>
          </div>
          {meta && <p className="rm-next-meta">{meta}</p>}
        </div>
      </div>
      <a className="rm-btn rm-btn-green next-go" href={`/practice/lessons/${encodeURIComponent(next.lesson_id)}`}>
        <Play />
        {actionFor(found?.status)}
      </a>
    </section>
  );
}

function TodayCard({ today: t, goals, chosen }: { today: Today; goals: number[]; chosen: string | null }) {
  const seconds = Math.round(t.seconds);
  const goal = Number(t.goal_seconds);
  const pct = Math.min(100, Math.round((seconds / Math.max(1, goal)) * 100));
  const rest = new Set(t.rest_days ?? []);
  const streak = Number(t.streak) || 0;
  const days = t.week.filter((w) => w.seconds > 0).length;
  const cells = calendarWeek(t);
  const shownIsos = new Set(cells.map((c) => c.date));
  // Rest days of the last seven that fall before this week still count.
  const hiddenRest = t.week.filter((w) => !shownIsos.has(w.date) && rest.has(w.date) && w.seconds <= 0);
  return (
    <section className="rm-card today-card" aria-labelledby="today-h">
      <div className="rm-card-head">
        <h2 className="rm-card-title" id="today-h">
          <Icon name="target" className="icon rm-orange" />
          Mục tiêu hôm nay
        </h2>
        <span className={`rm-chip rm-chip-orange${t.goal_met ? " met" : ""}`}>{t.goal_met ? "Đạt" : `${pct}%`}</span>
      </div>
      <p className="rm-today-num">
        <b>{shownSeconds(t.seconds)}</b> / {Math.round(goal / 60)} phút luyện tập
      </p>
      <div className="goal-ring visually-hidden">
        <span>
          {seconds}/{goal} giây
        </span>
      </div>
      <span className="rm-bar rm-bar-lg">
        <span style={{ width: `${pct}%` }} />
      </span>
      <p className="rm-streak">
        <Icon name="flame" className="icon rm-flame" />
        <b>{streak}</b> ngày liên tiếp
      </p>
      <ol className="week-dots rm-week" aria-label={`Tuần này, ${days} ngày có luyện`}>
        {cells.map((cell) => (
          <DayDot key={cell.date} cell={cell} rest={rest.has(cell.date)} />
        ))}
        {hiddenRest.map((w) => (
          <li key={w.date} className="rest visually-hidden" title={`${dmy(w.date)}: nghỉ, chuỗi vẫn giữ`} />
        ))}
      </ol>
      <div className="rm-today-foot">
        <span>Mục tiêu mỗi ngày</span>
        <GoalPicker goal={goal} goals={goals} chosen={chosen} />
      </div>
    </section>
  );
}

function DayDot({ cell, rest }: { cell: WeekCell; rest: boolean }) {
  const done = cell.seconds > 0;
  const isRest = !done && !cell.isFuture && rest;
  const kind = done ? "on" : isRest ? "rest" : cell.isFuture ? "future" : "";
  const said = done
    ? `${Math.round(cell.seconds)} giây`
    : isRest
      ? "nghỉ, chuỗi vẫn giữ"
      : cell.isToday
        ? "hôm nay"
        : cell.isFuture
          ? "sắp tới"
          : "chưa luyện";
  return (
    <li className={`${kind}${cell.isToday ? " is-today" : ""}`} title={`${dmy(cell.date)}: ${said}`}>
      <span className="rm-day" aria-hidden="true">
        {done ? <Icon name="check" /> : isRest ? "z" : ""}
      </span>
      {cell.dayName}
    </li>
  );
}

/** D068: the daily goal is set on the card that measures it, saved when picked. */
function GoalPicker({ goal, goals, chosen }: { goal: number; goals: number[]; chosen: string | null }) {
  const qc = useQueryClient();
  const save = useMutation({
    mutationFn: (seconds: number) =>
      api.patch("/api/v1/me/profile", { daily_goal_seconds: seconds }) as Promise<{ daily_goal_seconds: number }>,
    onSuccess: (saved) => {
      const seconds = saved.daily_goal_seconds;
      qc.setQueryData<LearnView>(learnKey(chosen), (d) =>
        d && d.today ? { ...d, today: { ...d.today, goal_seconds: seconds, goal_met: d.today.seconds >= seconds } } : d,
      );
      notify(`Mục tiêu mới: ${Math.round(seconds / 60)} phút nói mỗi ngày.`, "ok");
    },
    onError: () => notify("Không lưu được mục tiêu.", "error"),
  });
  if (!goals.length) return null;
  return (
    <div className="goal-pick">
      <AppSelect
        id="goal-select"
        aria-label="Mục tiêu mỗi ngày"
        value={String(goal)}
        disabled={save.isPending}
        onChange={(e) => save.mutate(Number(e.target.value))}
      >
        {goals.map((s) => (
          <option key={s} value={s}>
            {s / 60} phút
          </option>
        ))}
      </AppSelect>
    </div>
  );
}

function ProgressCard({ parts }: { parts: Part[] }) {
  const lessons = parts.flatMap((p) => p.lessons);
  const done = lessons.filter((l) => l.status === "completed").length;
  const total = lessons.length;
  const pct = total ? Math.round((done / total) * 100) : 0;
  return (
    <section className="rm-card rm-progress" aria-labelledby="overall-h">
      <div className="rm-card-head">
        <h2 className="rm-card-title" id="overall-h">
          <Icon name="trophy" className="icon rm-gold" />
          Tiến độ khóa học
        </h2>
      </div>
      <p className="rm-row">
        <span>Bài học hoàn thành</span>
        <b>
          {done} / {total} bài
        </b>
      </p>
      <span className="rm-bar rm-bar-lg overall">
        <span style={{ width: `${pct}%` }} />
        <span className="visually-hidden">
          {done}/{total} bài đã hoàn thành
        </span>
      </span>
    </section>
  );
}

function LevelCard({ parts }: { parts: Part[] }) {
  const rows = BANDS.map((band) => {
    const lessons = bandLessons(parts, band);
    if (!lessons.length) return null;
    const done = lessons.filter((l) => l.status === "completed").length;
    const pct = Math.round((done / lessons.length) * 100);
    return (
      <li key={band}>
        <span className="rm-band-chip">{band}</span>
        <span className="rm-bar">
          <span style={{ width: `${pct}%` }} />
        </span>
        <span className="rm-pct">{pct}%</span>
      </li>
    );
  }).filter((row) => row !== null);
  if (!rows.length) return null;
  return (
    <section className="rm-card rm-levels" aria-labelledby="levels-h">
      <div className="rm-card-head">
        <h2 className="rm-card-title" id="levels-h">
          <Icon name="chart" className="icon rm-orange" />
          Tổng quan cấp độ
        </h2>
      </div>
      <ul className="rm-level-list">{rows}</ul>
    </section>
  );
}

/** Reviews due (D034), phrases due (D070) and the achievements (D032): a card only when something waits. */
function ReviewCard({
  reviews,
  phrases,
  achievements,
}: {
  reviews: number;
  phrases: PhraseBook | undefined;
  achievements: LearnView["achievements"];
}) {
  const due = phrases && phrases.total ? Math.min(Number(phrases.due_count) || 0, phrases.per_day) : 0;
  if (!reviews && !due) return null;
  return (
    <section className="rm-card review-card" aria-labelledby="review-h">
      <div className="rm-card-head">
        <h2 className="rm-card-title" id="review-h">
          <Icon name="refresh" className="icon rm-orange" />
          Ôn tập hôm nay
        </h2>
      </div>
      {reviews ? (
        <LinkRow href="/practice/review" icon="refresh" label="Từ cần nói lại" value={<span className="review-count">{reviews}</span>} />
      ) : null}
      {due ? <LinkRow href="/practice/phrases" icon="book-open" label="Sổ cụm từ" value={`${due} cụm`} /> : null}
      {achievements ? (
        <LinkRow
          href="/my-progress#achievements"
          icon="trophy"
          label="Thành tựu"
          value={`${Number(achievements.unlocked) || 0}/${Number(achievements.total) || 0}`}
        />
      ) : null}
    </section>
  );
}

function LinkRow({ href, icon, label, value }: { href: string; icon: string; label: string; value: ReactNode }) {
  return (
    <a className="rm-link-row" href={href}>
      <Icon name={icon} className="icon rm-orange" />
      <span>{label}</span>
      <b>{value}</b>
      <Icon name="chevron-right" />
    </a>
  );
}
