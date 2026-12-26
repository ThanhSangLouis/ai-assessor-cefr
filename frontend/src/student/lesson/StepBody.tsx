// What a step asks the learner to do, drawn by its kind (D025, D113). A step's timers (the sentence
// shown for a few seconds, the planning time) belong to the step: they stop when the learner moves on,
// because the component is keyed by the step.
import { Fragment, useEffect, useState } from "react";
import { Icon } from "../../ui/Icon";
import { Ipa } from "../../ui/Ipa";
import { gapSegments, hintSegments } from "./model";
import type { Step } from "./types";

export function StepView({ step }: { step: Step }) {
  const guidance = step.instruction?.trim().replace(
    /^Nói tự do(?: về đề dưới đây)?, [23] lượt\. Mỗi lượt ngắn hơn lượt trước: nói lại cùng nội dung, nhanh và ít ngừng hơn\.$/,
    "Ở lượt sau, nói lại cùng nội dung nhanh hơn và ít ngừng hơn.",
  );
  return (
    <div className="step-content">
      <StepContent step={step} />
      {step.kind === "free" && guidance && <p className="instruction">{guidance}</p>}
    </div>
  );
}

// Keep the action short, while retaining teacher-written instructions verbatim.
const actions = {
  read_aloud: <>Đọc to <strong>đoạn văn</strong></>,
  repeat: <>Nhắc lại <strong>câu mẫu</strong></>,
  look_up: <>Ghi nhớ và <strong>nói lại câu</strong></>,
  gap: <>Chọn từ và <strong>đọc cả câu</strong></>,
  starter: <>Trả lời bằng <strong>khung câu</strong></>,
  picture: <>Mô tả <strong>bức tranh</strong></>,
  outline: <>Nói theo <strong>dàn ý</strong></>,
};

const shortGuidance = new Map([
  ["Đọc to câu, tự chọn từ cho mỗi chỗ trống. Có từ không dùng đến.", "Điền mỗi chỗ trống bằng một từ. Có từ thừa."],
  ["Đọc to câu, tự điền từ vào chỗ trống. Chọn từ trong ngân hàng từ; có từ không dùng đến.", "Chọn từ bên dưới cho từng chỗ trống. Có từ thừa."],
  ["Đọc to hai câu, tự chọn từ cho mỗi chỗ trống.", "Điền từ vào chỗ trống rồi đọc to cả hai câu."],
  ["Chuẩn bị một phút, rồi nói theo dàn ý. Dùng first, then, finally.", "Dùng first, then và finally để nối các ý."],
  ["Chuẩn bị 30 giây, rồi kể theo dàn ý. Dùng từ nối để chuyển ý.", "Kể lại câu chuyện, dùng từ nối để chuyển ý."],
  ["Đọc to cả đoạn, rõ và đúng nhịp.", "Đọc rõ từng từ, giữ nhịp tự nhiên."],
  ["Trả lời câu hỏi, bắt đầu bằng khung câu cho sẵn.", "Bắt đầu bằng cụm từ bên dưới."],
  ["Trả lời câu hỏi, bắt đầu bằng khung câu cho sẵn rồi nói tiếp bằng lời của bạn. Thêm một lý do hay một ví dụ.", "Hoàn thành câu rồi thêm một lý do hoặc ví dụ."],
  ["Nhìn tranh và tả những gì bạn thấy bằng vài câu ngắn. Dùng các từ trong ngân hàng từ; nói thành câu, đừng chỉ đọc danh sách từ.", "Dùng các từ gợi ý để nói vài câu ngắn về những gì bạn thấy."],
  ["Chuẩn bị, rồi nói theo dàn ý với từ nối để chuyển ý.", "Dùng từ nối để chuyển ý."],
  ["Chuẩn bị trong thời gian cho phép, rồi nói theo dàn ý. Dùng từ nối để chuyển ý.", "Dùng từ nối để chuyển ý."],
  ["Chuẩn bị trong thời gian cho phép, rồi nói theo dàn ý. Dùng từ nối để chuyển ý và các từ của bài.", "Dùng từ nối và các từ của bài."],
  ["Đọc câu trong lúc nó còn hiện. Khi chữ ẩn đi, nói lại câu.", ""],
  ["Đọc câu trong lúc nó còn hiện. Khi chữ ẩn đi, nhìn lên và nói lại câu.", "Khi câu biến mất, nhìn lên và nói lại."],
]);

export function StepTask({ step }: { step: Step }) {
  if (step.kind === "free" || step.kind === "keywords") return null;
  const text = step.instruction?.trim() ?? "";
  let detail = shortGuidance.get(text) ?? text;
  if (text === "Nghe câu mẫu một lần rồi nhắc lại. Lần thứ hai thử không nhìn chữ.") {
    detail = step.model_audio_url ? "Nghe một lần rồi nhắc lại. Lần sau, thử ẩn chữ." : "Đọc câu một lần, sau đó ẩn chữ và nói lại.";
  }
  if (text === "Nghe giọng mẫu (nếu có) rồi đọc to cả đoạn. Từ gợi ý được tô đậm; đọc rõ, đúng nhịp, không cần nhanh.") {
    detail = "Đọc rõ, đúng nhịp. Chú ý các từ in đậm.";
  }
  return (
    <>
      <h2 className="lesson-task">{actions[step.kind]}</h2>
      {detail && <p className="instruction">{detail}</p>}
    </>
  );
}

const keywordTasks = new Map([
  ["Nói hai câu ngắn về đề bài có các từ dưới đây.", <>Nói <strong>2 câu ngắn</strong> bằng tiếng Anh</>],
  ["Nói một câu về buổi sáng của bạn có các từ dưới đây.", <>Nói <strong>1 câu</strong> về buổi sáng của bạn</>],
  ["Nói hai câu về một chuyến đi của bạn có các từ dưới đây.", <>Nói <strong>2 câu</strong> về chuyến đi của bạn</>],
  ["Nói hai câu nêu ý của bạn về học trực tuyến có các từ dưới đây.", <>Nêu ý kiến về học trực tuyến trong <strong>2 câu</strong></>],
]);

function KeywordTask({ instruction }: Pick<Step, "instruction">) {
  const flexible = instruction === "Nói một hay hai câu của riêng bạn có các từ dưới đây. Mọi dạng của từ đều được tính (go, went, going).";
  return (
    <>
      <h2 className="keyword-task">
        {flexible ? <>Nói <strong>1–2 câu</strong> của riêng bạn</>
          : keywordTasks.get(instruction ?? "") ?? (instruction || "Nói về chủ đề dưới đây")}
      </h2>
      {flexible && <p className="instruction">Có thể đổi dạng từ, ví dụ go, went hoặc going.</p>}
    </>
  );
}

function StepContent({ step }: { step: Step }) {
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
          <Chips words={step.hint_words} ipa={step.ipa} cls="word-chips bank" />
        </>
      );
    case "keywords":
      return (
        <>
          <KeywordTask instruction={step.instruction} />
          <KeywordList words={step.keywords} ipa={step.ipa} />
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
              <Chips words={step.keywords} ipa={step.ipa} />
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
          <Chips words={step.hint_words} ipa={step.ipa} cls="word-chips bank" />
        </>
      );
    case "outline":
      return <Outline step={step} />;
    case "free":
      return <p className="prompt">{step.text}</p>;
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

/** Offer a pronunciation when the device has an English voice. */
function KeywordList({ words, ipa }: { words: Step["keywords"]; ipa: Step["ipa"] }) {
  const [voice, setVoice] = useState<SpeechSynthesisVoice>();
  useEffect(() => {
    if (!("speechSynthesis" in window)) return;
    const synth = window.speechSynthesis;
    const refresh = () => setVoice(synth.getVoices().find(v => v.localService && /^en(-|$)/i.test(v.lang)));
    refresh();
    synth.addEventListener("voiceschanged", refresh);
    return () => {
      synth.removeEventListener("voiceschanged", refresh);
      synth.cancel();
    };
  }, []);
  if (!words?.length) return null;
  const chipClass = words.some(word => word.length > 8) ? "word-chips big long-words" : "word-chips big";
  function listen(word: string) {
    if (!voice || document.querySelector('#rec[data-state="recording"]')) return;
    const speech = new SpeechSynthesisUtterance(word);
    speech.voice = voice;
    speech.lang = voice.lang;
    speech.rate = 0.88;
    window.speechSynthesis.cancel();
    window.speechSynthesis.speak(speech);
  }
  return (
    <>
      <div className="keyword-tools">
        <b>Dùng các từ sau</b>
        {voice && <span className="keyword-listen">Bấm vào từ để nghe mẫu</span>}
      </div>
      {!voice ? <Chips words={words} ipa={ipa} cls={chipClass} /> : (
      <ul className={chipClass}>
        {words.map((word, i) => (
          <li className="spoken-word" key={i}>
            <button type="button" aria-label={`Nghe từ ${word}`} onClick={() => listen(word)}>
              <Icon name="volume" /><span lang="en">{word}</span> <Ipa text={ipa?.[word]} />
            </button>
          </li>
        ))}
      </ul>
      )}
    </>
  );
}

function Chips({ words, ipa, cls = "word-chips" }: { words: readonly string[] | undefined; ipa?: Step["ipa"]; cls?: string }) {
  if (!words || words.length === 0) return null;
  return (
    <ul className={cls}>
      {words.map((w, i) => (
        <li key={i} lang="en">
          {w} <Ipa text={ipa?.[w]} />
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
      <ModelAudio src={step.model_audio_url} label="Nghe câu mẫu" />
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
          <Chips words={step.keywords} ipa={step.ipa} />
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
        <span>Chuẩn bị {seconds} giây</span>
      </button>
      <span className="prep-clock" id="prep-clock" aria-live="polite">
        {text}
      </span>
    </div>
  );
}

export function RoundList({ step, round }: { step: Step; round: number }) {
  const limits = step.round_limits ?? [];
  if (step.kind !== "free" || limits.length < 2) return null;
  return (
    <ol className="round-pills" aria-label="Các lượt nói">
      {limits.map((seconds, i) => (
        <li key={i} aria-current={i + 1 === round ? "step" : undefined}
          className={i + 1 === round ? "now" : i + 1 < round ? "done" : undefined}>
          <span className="round-label">
            {i + 1 < round && <><Icon name="check" /><span className="visually-hidden">Đã hoàn thành </span></>}
            Lượt {i + 1}
          </span>
          <strong>{seconds} giây</strong>
        </li>
      ))}
    </ol>
  );
}

export function StepGoals({ step }: { step: Step }) {
  if (!step.tip && !step.missions?.length) return null;
  return (
    <aside className="ls-goals st-card" aria-label="Hướng dẫn luyện nói">
      {!!step.missions?.length && (
        <details open className="ls-missions">
          <summary className="eyebrow">Mục tiêu</summary>
          <ul className="mission-mini">
            {step.missions.map((mission, i) => (
              <li key={i}>
                {mission.label}
                <Chips words={mission.words ?? []} />
              </li>
            ))}
          </ul>
        </details>
      )}
      {step.tip && <details className="ls-tip"><summary>Mẹo nói</summary><p>{step.tip}</p></details>}
    </aside>
  );
}
