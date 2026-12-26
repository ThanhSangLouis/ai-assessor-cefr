import { Companion } from "../Companion";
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
import { limitOf, meterText, missedWords, resumeRound, stateOf, worldOf, completeHere } from "./model";
import { RoundList, StepGoals, StepTask, StepView } from "./StepBody";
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
}

interface State {
  index: number;
  round: number;
  results: Record<string, AttemptResult>;
  firstRounds: Record<string, AttemptResult>;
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
    firstRounds: Object.fromEntries(Object.entries(results).filter(([, r]) => r.round === 1)),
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
    firstRounds: round === 1 ? { ...prev.firstRounds, [step.step_id]: result } : prev.firstRounds,
    results: { ...prev.results, [step.step_id]: result },
    passed: result.passed ? new Set([...prev.passed, step.step_id]) : prev.passed,
    latest: d.attempt_id
      ? {
          ...prev.latest,
          [step.step_id]: { result, audio_url: d.audio_url, passed: !!result.passed, round, created_at: now },
        }
      : prev.latest,
    progress: d.progress ?? prev.progress,
    shown: { result, audioUrl: d.audio_url, items: d.items },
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
    document.querySelector<HTMLButtonElement>("#step-rail [aria-current] button")?.focus();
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
  const theme = worldOf(band);
  const { world } = theme;
  const limits = step.kind === "free" ? (step.round_limits ?? []) : [];
  const activeRound = shown?.result.round || round;
  const last = s.latest[step.step_id];
  const ratio = data?.lesson.pass_ratio ?? 0.8;
  const meterLine = mode === "preview" ? null : meterText(meter.data);

  if (summary) {
    const done = mode === "lesson" && s.progress ? s.progress.completed : completeHere(steps, passed, results, ratio);
    return (
      <div id="lesson" className="st-page ls-page lesson-page st-banner-page" data-world={world} data-lesson-id={lessonId} data-mode={mode}>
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
          ipa={Object.assign({}, ...Object.values(results).map((r) => r?.ipa))}
          next={data?.next_lesson}
          onAgain={() => go(0)}
        />
      </div>
    );
  }

  return (
    <div id="lesson" className="st-page ls-page lesson-page st-banner-page" data-world={world} data-lesson-id={lessonId} data-mode={mode}>
      <Crumb mode={mode} lessonId={lessonId} />
      {mode === "preview" && <PreviewNote />}
      <div className="ls-layout lesson-layout sb-page" id="lesson-layout">
        <nav className="ls-rail step-rail" id="step-rail" aria-label={`Các bước của bài học, đã đạt ${passedCount}/${total}`}>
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
                      <span className="rail-title" id={now ? "step-h" : undefined}>{x.display_title}</span>
                    </span>
                    <span className="visually-hidden">, {label}</span>
                  </button>
                </li>
              );
            })}
          </ol>
        </nav>

        <div className="sb-stage">
          <section className="st-card sb-speak" id="sb-speak" aria-labelledby="step-h">
            <div className="sb-scene" id="step-card">
              <div className="sb-prompt" id="step-body" data-kind={step.kind}>
                <div className="prompt-header-row">
                  <span className="sb-level">{theme.band}</span>
                  <span id="ls-world">{theme.name}</span>
                  {data && <span>· {data.unit.title}</span>}
                </div>
                <h1 className={step.kind === "keywords" || !step.text ? "prompt-question" : "visually-hidden"}>
                  {data?.lesson.title ?? step.lesson_title ?? "Ôn tập hôm nay"}
                </h1>
                <StepTask step={step} />
                <StepView key={step.step_id} step={step} />
              </div>
              <Companion world={world} say={theme.say} />
            </div>
            <div className="sb-console">
              <RoundList step={step} round={activeRound} />
              {shown ? (
                <Feedback
                  result={shown.result}
                  first={s.firstRounds[step.step_id]}
                  audioUrl={shown.audioUrl}
                  items={shown.items}
                  step={step}
                  moreRounds={step.kind === "free" && activeRound < limits.length && !!shown.result.measured}
                  round={activeRound}
                  limits={limits}
                  isLast={index === total - 1}
                  onNextRound={() => setS((p) => ({ ...p, round: activeRound + 1, shown: null }))}
                  onNextStep={() => go(index + 1)}
                  onFinish={() => setS((p) => ({ ...p, shown: null, summary: true }))}
                  onRetry={() => {
                    focusHead.current = true;
                    setS((p) => ({ ...p, round: activeRound, shown: null }));
                  }}
                />
              ) : (
                <form id="step-form" className="step-recorder" data-min={step.min_seconds}>
                  <Recorder
                    studio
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

              {last && !shown && <LastTry attempt={last} onShow={() => setS((p) => ({ ...p, shown: { result: last.result, audioUrl: last.audio_url } }))} />}
              {meterLine && !shown && <p className="ls-meter" id="ls-meter">{meterLine}</p>}
            </div>
          </section>
        </div>
        {!shown && <StepGoals key={step.step_id} step={step} />}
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
          <p className="st-hero-lede">Ôn lại những từ chưa nghe rõ trong bản ghi trước. Nói câu mới của riêng bạn, không cần nhớ nguyên văn.</p>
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
