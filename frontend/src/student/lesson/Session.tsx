// One lesson's session: the step on screen, its round, what each attempt said and the feedback that
// follows it. The page (hero, rail, card, side) is drawn here because the hero and the rail count the
// same passed steps. A step's own content is StepView, the feedback is Feedback, the end is LessonSummary.
import { useLessonAttempt } from "./useLessonAttempt";
import { useEffect, useRef, useState } from "react";
import { ApiError } from "../../api/client";
import { localTime } from "../../lib/format";
import { notify } from "../../lib/shell";
import { Icon } from "../../ui/Icon";
import type { RecorderControl } from "../legacy";
import { Recorder } from "../Recorder";
import { useRecordingEnabled } from "../stage";
import { Feedback } from "./Feedback";
import { keepWords, limitOf, meterText, missedWords, resumeRound, stateOf, worldOf, completeHere } from "./model";
import { StepView } from "./StepBody";
import { LessonSummary } from "./Summary";
import { useMeter } from "./queries";
import type { AttemptPayload, AttemptResult, LastAttempt, LessonData, Mode, Progress, ReviewItem, Step } from "./types";

export interface SessionProps {
  mode: Mode;
  lessonId: string;
  steps: Step[];
  /** The lesson's data; null on the review, which draws its steps from every lesson. */
  data: LessonData | null;
  maxSizeMib: number;
}

/** The result on screen: the one just sent, or an earlier one reopened with "Xem lại kết quả". */
interface Shown {
  result: AttemptResult;
  audioUrl?: string;
  items?: ReviewItem[];
  replay: boolean;
}

interface State {
  index: number;
  round: number;
  results: Record<string, AttemptResult>;
  latest: Record<string, LastAttempt>;
  passed: Set<string>;
  progress: Progress | undefined;
  shown: Shown | null;
  summary: boolean;
}

/** Where the session opens: the first step not yet passed (the first step when all are), with its round resumed. */
function startState(steps: Step[], data: LessonData | null): State {
  const results: Record<string, AttemptResult> = {};
  for (const [sid, a] of Object.entries(data?.latest ?? {})) {
    results[sid] = { ...a.result, passed: a.passed, round: a.round };
  }
  const passed = new Set(data?.passed_steps ?? []);
  const found = steps.findIndex((s) => !passed.has(s.step_id));
  const index = Math.max(0, found);
  const step = steps[index];
  return {
    index,
    round: step ? resumeRound(step, results[step.step_id]) : 1,
    results,
    latest: data?.latest ?? {},
    passed,
    progress: data?.progress,
    shown: null,
    summary: false,
  };
}

/** The state once an attempt came back: its result is recorded and shown, and a pass marks the step. */
function recordAttempt(prev: State, step: Step, round: number, d: AttemptPayload, now: string): State {
  const { result } = d;
  return {
    ...prev,
    results: { ...prev.results, [step.step_id]: result },
    passed: result.passed ? new Set([...prev.passed, step.step_id]) : prev.passed,
    latest: d.attempt_id
      ? {
          ...prev.latest,
          [step.step_id]: { result, audio_url: d.audio_url, passed: !!result.passed, round, created_at: now },
        }
      : prev.latest,
    progress: d.progress ?? prev.progress,
    shown: { result, audioUrl: d.audio_url, items: d.items, replay: false },
  };
}

/** What a failed send says: the server's own sentence when it gave one, else a plain one. */
function failureText(err: unknown): string {
  if (err instanceof ApiError) return err.fromServer ? err.message : "Không gửi được bản ghi.";
  return "Mất kết nối khi gửi. Bản ghi vẫn còn, hãy thử lại.";
}

/** The achievements this recording reached (D032), said once in a toast. */
function celebrate(list: { title: string }[] | undefined) {
  if (!list || list.length === 0) return;
  const names = list.map((a) => a.title).join(", ");
  notify(`${list.length > 1 ? `${list.length} thành tựu mới: ` : "Thành tựu mới: "}${names}. Xem ở trang Tiến độ.`, "ok");
}

export function Session({ mode, lessonId, steps, data, maxSizeMib }: SessionProps) {
  const enabled = useRecordingEnabled();
  const meter = useMeter(mode !== "preview");
  const attempt = useLessonAttempt(mode, lessonId);
  const [s, setS] = useState<State>(() => startState(steps, data));
  const control = useRef<RecorderControl | null>(null);
  // The step's heading takes the focus after the learner moves to it (rail, prev, next, retry).
  const focusHead = useRef(false);
  const { index, round, results, passed, shown, summary } = s;
  const step = steps[index];

  useEffect(() => {
    if (!focusHead.current) return;
    focusHead.current = false;
    document.getElementById("step-h")?.focus();
  }, [index, round, shown, summary]);

  useEffect(() => {
    if (data && mode !== "review") document.title = `${data.lesson.title} · Luyện tập`;
  }, [data, mode]);

  if (!step) return null;

  const go = (target: number) => {
    const i = Math.max(0, Math.min(target, steps.length - 1));
    const next = steps[i];
    focusHead.current = true;
    setS((prev) => ({
      ...prev,
      index: i,
      round: next ? resumeRound(next, prev.results[next.step_id]) : 1,
      shown: null,
      summary: false,
    }));
  };

  const submit = async (audio: Blob, name: string) => {
    try {
      const d = await attempt.mutateAsync({ step, round, audio, name });
      control.current?.done();
      setS((prev) => recordAttempt(prev, step, round, d, new Date().toISOString()));
      if (d.completed_now) notify("Hoàn thành bài học. Làm tốt lắm!", "ok");
      celebrate(d.achievements);
    } catch (err) {
      notify(failureText(err), "error", true);
    }
  };

  const total = steps.length;
  const passedCount = steps.filter((x) => passed.has(x.step_id)).length;
  const band = data ? data.lesson.band : "B2";
  const { world } = worldOf(band);
  const limits = step.kind === "free" ? (step.round_limits ?? []) : [];
  const last = s.latest[step.step_id];
  const keep = keepWords(step);
  const ratio = data?.lesson.pass_ratio ?? 0.8;
  const meterLine = mode === "preview" ? null : meterText(meter.data);

  if (summary) {
    const done = mode === "lesson" && s.progress ? s.progress.completed : completeHere(steps, passed, results, ratio);
    return (
      <div id="lesson" className="st-page ls-page lesson-page" data-world={world} data-lesson-id={lessonId} data-mode={mode}>
        <Crumb mode={mode} lessonId={lessonId} />
        <Hero mode={mode} data={data} total={total} passedCount={passedCount} />
        {mode === "preview" && <PreviewNote />}
        <LessonSummary
          mode={mode}
          lessonId={lessonId}
          total={total}
          passedCount={passedCount}
          done={done}
          freeDone={s.progress?.free_done}
          missed={missedWords(steps, results, mode === "preview")}
          next={data?.next_lesson}
          onAgain={() => go(0)}
        />
      </div>
    );
  }

  return (
    <div id="lesson" className="st-page ls-page lesson-page" data-world={world} data-lesson-id={lessonId} data-mode={mode}>
      <Crumb mode={mode} lessonId={lessonId} />
      <Hero mode={mode} data={data} total={total} passedCount={passedCount} />
      {mode === "preview" && <PreviewNote />}

      <div className="ls-layout lesson-layout" id="lesson-layout">
        <nav className="ls-rail step-rail" id="step-rail" aria-label="Các bước của bài học">
          <div className="ls-track" aria-hidden="true">
            <span style={{ width: `${total ? (passedCount / total) * 100 : 0}%` }} />
          </div>
          <ol>
            {steps.map((x, i) => {
              const st = stateOf(x.step_id, passed, results);
              const label = st === "passed" ? "đã đạt" : st === "tried" ? "đã thử" : "chưa làm";
              const now = i === index;
              return (
                <li key={x.step_id} className={`${st}${now ? " now" : ""}`} aria-current={now ? "step" : undefined}>
                  <button
                    type="button"
                    className={`rail-step st-step${st === "passed" ? " is-done" : ""}${now ? " is-active" : ""}`}
                    onClick={() => go(i)}
                  >
                    <span className="rail-mark st-step-num" aria-hidden="true">
                      {st === "passed" ? <Icon name="check" className="icon rail-icon" /> : i + 1}
                    </span>
                    <span className="rail-text">
                      <span className="rail-title">{x.display_title}</span>
                      <span className="rail-stage">{x.stage_name}</span>
                    </span>
                    <span className="visually-hidden">, {label}</span>
                  </button>
                </li>
              );
            })}
          </ol>
        </nav>

        <div className="ls-main">
          <section className="st-card step-card" id="step-card" aria-labelledby="step-h">
            <div id="step-body">
              <StepView key={step.step_id} step={step} index={index} total={total} round={round} reviewing={mode === "review"} />
              {last && !shown && <LastTry attempt={last} onShow={() => setS((p) => ({ ...p, shown: { result: last.result, audioUrl: last.audio_url, replay: true } }))} />}
            </div>

            {shown ? (
              <Feedback
                result={shown.result}
                audioUrl={shown.audioUrl}
                items={shown.items}
                moreRounds={!shown.replay && step.kind === "free" && round < limits.length && !!shown.result.measured}
                round={round}
                limits={limits}
                isLast={index === total - 1}
                onNextRound={() => setS((p) => ({ ...p, round: p.round + 1, shown: null }))}
                onNextStep={() => go(index + 1)}
                onFinish={() => setS((p) => ({ ...p, shown: null, summary: true }))}
                onRetry={() => {
                  focusHead.current = true;
                  setS((p) => ({ ...p, shown: null }));
                }}
              />
            ) : (
              <form id="step-form" className="step-recorder">
                <Recorder
                  key={`${index}:${round}`}
                  submitLabel="Nộp lượt này"
                  hint={`Định dạng wav, flac, mp3, m4a hoặc webm, tối đa ${maxSizeMib} MiB.`}
                  floorSeconds={1}
                  minSeconds={step.min_seconds}
                  maxSeconds={limitOf(step, round)}
                  enabled={enabled}
                  onSubmit={submit}
                  controlRef={control}
                />
              </form>
            )}

            {meterLine && (
              <p className="ls-meter" id="ls-meter">
                {meterLine}
              </p>
            )}
            <div className="ls-nav" id="ls-nav">
              <button type="button" className="st-link-button" id="ls-prev" disabled={index === 0} onClick={() => go(index - 1)}>
                <Icon name="arrow-right" className="icon flip" /> Bước trước
              </button>
              <button type="button" className="st-link-button" id="ls-next" disabled={index >= total - 1} onClick={() => go(index + 1)}>
                Bước sau <Icon name="arrow-right" />
              </button>
            </div>
          </section>

          {(keep.words.length > 0 || step.tip) && (
            <aside className="ls-side" id="ls-side" aria-label="Bỏ túi">
              <h3>{keep.words.length > 0 ? "Bỏ túi" : "Mẹo nhỏ"}</h3>
              {keep.words.length > 0 && (
                <ul className="ls-keep">
                  {keep.words.map((w, i) => (
                    <li key={i} lang="en">
                      {w}
                    </li>
                  ))}
                </ul>
              )}
              {step.tip && <p className="ls-tip">{step.tip}</p>}
            </aside>
          )}
        </div>
      </div>
    </div>
  );
}

function LastTry({ attempt, onShow }: { attempt: LastAttempt; onShow: () => void }) {
  return (
    <div className="last-try">
      <span>
        <Icon name="clock" />
        Lần gần nhất: <b>{attempt.passed ? "Đạt" : "Chưa đạt"}</b> · {localTime(attempt.created_at)}
      </span>
      {attempt.result.teacher_reviewed && <span className="badge state-on">Giáo viên đã xem lại</span>}
      <button type="button" className="link-button" id="show-last" onClick={onShow}>
        Xem lại kết quả
      </button>
    </div>
  );
}

function Crumb({ mode, lessonId }: { mode: Mode; lessonId: string }) {
  return (
    <p className="crumb ls-crumb">
      {mode === "preview" ? (
        <a href={`/teach/lessons/${encodeURIComponent(lessonId)}`}>
          <Icon name="arrow-right" className="icon flip" /> Quay lại soạn bài
        </a>
      ) : (
        <a href="/practice">
          <Icon name="arrow-right" className="icon flip" /> Lộ trình học
        </a>
      )}
    </p>
  );
}

function PreviewNote() {
  return (
    <div className="notice notice-info" id="preview-note">
      <b>Xem thử bản nháp.</b> Bạn đang thấy bài học đúng như sinh viên sẽ thấy. Bản ghi của bạn được đo rồi bỏ đi, không lưu và không tính vào thống kê.
    </div>
  );
}

/** The scene of the band's world with its companion (D093); the review has its own words and the B2 world. */
export function Hero({ mode, data, total, passedCount }: { mode: Mode; data: LessonData | null; total: number; passedCount: number }) {
  if (mode === "review" || !data) {
    const { world } = worldOf("B2");
    return (
      <header className="st-hero lesson-head" id="lesson-head">
        <div className="st-hero-copy">
          <p className="st-place">
            <b>Ôn tập</b>
            <span>Giãn cách 1 · 3 · 7 ngày</span>
          </p>
          <h1>Ôn tập hôm nay</h1>
          <p className="st-hero-lede">Những từ máy chưa nghe ra quay lại đây. Nói câu mới của riêng bạn, không cần nhớ nguyên văn.</p>
        </div>
        <Companion world={world} say="Mỗi lần ôn là một lần nhớ lâu hơn." />
      </header>
    );
  }
  const { name, say, world } = worldOf(data.lesson.band);
  const l = data.lesson;
  return (
    <header className="st-hero lesson-head" id="lesson-head">
      <div className="st-hero-copy">
        <p className="st-place">
          <b>{l.band}</b>
          <span id="ls-world">{name}</span>
          <span className="ls-unit">· {data.unit.title}</span>
        </p>
        <h1>{l.title}</h1>
        {l.summary && <p className="st-hero-lede">{l.summary}</p>}
        <p className="st-meta">
          <span>
            <Icon name="list" />
            {total} bước
          </span>
          <span>
            <Icon name="check-circle" />
            <span id="lesson-progress-text">{passedCount}/{total} bước đã đạt</span>
          </span>
        </p>
      </div>
      <Companion world={world} say={say} />
    </header>
  );
}

export function Companion({ world, say }: { world: string; say: string }) {
  return (
    <div className="st-companion" aria-hidden="true">
      <p className="st-say" id="ls-say">
        {say}
      </p>
      <img id="ls-mascot" src={`/static/art/adventure/mascot-${world}-v3.webp`} alt="" width={210} height={210} />
    </div>
  );
}
