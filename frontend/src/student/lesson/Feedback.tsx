// What one attempt says (D039, D078): the verdict, the tip, what changed since the first round, the words
// the machine heard and the moments to play them from, the gaps, what the machine found, the review's
// schedule and the recording to hear again. Feedback follows the attempt, and asks for one fix at a time;
// "Chưa nhận ra" is what the machine did not hear, never called a mistake.
import { useEffect, useRef } from "react";
import { AnswerPlayer } from "../Recorder";
import { Icon } from "../../ui/Icon";
import { Ipa } from "../../ui/Ipa";
import { dmy } from "../path/model";
import { clock } from "../report/model";
import { GAP_NAMES, goalRow, goalComment, attemptTip, feedbackTitle, neutralChange, speakingFeedback, markOf, reviewLine, wordTitle } from "./model";
import type { AttemptResult, ReviewItem, Step } from "./types";

export function Feedback({
  result,
  first,
  step,
  audioUrl,
  items,
  moreRounds,
  round,
  limits,
  isLast,
  onNextRound,
  onNextStep,
  onFinish,
  onRetry,
}: {
  result: AttemptResult;
  first?: AttemptResult;
  step: Step;
  audioUrl?: string;
  items?: ReviewItem[];
  moreRounds: boolean;
  round: number;
  limits: number[];
  isLast: boolean;
  onNextRound: () => void;
  onNextStep: () => void;
  onFinish: () => void;
  onRetry: () => void;
}) {
  const box = useRef<HTMLDivElement>(null);
  // The result is what the learner reads next: it takes the focus when it appears.
  useEffect(() => {
    box.current?.focus();
  }, []);

  // Use the original word timestamp, including its fractional seconds.
  const playFrom = (start: number) => {
    const audio = box.current?.querySelector("audio");
    if (!audio) return;
    audio.currentTime = Math.max(0, start);
    void audio.play().catch(() => {});
  };

  const signals = result.signals ?? [];
  const goals = signals.filter(s => typeof s.met === "boolean" && (s.label || s.text))
    .sort((a, b) => Number(a.met) - Number(b.met));
  const extra = signals.filter(s => s.met == null && s.text &&
    s.key !== "pauses_per_min" &&
    !(s.key === "distinct" && goals.some(g => g.key === "mission_unique_words")));
  const hasDetails = goals.length || extra.length || result.changes?.length || result.words?.length ||
    result.gaps?.length || result.found?.length || result.missing?.length;
  const coaching = step.kind === "free" && result.measured && goals.length
    ? speakingFeedback(result, round, moreRounds ? limits[round] : undefined, first)
    : null;
  const missingFrame = goals.some(s => s.key === "starter" && !s.met);
  const points = coaching?.points ?? goals
    .filter(s => !(missingFrame && s.key === "words_after"))
    .map(s => ({ met: s.met, text: goalComment(s, step.kind) }));
  const keywords = coaching?.keywords;
  const suggestions = step.missions?.find(m => m.kind === "use_words" && m.label === keywords?.label)?.words ?? [];
  const tip = coaching?.advice ?? attemptTip(result);
  return (
    <div className="step-feedback" id="step-feedback" tabIndex={-1} aria-live="polite" ref={box}>
      <Verdict result={result} />
      {result.measured && points.length > 0 && (
        <section className="ls-comments" aria-label="Nhận xét lượt này">
          <ul>
            {points.slice(0, 3).map((point, i) => (
              <li key={i} data-met={point.met}>
                <Icon name={point.met ? "check-circle" : "info"} />
                <span><span className="visually-hidden">{point.met ? "Đạt" : "Chưa đạt"} </span>{point.text}</span>
              </li>
            ))}
          </ul>
          {coaching?.comparison && <p>{coaching.comparison}</p>}
        </section>
      )}
      {tip && (
        <div className="ls-advice">
          <Icon name="sparkle" />
          <div>
            <b>{moreRounds && result.passed ? "Lượt tiếp theo" : result.passed ? "Gợi ý luyện tập" : "Gợi ý cho lần thử tiếp theo"}</b>
            {tip}
            {keywords && suggestions.length > 0 && (
              <p lang="en">{suggestions.slice(0, Math.max(4, keywords.target ?? 0)).join(" · ")}</p>
            )}
          </div>
        </div>
      )}
      {!!hasDetails && (
        <details className="ls-analysis">
          <summary>Xem chi tiết bài nói</summary>
          {goals.length > 0 && (
            <ul className="ls-numbers">
              {goals.map((signal, i) => {
                const row = goalRow(signal, limits[round - 1]);
                const words = ["mission_use_words", "mission_unique_words", "words", "words_after", "keywords", "bank"].includes(signal.key ?? "");
                const label = signal.key === "coverage" ? "Từ khớp với mẫu"
                  : signal.key === "content" ? "Từ chính khớp với câu mẫu"
                  : signal.key === "time_used" ? "Thời gian nói tối thiểu"
                  : signal.key === "hints" ? "Từ gợi ý đã đọc" : row.label;
                const score = signal.unit === "%" && signal.value != null && signal.target != null
                  ? `${Math.round(signal.value * 100)}% · cần ${Math.round(signal.target * 100)}%`
                  : words && signal.value != null && signal.target != null
                  ? `${signal.value} từ · cần ${signal.target}`
                  : signal.key === "time_used" && signal.target != null
                    ? `${signal.target.toLocaleString("vi-VN")} giây`
                    : row.score;
                return <li key={i}><span>{label}</span>{score && <strong>{score}</strong>}</li>;
              })}
            </ul>
          )}
          {!!result.changes?.length && (
            <>
              <p className="eyebrow">So với lượt 1</p>
              <ul className="change-list">
                {result.changes.map((c, i) => <li key={i}>{neutralChange(c)}</li>)}
              </ul>
            </>
          )}
          <MarkedText words={result.words} onPlay={playFrom} />
          <GapList gaps={result.gaps} />
          <Found result={result} onPlay={playFrom} />
          <Signals signals={extra} />
        </details>
      )}
      {(items ?? []).length > 0 && <ReviewOutcome items={items ?? []} />}
      {result.teacher_reviewed && (
        <p className="notice notice-info">
          <b>Giáo viên đã xem lại lượt này.</b>
          {result.teacher_note ? ` ${result.teacher_note}` : ""}
        </p>
      )}
      {audioUrl && <AnswerPlayer source={audioUrl} />}
      <div className="button-row feedback-actions">
        {!result.measured && (
          <button type="button" id="retry-step" onClick={onRetry}>
            <Icon name="refresh" />
            <span>Ghi âm lại</span>
          </button>
        )}
        {moreRounds ? (
          <button type="button" id="next-round" onClick={onNextRound}>
            <span>
              Tiếp tục lượt {round + 1} · {limits[round]} giây
            </span>
            <Icon name="arrow-right" />
          </button>
        ) : isLast ? (
          <button type="button" id="finish" className={result.measured ? undefined : "secondary"} onClick={onFinish}>
            <Icon name="trophy" />
            <span>Xem tổng kết</span>
          </button>
        ) : (
          <button type="button" id="next-step" className={result.measured ? undefined : "secondary"} onClick={onNextStep}>
            <span>Bước tiếp</span>
            <Icon name="arrow-right" />
          </button>
        )}
        {result.measured && (
          <button type="button" className="secondary" id="retry-step" onClick={onRetry}>
            <Icon name="refresh" />
            <span>Ghi âm lại</span>
          </button>
        )}
      </div>
    </div>
  );
}

function Verdict({ result }: { result: AttemptResult }) {
  const state = !result.measured ? "warn" : result.passed ? "ok" : "todo";
  return (
    <div className={`verdict ${state}`}>
      <Icon name={state === "ok" ? "check-circle" : "info"} />
      <b>{feedbackTitle(result)}</b>
    </div>
  );
}

/** The words as the machine heard them: each is a mark, and a click plays the moment it was said. */
function MarkedText({ words, onPlay }: { words: AttemptResult["words"]; onPlay: (start: number) => void }) {
  if (!words || words.length === 0) return null;
  return (
    <>
      <p className="read-text marked" lang="en">
        {words.map((w, i) => {
          const st = markOf(w);
          const start = w.start_s;
          return (
            <span key={i}>
              <span
                className={`w ${st}${w.teacher ? " teacher" : ""}${start != null ? " seekable" : ""}`}
                title={wordTitle(w)}
                onClick={start != null ? () => onPlay(start) : undefined}
              >
                {w.text}
              </span>{" "}
            </span>
          );
        })}
      </p>
      <ul className="specimen-legend">
        <li>
          <span className="dot heard" aria-hidden="true" />
          Đã nhận ra
        </li>
        <li>
          <span className="dot unsure" aria-hidden="true" />
          Chưa rõ
        </li>
        <li>
          <span className="dot missed" aria-hidden="true" />
          Chưa nhận ra
        </li>
      </ul>
    </>
  );
}

function GapList({ gaps }: { gaps: AttemptResult["gaps"] }) {
  if (!gaps || gaps.length === 0) return null;
  return (
    <ul className="gap-list">
      {gaps.map((g, i) => (
        <li key={i} className={g.status}>
          <b>({g.index + 1})</b>{" "}
          {g.said && (
            <>
              nghe được «<span lang="en">{g.said}</span>» ·{" "}
            </>
          )}
          {GAP_NAMES[g.status] ?? g.status}
        </li>
      ))}
    </ul>
  );
}

function Found({ result, onPlay }: { result: AttemptResult; onPlay: (start: number) => void }) {
  const found = result.found ?? [];
  const missing = result.missing ?? [];
  return (
    <>
      {found.length > 0 && (
        <>
          <p className="eyebrow">Từ đã nhận ra</p>
          <ul className="word-chips found">
            {found.map((f, i) => (
              <li
                key={i}
                lang="en"
                className={f.start_s != null ? "seekable" : undefined}
                onClick={f.start_s != null ? () => onPlay(f.start_s ?? 0) : undefined}
              >
                {f.text}
                {f.start_s != null && <span className="hit-time"> {clock(f.start_s)}</span>}
              </li>
            ))}
          </ul>
        </>
      )}
      {missing.length > 0 && (
        <>
          <p className="eyebrow">Từ chưa nhận ra</p>
          <ul className="word-chips missing">
            {missing.map((w, i) => (
              <li key={i} lang="en">
                {w}
                <Ipa text={result.ipa?.[w]} />
              </li>
            ))}
          </ul>
        </>
      )}
    </>
  );
}

function Signals({ signals }: { signals: AttemptResult["signals"] }) {
  const items = (signals ?? []).filter(s => s.text);
  if (!items.length) return null;
  return (
    <ul className="ls-numbers">
      {items.map(({ key, value, text }, i) => {
        const n = value?.toLocaleString("vi-VN");
        if (n && key === "speaking_s") return <li key={i}>Thời gian nói<strong>{n} giây</strong></li>;
        if (n && key === "wpm") return <li key={i}>Tốc độ nói<strong>{n} từ/phút</strong></li>;
        if (n && key === "distinct") return <li key={i}>Số từ khác nhau<strong>{n} từ</strong></li>;
        return <li key={i}>{text?.replace("máy nghe ra", "nhận ra")}</li>;
      })}
    </ul>
  );
}

/** Review only: what happens next to each word or talk of the session. */
function ReviewOutcome({ items }: { items: ReviewItem[] }) {
  return (
    <>
      <p className="eyebrow">Lịch ôn</p>
      <ul className="change-list">
        {items.map((i, n) => (
          <li key={n}>
            {i.word ? (
              <>
                «<span lang="en">{i.word}</span>» <Ipa text={i.ipa} />
              </>
            ) : (
              "Bài nói này"
            )}
            : {reviewLine(i, dmy)}
          </li>
        ))}
      </ul>
    </>
  );
}
