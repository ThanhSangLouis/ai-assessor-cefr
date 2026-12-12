// What one attempt says (D039, D078): the verdict, the tip, what changed since the first round, the words
// the machine heard and the moments to play them from, the gaps, what the machine found, the review's
// schedule and the recording to hear again. Feedback follows the attempt, and asks for one fix at a time;
// "Máy chưa nghe ra" is what the machine did not hear, never called a mistake.
import { useEffect, useRef } from "react";
import { Icon } from "../../ui/Icon";
import { dmy } from "../path/model";
import { clock } from "../report/model";
import { GAP_NAMES, markOf, reviewLine, wordTitle } from "./model";
import type { AttemptResult, ReviewItem } from "./types";

export function Feedback({
  result,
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
  const player = useRef<HTMLAudioElement>(null);
  // The result is what the learner reads next: it takes the focus when it appears.
  useEffect(() => {
    box.current?.focus();
  }, []);

  // A moment of the recording: its start, a little earlier so the word is not cut.
  const playFrom = (start: number) => {
    const audio = player.current;
    if (!audio) return;
    audio.currentTime = Math.max(0, start - 0.3);
    void audio.play().catch(() => {});
  };

  return (
    <div className="step-feedback" id="step-feedback" tabIndex={-1} aria-live="polite" ref={box}>
      <Verdict result={result} />
      {result.tip && (
        <p className="tip">
          <Icon name="sparkle" />
          <span>
            <b>Gợi ý:</b> {result.tip}
          </span>
        </p>
      )}
      {(result.changes ?? []).length > 0 && (
        <>
          <p className="eyebrow">So với lượt 1</p>
          <ul className="change-list">
            {(result.changes ?? []).map((c, i) => (
              <li key={i}>{c}</li>
            ))}
          </ul>
        </>
      )}
      <MarkedText words={result.words} onPlay={playFrom} />
      <GapList gaps={result.gaps} />
      <Found result={result} onPlay={playFrom} />
      <Signals signals={result.signals} />
      {(items ?? []).length > 0 && <ReviewOutcome items={items ?? []} />}
      {result.teacher_reviewed && (
        <p className="notice notice-info">
          <b>Giáo viên đã xem lại lượt này.</b>
          {result.teacher_note ? ` ${result.teacher_note}` : ""}
        </p>
      )}
      {audioUrl && (
        <div className="replay">
          <span className="eyebrow">
            <Icon name="headphones" />
            Nghe lại lượt của bạn
          </span>
          <audio id="attempt-audio" ref={player} controls preload="metadata" src={audioUrl} />
        </div>
      )}
      <div className="button-row feedback-actions">
        {moreRounds ? (
          <button type="button" id="next-round" onClick={onNextRound}>
            <span>
              Lượt {round + 1} · {limits[round]} giây
            </span>
            <Icon name="arrow-right" />
          </button>
        ) : isLast ? (
          <button type="button" id="finish" onClick={onFinish}>
            <Icon name="trophy" />
            <span>Xem tổng kết</span>
          </button>
        ) : (
          <button type="button" id="next-step" onClick={onNextStep}>
            <span>Bước tiếp</span>
            <Icon name="arrow-right" />
          </button>
        )}
        <button type="button" className="secondary" id="retry-step" onClick={onRetry}>
          <Icon name="refresh" />
          <span>Làm lại bước này</span>
        </button>
      </div>
    </div>
  );
}

function Verdict({ result }: { result: AttemptResult }) {
  if (!result.measured) {
    return (
      <div className="verdict warn">
        <Icon name="info" />
        <span>
          <b>Chưa đo được lượt này.</b> Xem gợi ý bên dưới rồi ghi lại.
        </span>
      </div>
    );
  }
  if (result.passed) {
    return (
      <div className="verdict ok">
        <Icon name="check-circle" />
        <span>
          <b>Đạt bước này.</b>
        </span>
      </div>
    );
  }
  return (
    <div className="verdict todo">
      <Icon name="refresh" />
      <span>
        <b>Chưa đạt.</b> Thử lại một lượt nữa, theo gợi ý bên dưới.
      </span>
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
          Máy nghe ra
        </li>
        <li>
          <span className="dot unsure" aria-hidden="true" />
          Chưa chắc
        </li>
        <li>
          <span className="dot missed" aria-hidden="true" />
          Máy chưa nghe ra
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
              máy nghe «<span lang="en">{g.said}</span>» ·{" "}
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
          <p className="eyebrow">Máy nghe thấy</p>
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
          <p className="eyebrow">Máy chưa nghe thấy</p>
          <ul className="word-chips missing">
            {missing.map((w, i) => (
              <li key={i} lang="en">
                {w}
              </li>
            ))}
          </ul>
        </>
      )}
    </>
  );
}

function Signals({ signals }: { signals: AttemptResult["signals"] }) {
  const items = (signals ?? []).filter((s) => s.text);
  if (items.length === 0) return null;
  return (
    <ul className="signal-list">
      {items.map((s, i) => {
        const mark = s.met === true ? "✓" : s.met === false ? "✗" : "·";
        const cls = s.met === true ? "met" : s.met === false ? "unmet" : undefined;
        return (
          <li key={i} className={cls}>
            <span aria-hidden="true">{mark}</span> {s.text}
          </li>
        );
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
                «<span lang="en">{i.word}</span>»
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
