// Say again the words the machine heard unclearly (D089). Four steps per word: the
// learner's own recording of it, the browser's voice reading it slowly, a tip when
// the spelling gives one, then the phrase said again and measured. Clear twice in a
// row closes a word; a take that is not sends the word to spaced review, which the
// server reports back.
import { useDrillTake } from "./usePracticeMutations";
import { useQuery } from "@tanstack/react-query";
import { useRef, useState } from "react";
import { api } from "../../api/client";
import { notify } from "../../lib/shell";
import { Icon } from "../../ui/Icon";
import { Ipa } from "../../ui/Ipa";
import type { RecorderControl } from "../legacy";
import { Recorder } from "../Recorder";
import { CardTitle, Hero, messageOf, StagePage, StatePanel, useRecordingEnabled } from "../stage";
import type { Drill as DrillData, DrillTake, DrillWord } from "../types";
import { BackLink, dmy, plain, SpeakButtons } from "./parts";

function WordState({ w, passStreak }: { w: DrillWord; passStreak: number }) {
  if (w.passed) return <span className="badge ok">đã rõ</span>;
  if (w.takes) return <span className="badge">{`${w.streak}/${passStreak}`}</span>;
  return <span className="badge">chưa luyện</span>;
}

function Phrase({ w }: { w: DrillWord }) {
  const tokens = w.phrase.split(/\s+/);
  return (
    <p className="pr-phrase" lang="en" id="drill-phrase">
      {tokens.map((t, i) => (
        <span key={i}>
          {i > 0 && " "}
          {plain(t) === w.word ? <mark>{t}</mark> : t}
        </span>
      ))}
    </p>
  );
}

function Result({
  d,
  w,
  passStreak,
  next,
  allDone,
  responseId,
  onNext,
}: {
  d: DrillTake;
  w: DrillWord;
  passStreak: number;
  next: DrillWord | null;
  allDone: boolean;
  responseId: string;
  onNext: (w: DrillWord) => void;
}) {
  return (
    <>
      {d.passed ? (
        <p className="drill-ok">
          Máy nghe rõ «{w.word}».{w.passed ? " Xong từ này." : ` Thêm ${passStreak - w.streak} lượt rõ nữa là xong.`}
        </p>
      ) : (
        <>
          <p className="drill-miss">
            {d.said ? `Máy nghe thành «${d.said}», chưa ra «${w.word}».` : `Máy chưa nghe rõ «${w.word}».`}
          </p>
          {d.pattern_tip && (
            <p>
              <b>{d.pattern_name}.</b> {d.pattern_tip}
            </p>
          )}
          {d.review_due && <p className="muted small-note">Từ này đã vào danh sách ôn, nhắc lại ngày {dmy(d.review_due)}.</p>}
        </>
      )}
      {d.transcript && (
        <p className="muted small-note">
          Máy nghe được: <span lang="en">{d.transcript}</span>
        </p>
      )}
      {next ? (
        <div className="button-row">
          <button type="button" className="button" id="drill-next" onClick={() => onNext(next)}>
            Từ tiếp theo: {next.word}
          </button>
        </div>
      ) : (
        allDone && (
          <>
            <p className="drill-ok">Đã luyện xong mọi từ của bài này.</p>
            <div className="button-row">
              <a className="button" href={`/responses/${encodeURIComponent(responseId)}`}>
                Về báo cáo
              </a>
              <a className="button secondary" href="/my-progress">
                Xem tiến độ
              </a>
            </div>
          </>
        )
      )}
    </>
  );
}

export function Drill({ responseId, hint }: { responseId: string; hint: string }) {
  const q = useQuery({
    queryKey: ["learn", "drill", responseId],
    queryFn: () => api.get("/api/v1/learn/drill/{response_id}", { slots: { response_id: responseId } }) as Promise<DrillData>,
    retry: false,
  });
  const enabled = useRecordingEnabled();
  const recorderRef = useRef<RecorderControl | null>(null);
  const player = useRef<HTMLAudioElement>(null);
  // What the server said about each word since the page loaded, over the first answer.
  const [updates, setUpdates] = useState<Record<string, Partial<DrillWord>>>({});
  const [chosen, setChosen] = useState<string | null>(null);
  const [result, setResult] = useState<DrillTake | null>(null);

  const words: DrillWord[] = (q.data?.words ?? []).map((w) => ({ ...w, ...updates[w.word] }));
  const passStreak = q.data?.pass_streak ?? 2;
  const current = words.find((w) => w.word === chosen) ?? words.find((w) => !w.passed) ?? words[0] ?? null;

  const send = useDrillTake(responseId);

  function handleSelect(w: DrillWord) {
    setChosen(w.word);
    setResult(null);
    recorderRef.current?.reset();
  }

  // Play [start, end] of the response's own recording, then stop.
  function handlePlay(start: number, end: number) {
    const a = player.current;
    if (!a) return;
    a.currentTime = start;
    const stop = () => {
      if (a.currentTime >= end) {
        a.pause();
        a.removeEventListener("timeupdate", stop);
      }
    };
    a.addEventListener("timeupdate", stop);
    void a.play();
  }

  async function handleSubmit(audio: Blob, name: string) {
    const w = current;
    if (!w) return;
    const body = new FormData();
    body.append("audio", audio, name);
    body.append("word", w.word);
    try {
      const d = await send.mutateAsync(body);
      recorderRef.current?.reset();
      if (!d.measured) {
        notify(d.tip || "Bản ghi chưa dùng được, hãy nói lại.", "error");
        return;
      }
      setChosen(w.word);
      setUpdates((u) => ({ ...u, [w.word]: { ...u[w.word], ...d.drill } }));
      setResult(d);
    } catch (err) {
      notify(messageOf(err, "Không gửi được bản ghi."), "error", true);
    }
  }

  // The word after this one still open, else the first open one.
  const nextOpen = (w: DrillWord): DrillWord | null => {
    const i = words.findIndex((x) => x.word === w.word);
    return words.slice(i + 1).find((x) => !x.passed) ?? words.find((x) => !x.passed && x.word !== w.word) ?? null;
  };

  let body;
  if (q.isError) {
    body = (
      <div className="card">
        <div className="empty-state">
          <h2>Không mở được bài này</h2>
          <p>Chỉ luyện lại được từ trong bài đánh giá của chính bạn đã có điểm.</p>
        </div>
      </div>
    );
  } else {
    body = (
      <>
        <section className="rs-card pr-strip" aria-labelledby="drill-words-h">
          <CardTitle icon="layers" text="Các từ trong bài này" id="drill-words-h" />
          {q.data && !words.length ? (
            // SCRUM-159: the shared state panel, across the whole strip.
            <div className="pr-strip-state">
              <StatePanel
                kind="success"
                title="Bài này không có từ nào máy nghe chưa rõ"
                compact
                actions={
                  <a className="rs-ghost" href={`/responses/${encodeURIComponent(responseId)}`}>
                    Về báo cáo
                  </a>
                }
              />
            </div>
          ) : (
            <ul className="pr-words" id="drill-words" aria-label="Từ cần luyện">
              {words.map((w) => (
                <li key={w.word}>
                  <button
                    type="button"
                    className={`drill-word${w === current ? " is-current" : ""}${w.passed ? " is-done" : ""}`}
                    data-word={w.word}
                    aria-pressed={w === current}
                    onClick={() => handleSelect(w)}
                  >
                    <span lang="en">{w.word}</span> <WordState w={w} passStreak={passStreak} />
                  </button>
                </li>
              ))}
            </ul>
          )}
          <p className="rs-muted pr-strip-note" id="drill-note">
            {q.data?.note}
          </p>
          <audio ref={player} id="drill-audio" preload="metadata" src={`/api/v1/responses/${responseId}/audio`} hidden />
        </section>

        <section className="rs-card drill-step" id="drill-step" aria-labelledby="drill-word-h" hidden={!current}>
          <div className="pr-step-head">
            <span className="pr-step-icon" aria-hidden="true">
              <Icon name="headphones" />
            </span>
            <div>
              <h2 id="drill-word-h">
                Từ{" "}
                <span lang="en" id="drill-word">
                  {current?.word}
                </span>{" "}
                <Ipa text={current?.ipa} />
              </h2>
              <p className="rs-muted">Máy nghe rõ hai lần liền là xong từ.</p>
            </div>
          </div>
          <ol className="pr-stages">
            <li>
              <h3>
                <span className="pr-no">1</span>Nghe lại bạn nói
              </h3>
              <div className="pr-actions">
                <button type="button" className="rs-ghost" data-play="word" onClick={() => current && handlePlay(current.start_s, current.end_s)}>
                  <Icon name="play" /> Từ này
                </button>
                <button
                  type="button"
                  className="rs-ghost"
                  data-play="phrase"
                  onClick={() => current && handlePlay(current.phrase_start_s, current.phrase_end_s)}
                >
                  <Icon name="play" /> Cả cụm
                </button>
              </div>
            </li>
            <li>
              <h3>
                <span className="pr-no">2</span>Nghe giọng mẫu
              </h3>
              <div className="pr-actions" id="drill-model">
                {current && (
                  <SpeakButtons
                    key={current.word}
                    items={[
                      { text: current.word, label: "Nghe từ, chậm", rate: 0.7 },
                      { text: current.phrase, label: "Nghe cả cụm, chậm", rate: 0.75 },
                    ]}
                  />
                )}
              </div>
            </li>
            <li className="pr-tip">
              <h3>
                <span className="pr-no">3</span>Mẹo cần nhớ
              </h3>
              <p id="drill-tip">
                {current?.tip ? (
                  <>
                    <b>{current.pattern_name}.</b> {current.tip}
                  </>
                ) : (
                  "Từ này không rơi vào năm lỗi hay gặp của người Việt. Nghe giọng mẫu vài lần rồi nhại theo, chú ý âm cuối."
                )}
              </p>
            </li>
            <li className="pr-speak">
              <h3>
                <span className="pr-no">4</span>Nói lại cả cụm
              </h3>
              {current ? (
                <>
                  <Phrase w={current} />
                  <p className="pr-ipa">
                    <Ipa text={current.phrase_ipa} />
                  </p>
                </>
              ) : <p className="pr-phrase" lang="en" id="drill-phrase" />}
              <form className="recorder-card pr-recorder" id="drill-form">
                <Recorder submitLabel="Gửi lượt này" hint={hint} maxSeconds={12} enabled={enabled} onSubmit={handleSubmit} controlRef={recorderRef} />
                <div id="drill-wait" className="pr-wait" aria-live="polite">
                  {send.isPending ? "Đang nghe lượt này…" : ""}
                </div>
              </form>
              <div className="drill-result pr-result" id="drill-result" aria-live="polite">
                {result && current && (
                  <Result
                    d={result}
                    w={current}
                    passStreak={passStreak}
                    next={current.passed ? nextOpen(current) : null}
                    allDone={words.every((x) => x.passed)}
                    responseId={responseId}
                    onNext={handleSelect}
                  />
                )}
              </div>
            </li>
          </ol>
        </section>
      </>
    );
  }

  return (
    <StagePage className="pr-page">
      <BackLink href={`/responses/${responseId}`} text="Báo cáo bài nói" />
      <Hero title="Luyện lại từ" lede="Nghe lại, nghe mẫu rồi nói lại cả cụm." />
      <div id="drill" data-response-id={responseId} aria-busy={q.isPending || undefined}>
        {body}
      </div>
    </StagePage>
  );
}
