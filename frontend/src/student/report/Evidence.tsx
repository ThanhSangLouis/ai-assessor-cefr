import { AnswerPlayer } from "../Recorder";
// The recording and what it shows: the player, the transcript that lights up word by word as it plays
// (the word being said is marked, the words the recogniser could not hear are orange), and the moments
// the measurements point at. A click on a moment, a word or a citation plays it.
import { type RefObject, useEffect, useRef, Fragment } from "react";
import { Icon } from "../../ui/Icon";
import { clock, CRITERION_NAMES, EVIDENCE_KIND_NAMES, wordAt } from "./model";
import type { Assessment, Evidence as EvidenceData, ReportData, RecognisedWord, Shared } from "./types";

export function EvidenceCard({
  data,
  a,
  s,
  player,
}: {
  data: ReportData;
  a: Assessment;
  s: Shared;
  player: RefObject<HTMLAudioElement | null>;
}) {
  return (
    <section className="card anchor-target" id="report-evidence" aria-labelledby="evidence-h">
      <div className="sticky-player">
        <h2 id="evidence-h">{s.isStudent ? "Nghe lại" : "Nghe lại và xem bằng chứng"}</h2>
        {s.audioUnavailable ? <p role="status">Không tải được bản ghi. Bạn vẫn có thể xem nhận xét và bản chép lời nếu có.</p> : s.isStudent ? (
          <AnswerPlayer player={player} onError={s.onAudioError} source={`/api/v1/responses/${encodeURIComponent(s.id)}/audio`} />
        ) : <audio
          onError={s.onAudioError}
          id="phat"
          ref={player}
          controls
          preload="metadata"
          src={`/api/v1/responses/${encodeURIComponent(s.id)}/audio`}
        />}
      </div>
      {s.isStudent && data.speech_recognition?.text ? (
        <details className="speech-script">
          <summary>Xem bản chép lời</summary>
          <Transcript data={data} s={s} player={player} />
        </details>
      ) : <Transcript data={data} s={s} player={player} />}
      {/* The moments the measurements point at are a teacher's; a learner has the transcript's marks. */}
      {!s.isStudent && <FoldedEvidence a={a} s={s} />}
    </section>
  );
}

// --------------------------------------------------------------------------- the transcript

function Transcript({
  data,
  s,
  player,
}: {
  data: ReportData;
  s: Shared;
  player: RefObject<HTMLAudioElement | null>;
}) {
  const asr = data.speech_recognition;
  const body = useRef<HTMLDivElement>(null);
  const words = asr?.words ?? [];
  const scored = data.assessment?.overall_score != null;
  useKaraoke(player, body, words);
  if (!asr?.text) return null;
  return (
    <>
      <div className="transcript-toolbar">
        {!s.isStudent && <h3 className="block-title">Bản chép lời</h3>}
        <span className="legend">
          {!s.isStudent && <span className="swatch" aria-hidden="true" />}
          {s.isStudent ? "Bấm vào từ để nghe lại" : "Máy nghe chưa rõ · bấm từ để nghe"}
        </span>
        {/* D089: the orange words, said again one by one on their own page. */}
        {s.isStudent && scored && words.some((w) => w.is_uncertain) && (
          <span className="drill-callout">
            Từ màu cam: máy nghe chưa rõ.{" "}
            <a className="drill-link" href={`/responses/${encodeURIComponent(s.id)}/drill`}>
              Luyện lại các từ này
            </a>
          </span>
        )}
      </div>
      <div className="transcript" id="transcript-body" ref={body}>
        {words.length > 0
          ? words.map((w, i) => (
              <Fragment key={i}>
                <span
                  className={`word${w.is_uncertain ? " ngo" : ""}`}
                  data-word-index={i}
                  title={w.is_uncertain ? "Máy có thể nghe nhầm từ này" : undefined}
                  role={s.audioUnavailable ? undefined : "button"}
                  tabIndex={s.audioUnavailable ? undefined : 0}
                  onKeyDown={e => {
                    if (!s.audioUnavailable && (e.key === "Enter" || e.key === " ")) {
                      e.preventDefault();
                      s.seek(w.start_s);
                    }
                  }}
                  onClick={s.audioUnavailable ? undefined : () => s.seek(w.start_s)}
                >
                  {w.text}
                </span>{" "}
              </Fragment>
            ))
          : asr.text}
      </div>
    </>
  );
}

/**
 * Highlights the word being spoken as the audio plays. It works on the DOM directly: the
 * timeupdate event fires about four times a second and the transcript can run to several hundred
 * words, so a re-render per word would be wasted work.
 */
function useKaraoke(
  player: RefObject<HTMLAudioElement | null>,
  body: RefObject<HTMLDivElement | null>,
  words: RecognisedWord[],
) {
  useEffect(() => {
    const audio = player.current;
    const box = body.current;
    if (!audio || !box || !words.length) return;
    const nodes = Array.from(box.querySelectorAll<HTMLElement>(".word"));
    const starts = words.map((w) => w.start_s);
    let current = -1;

    const paint = () => {
      const i = wordAt(starts, audio.currentTime, current);
      if (i === current) return;
      if (current >= 0) nodes[current]?.classList.remove("speaking");
      current = i;
      const node = nodes[current];
      if (current >= 0 && node) {
        node.classList.add("speaking");
        // Keep the spoken word inside the scrolling transcript, without dragging the page around it.
        const top = node.offsetTop - box.offsetTop;
        if (top < box.scrollTop || top > box.scrollTop + box.clientHeight - 40) {
          box.scrollTop = top - box.clientHeight / 2;
        }
      }
    };
    const clear = () => {
      if (current >= 0) nodes[current]?.classList.remove("speaking");
      current = -1;
    };
    audio.addEventListener("timeupdate", paint);
    audio.addEventListener("seeked", paint);
    audio.addEventListener("ended", clear);
    return () => {
      audio.removeEventListener("timeupdate", paint);
      audio.removeEventListener("seeked", paint);
      audio.removeEventListener("ended", clear);
    };
  }, [player, body, words]);
}

// --------------------------------------------------------------------------- the moments

/** A teacher's list of the moments to listen to: at most six, each a button that plays it. */
function FoldedEvidence({ a, s }: { a: Assessment; s: Shared }) {
  const ev = a.evidence ?? [];
  return (
    <div id="report-evidence-list">
      <h3 className="block-title">
        Khoảnh khắc nên nghe lại
        {ev.length > 0 && <span className="count">{Math.min(ev.length, 6)}</span>}
      </h3>
      {ev.length > 0 ? (
        <div className="evidence-grid">
          {ev.slice(0, 6).map((e, i) => (
            <Moment key={i} e={e} s={s} />
          ))}
        </div>
      ) : (
        <p className="muted">Chưa đủ bằng chứng để đưa nhận xét.</p>
      )}
    </div>
  );
}

function Moment({ e, s }: { e: EvidenceData; s: Shared }) {
  const start = e.start_s;
  const body = (
    <>
      <span className="evidence-head">
        {start != null && (
          <span className="evidence-time">
            <Icon name="play" />
            {clock(start)}
          </span>
        )}
        <span className="evidence-kind">{EVIDENCE_KIND_NAMES[e.kind] ?? e.kind}</span>
        <span className="evidence-aspect">{CRITERION_NAMES[e.criterion] ?? e.criterion}</span>
      </span>
      <span className="evidence-note">{e.note}</span>
      {e.snippet && (
        <span className="evidence-snippet" lang="en">
          …{e.snippet}…
        </span>
      )}
      {start != null && <span className="visually-hidden">Nghe đoạn này</span>}
    </>
  );
  const cls = `evidence kind-${e.kind}`;
  return start != null ? (
    <button type="button" className={cls} onClick={() => s.seek(start)}>
      {body}
    </button>
  ) : (
    <div className={cls}>{body}</div>
  );
}
