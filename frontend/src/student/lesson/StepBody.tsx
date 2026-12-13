// What a step asks the learner to do, drawn by its kind (D025, D113). A step's timers (the sentence
// shown for a few seconds, the planning time) belong to the step: they stop when the learner moves on,
// because the component is keyed by the step.
import { Fragment, useEffect, useState } from "react";
import { Icon } from "../../ui/Icon";
import { gapSegments, hintSegments, STEP_ICONS } from "./model";
import type { Step } from "./types";

/** The step's header, title, instruction and content, and its tip. */
export function StepView({
  step,
  index,
  total,
  round,
  reviewing,
}: {
  step: Step;
  index: number;
  total: number;
  round: number;
  reviewing: boolean;
}) {
  return (
    <>
      <div className="step-top">
        <span className={`stage-chip stage-${step.stage}`}>
          <Icon name={STEP_ICONS[step.kind] ?? "mic"} />
          {step.stage_name} · {step.kind_name}
        </span>
        <span className="muted">
          Bước {index + 1}/{total}
        </span>
      </div>
      <h2 id="step-h" tabIndex={-1}>
        {step.display_title}
      </h2>
      {step.instruction && <p className="instruction">{step.instruction}</p>}
      {reviewing && step.lesson_title && <p className="muted">Từ bài «{step.lesson_title}»</p>}
      <div className="step-content">
        <StepContent step={step} round={round} />
      </div>
      {step.tip && (
        <p className="step-tip">
          <b>Mẹo:</b> {step.tip}
        </p>
      )}
    </>
  );
}

function StepContent({ step, round }: { step: Step; round: number }) {
  switch (step.kind) {
    case "read_aloud":
      return (
        <>
          <ModelAudio src={step.model_audio_url} />
          <p className="read-text" lang="en">
            <Hinted text={step.text ?? ""} words={step.hint_words} />
          </p>
        </>
      );
    case "repeat":
      return <Repeat step={step} />;
    case "look_up":
      return <LookUp step={step} />;
    case "gap":
      return (
        <>
          <p className="read-text" lang="en">
            {gapSegments(step.text ?? "").map((s, i) =>
              s.blank ? (
                <span key={i} className="blank" aria-label={`chỗ trống ${s.blank}`}>
                  {s.text}
                </span>
              ) : (
                <Fragment key={i}>{s.text}</Fragment>
              ),
            )}
          </p>
          <p className="eyebrow">Ngân hàng từ</p>
          <Chips words={step.hint_words} cls="word-chips bank" />
        </>
      );
    case "keywords":
      return (
        <>
          <p className="eyebrow">Từ khóa</p>
          <Chips words={step.keywords} cls="word-chips big" />
        </>
      );
    case "starter":
      return (
        <>
          <p className="question" lang="en">
            {step.text}
          </p>
          <p className="eyebrow">Khung câu</p>
          <p className="frame" lang="en">
            {step.starter} …
          </p>
          {(step.keywords ?? []).length > 0 && (
            <>
              <p className="eyebrow">Nên dùng</p>
              <Chips words={step.keywords} />
            </>
          )}
        </>
      );
    case "picture":
      return (
        <>
          {step.image_url && (
            <img className="step-image" src={step.image_url} alt={step.image_alt || "Ảnh để mô tả"} />
          )}
          {step.text && (
            <p className="question" lang="en">
              {step.text}
            </p>
          )}
          <p className="eyebrow">Ngân hàng từ</p>
          <Chips words={step.hint_words} cls="word-chips bank" />
        </>
      );
    case "outline":
      return <Outline step={step} />;
    case "free":
      return <Free step={step} round={round} />;
    default:
      return null;
  }
}

/** The words of the text that the step wants said: hint words are bold, everything else is plain. */
function Hinted({ text, words }: { text: string; words: string[] | undefined }) {
  return (
    <>
      {hintSegments(text, words).map((s, i) =>
        s.hint ? (
          <b key={i} className="hint-word">
            {s.text}
          </b>
        ) : (
          <Fragment key={i}>{s.text}</Fragment>
        ),
      )}
    </>
  );
}

function ModelAudio({ src, label = "Giọng mẫu" }: { src: string | null | undefined; label?: string }) {
  if (!src) return null;
  return (
    <div className="model-audio">
      <span className="eyebrow">
        <Icon name="volume" />
        {label}
      </span>
      <audio controls preload="none" src={src} />
    </div>
  );
}

function Chips({ words, cls = "word-chips" }: { words: readonly string[] | undefined; cls?: string }) {
  if (!words || words.length === 0) return null;
  return (
    <ul className={cls}>
      {words.map((w, i) => (
        <li key={i} lang="en">
          {w}
        </li>
      ))}
    </ul>
  );
}

/** Repeat after the voice, with the text hidden on request, to try it from memory. */
function Repeat({ step }: { step: Step }) {
  const [veiled, setVeiled] = useState(false);
  return (
    <>
      {step.model_audio_url ? (
        <ModelAudio src={step.model_audio_url} label="Nghe câu mẫu" />
      ) : (
        <p className="notice notice-info">Bài này chưa có giọng mẫu: đọc câu dưới đây rồi nhắc lại không nhìn chữ.</p>
      )}
      <p className={`read-text${veiled ? " veiled" : ""}`} lang="en" id="repeat-text">
        {step.text}
      </p>
      <button type="button" className="secondary small" id="toggle-text" onClick={() => setVeiled(!veiled)}>
        <Icon name="eye-off" />
        <span>{veiled ? "Hiện lại chữ" : "Ẩn chữ để tự thử"}</span>
      </button>
    </>
  );
}

/** Shows the sentence for a few seconds, then hides it again: the learner says it from memory. */
function LookUp({ step }: { step: Step }) {
  const total = Number(step.show_seconds) || 5;
  // null: not yet shown; a number: the seconds left on the countdown.
  const [left, setLeft] = useState<number | null>(null);
  useEffect(() => {
    if (left === null || left <= 0) return;
    const timer = window.setTimeout(() => setLeft(left - 1), 1000);
    return () => window.clearTimeout(timer);
  }, [left]);
  const showing = left !== null && left > 0;
  const finished = left === 0;
  return (
    <div className="look-up">
      <p className="read-text" lang="en" id="look-text" hidden={!showing}>
        {step.text}
      </p>
      <p className="look-hidden" id="look-hidden" hidden={showing}>
        {finished
          ? "Câu đã ẩn. Bây giờ ghi âm và nói lại câu."
          : `Câu đang ẩn. Bấm để xem trong ${total} giây.`}
      </p>
      <button type="button" className="secondary" id="show-text" disabled={showing} onClick={() => setLeft(total)}>
        <Icon name="eye" />
        <span>{finished ? "Xem lại câu" : "Hiện câu"}</span>
      </button>
      <span className="look-countdown" id="look-countdown" aria-live="polite">
        {showing ? `Còn ${left} giây` : ""}
      </span>
    </div>
  );
}

/** The outline of the talk, its linking words, and (for A2) the lesson's words, with a planning countdown. */
function Outline({ step }: { step: Step }) {
  const markers = (step.markers ?? []).map((g) => g.join(" / "));
  return (
    <>
      {step.text && (
        <p className="question" lang="en">
          {step.text}
        </p>
      )}
      {(step.outline ?? []).length > 0 && (
        <ol className="outline-points">
          {(step.outline ?? []).map((p, i) => (
            <li key={i}>{p}</li>
          ))}
        </ol>
      )}
      {markers.length > 0 && (
        <>
          <p className="eyebrow">Từ nối theo thứ tự</p>
          <Chips words={markers} />
        </>
      )}
      {/* D113: A2 keeps the lesson's words at hand while it plans the talk. */}
      {(step.keywords ?? []).length > 0 && (
        <>
          <p className="eyebrow">Từ của bài nên dùng</p>
          <Chips words={step.keywords} />
        </>
      )}
      {Number(step.prep_seconds) > 0 && <Prep seconds={Number(step.prep_seconds)} />}
    </>
  );
}

/** The planning time before the talk: started by the learner, counted down, then it is time to speak. */
function Prep({ seconds }: { seconds: number }) {
  const [left, setLeft] = useState<number | null>(null);
  useEffect(() => {
    if (left === null || left <= 0) return;
    const timer = window.setTimeout(() => setLeft(left - 1), 1000);
    return () => window.clearTimeout(timer);
  }, [left]);
  const started = left !== null;
  let text = "";
  if (left !== null) text = left > 0 ? `Chuẩn bị: ${left} giây` : "Hết giờ chuẩn bị. Bắt đầu nói.";
  return (
    <div className="prep">
      <button type="button" className="secondary" id="start-prep" disabled={started} onClick={() => setLeft(seconds)}>
        <Icon name="clock" />
        <span>Bắt đầu chuẩn bị {seconds} giây</span>
      </button>
      <span className="prep-clock" id="prep-clock" aria-live="polite">
        {text}
      </span>
    </div>
  );
}

/** A free step's rounds (the one on screen is marked) and its missions. */
function Free({ step, round }: { step: Step; round: number }) {
  const limits = step.round_limits ?? [];
  return (
    <>
      <p className="prompt">{step.text}</p>
      {limits.length > 1 && (
        <ol className="round-pills" aria-label="Các lượt nói">
          {limits.map((s, i) => (
            <li key={i} className={i + 1 === round ? "now" : i + 1 < round ? "done" : undefined}>
              Lượt {i + 1} · {s} giây
            </li>
          ))}
        </ol>
      )}
      {(step.missions ?? []).length > 0 && (
        <>
          <p className="eyebrow">Mục tiêu</p>
          <ul className="mission-mini">
            {(step.missions ?? []).map((m, i) => (
              <li key={i}>
                {m.label}
                {(m.words ?? []).length > 0 && (
                  <>
                    : <span lang="en">{(m.words ?? []).join(", ")}</span>
                  </>
                )}
              </li>
            ))}
          </ul>
        </>
      )}
    </>
  );
}
