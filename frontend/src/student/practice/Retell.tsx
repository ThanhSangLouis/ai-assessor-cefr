// Say the same task again, three times, shorter each time (D069). Round 1 is the
// baseline; rounds 2 and 3 are compared with it on pace and pauses (the server's
// compare_rounds), and the rounds are listed side by side. SCRUM-158: a stepper
// whose seconds come from the server, never fixed here.
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useRef, useState } from "react";
import { api } from "../../api/client";
import { notify } from "../../lib/shell";
import { Icon } from "../../ui/Icon";
import type { RecorderControl } from "../legacy";
import { Recorder } from "../Recorder";
import { CardTitle, Hero, messageOf, StagePage, useRecordingEnabled } from "../stage";
import type { Retell as RetellData, RetellAttempt, Signal } from "../types";
import { BackLink } from "./parts";

const UNUSABLE = "Bản ghi chưa dùng được, hãy nói lại lượt này.";

function signalLine(s: Signal) {
  if (s.text) return s.text;
  const value = s.value == null ? "—" : `${Math.round(s.value * 10) / 10}${s.unit ? " " + s.unit : ""}`;
  return (
    <>
      {s.label}: <b>{value}</b>
    </>
  );
}

function RoundCard({ a, seconds }: { a: RetellAttempt & { round: number }; seconds: number | undefined }) {
  const r = a.result;
  const signals = (r.signals ?? []).slice(0, 4);
  const changes = r.changes ?? [];
  return (
    <article className="retell-round">
      <h3>
        Lượt {a.round} <span className="muted">({seconds} giây)</span>
      </h3>
      {r.measured === false ? (
        <p className="error">{r.tip || UNUSABLE}</p>
      ) : (
        <>
          {signals.length > 0 && (
            <ul className="plain-list">
              {signals.map((s, i) => (
                <li key={i}>{signalLine(s)}</li>
              ))}
            </ul>
          )}
          {changes.length > 0 && (
            <>
              <p className="retell-delta">
                <b>So với lượt đầu:</b>
              </p>
              <ul className="plain-list">
                {changes.map((c) => (
                  <li key={c}>{c}</li>
                ))}
              </ul>
            </>
          )}
        </>
      )}
      <audio controls preload="none" src={a.audio_url} />
    </article>
  );
}

/** The upgraded answer read by the browser's voice (shadow.js), once before speaking. */
function Shadowing({ text }: { text: string }) {
  const host = useRef<HTMLDivElement>(null);
  // shadow.js adds its listeners to the host and has no way to remove them: set it
  // up once per text, even when an effect runs twice (StrictMode in development).
  const drawn = useRef<string | null>(null);
  useEffect(() => {
    if (!host.current || drawn.current === text) return;
    drawn.current = text;
    void window.setUpShadowing?.(host.current, text);
  }, [text]);
  return <div id="retell-upgrade-text" ref={host} />;
}

export function Retell({ responseId, hint }: { responseId: string; hint: string }) {
  const q = useQuery({
    queryKey: ["learn", "retell", responseId],
    queryFn: () => api.get("/api/v1/learn/retell/{response_id}", { slots: { response_id: responseId } }) as Promise<RetellData>,
    retry: false,
  });
  const qc = useQueryClient();
  const enabled = useRecordingEnabled();
  const recorderRef = useRef<RecorderControl | null>(null);
  const [waiting, setWaiting] = useState(false);

  // The server's list is the only one: a round sent here is added to the cached
  // answer, so a later refetch (reconnecting) cannot count it twice.
  const limits = q.data?.rounds ?? [60, 45, 30];
  const done = (q.data?.done ?? [])
    .filter((a) => a.result.measured !== false)
    .map((a, i) => ({ ...a, round: i + 1 }))
    .slice(0, limits.length);
  const next = Math.min(done.length + 1, limits.length);
  const finished = done.length >= limits.length;

  const send = useMutation({
    mutationFn: (body: FormData) =>
      api.postForm("/api/v1/learn/retell/{response_id}/rounds", body, { slots: { response_id: responseId } }) as Promise<RetellAttempt>,
  });

  async function handleSubmit(audio: Blob, name: string) {
    const body = new FormData();
    body.append("audio", audio, name);
    body.append("round", String(next));
    setWaiting(true);
    try {
      const d = await send.mutateAsync(body);
      // A round the machine could not use is shown but not counted: say it again.
      if (d.result.measured !== false) {
        qc.setQueryData<RetellData>(["learn", "retell", responseId], (old) => (old ? { ...old, done: [...(old.done ?? []), d] } : old));
      }
      else notify(d.result.tip || UNUSABLE, "error");
      recorderRef.current?.reset();
    } catch (err) {
      notify(messageOf(err, "Không gửi được bản ghi."), "error", true);
    } finally {
      setWaiting(false);
    }
  }

  return (
    <StagePage className="pr-page">
      <BackLink href={`/responses/${responseId}`} text="Báo cáo bài nói" />
      <Hero eyebrow="Cùng nhau luyện nói" title="Nói lại đề này" lede="Ba lượt cùng một đề, mỗi lượt ít thời gian hơn." />
      {q.isError ? (
        <div id="retell">
          <div className="card">
            <div className="empty-state">
              <h2>Không mở được đề này</h2>
              <p>Chỉ nói lại được bài đánh giá của chính bạn đã có kết quả.</p>
            </div>
          </div>
        </div>
      ) : (
        <div id="retell" data-response-id={responseId} aria-busy={q.isPending || undefined}>
          <section className="rs-card" aria-labelledby="retell-task-h">
            <CardTitle icon="file-check" text="Đề bài" id="retell-task-h" />
            <p className="pr-prompt" id="retell-prompt">
              {q.data?.prompt}
            </p>
            <ol className="pr-rounds" id="retell-rounds" aria-label="Ba lượt">
              {q.data &&
                limits.map((s, i) => (
                  <li
                    key={i}
                    className={i < done.length ? "is-done" : i === done.length ? "is-current" : ""}
                    aria-current={i === done.length ? "step" : undefined}
                  >
                    <span className="pr-round-no" aria-hidden="true">
                      {i + 1}
                    </span>
                    <span>Lượt {i + 1}</span>
                    <small>{s} giây</small>
                  </li>
                ))}
            </ol>
          </section>

          {q.data?.rewritten_text && (
            <details className="rs-card pr-upgrade" id="retell-upgrade" open>
              <summary>
                <span className="rs-title">
                  <Icon name="sparkle" />
                  <span>Đọc bản nâng cấp trước khi nói</span>
                  <em className="pr-ai">Gợi ý của AI</em>
                </span>
              </summary>
              <p className="rs-muted">Nghe và nhại theo một lần. Khi ghi âm, nói bằng lời của bạn, không đọc.</p>
              <Shadowing text={q.data.rewritten_text} />
            </details>
          )}

          <form className="rs-card recorder-card pr-recorder pr-centered" id="retell-form" hidden={finished}>
            <h2 id="retell-rec-h" className="rs-title">
              <Icon name="mic" />
              <span>
                Lượt <span id="retell-round-no">{next}</span> · tối đa <span id="retell-round-max">{limits[next - 1]}</span> giây
              </span>
            </h2>
            <Recorder
              submitLabel="Nộp lượt này"
              hint={hint}
              maxSeconds={limits[next - 1] ?? 60}
              enabled={enabled}
              onSubmit={handleSubmit}
              controlRef={recorderRef}
            />
            <div id="retell-wait" className="pr-wait" aria-live="polite">
              {waiting ? "Đang đo lượt này…" : ""}
            </div>
          </form>

          <section className="rs-card" id="retell-results" aria-labelledby="retell-results-h" hidden={!done.length}>
            <CardTitle icon="trend" text="So với lượt đầu" id="retell-results-h" />
            <div id="retell-results-body" className="pr-results" aria-live="polite">
              {done.map((a) => (
                <RoundCard key={a.round} a={a} seconds={limits[a.round - 1]} />
              ))}
              {finished && (
                <div className="button-row">
                  <a className="button" href="/">
                    Nộp bài đánh giá mới
                  </a>
                  <a className="button secondary" href="/practice">
                    Về lộ trình
                  </a>
                </div>
              )}
            </div>
          </section>
        </div>
      )}
    </StagePage>
  );
}
