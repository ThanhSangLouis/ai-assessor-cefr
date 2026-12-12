// Read a passage written around the words still being said again (D090). The
// passage is the language model's (paid once per set of words, read again for free)
// or the learner's own phrases put together (free). A reading is measured as a
// read-aloud step; each word heard clearly counts towards its two clear takes in a
// row (D089), a word that is not goes to spaced review.
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useRef, useState, type ReactNode } from "react";
import { api } from "../../api/client";
import { notify } from "../../lib/shell";
import { Icon } from "../../ui/Icon";
import type { RecorderControl } from "../legacy";
import { Recorder } from "../Recorder";
import { CardTitle, Hero, messageOf, StagePage, useRecordingEnabled } from "../stage";
import type { PassageMark, PassageState, PassageTake, PassageText, PassageWord } from "../types";
import { BackLink, dmy, plain, SpeakButtons } from "./parts";

const passageKey = ["learn", "passage"] as const;
const runs = (n: number) => `${String(n).replace(".", ",")} lượt`;

// The written words as the server counts them (lessons.text.split_words): a
// hyphenated word is two words, so the marks' indices line up.
const hasLetters = (t: string) => /[\p{L}\p{N}]/u.test(t);

function PassageText({ p, marks }: { p: PassageText; marks: PassageMark[] | null }) {
  const status = new Map((marks ?? []).map((m) => [m.index, m.teacher || m.status]));
  let i = 0;
  const word = (t: string, key: string) => {
    const s = status.get(i++);
    const cls = s ? (s === "heard" ? " is-heard" : " is-unclear") : "";
    return p.words.includes(plain(t)) ? (
      <mark key={key} className={`passage-target${cls}`}>
        {t}
      </mark>
    ) : (
      <span key={key}>{t}</span>
    );
  };
  return (
    <p className="pr-phrase pr-passage" lang="en" id="passage-text">
      {p.text.split(/\s+/).map((raw, r) => {
        const parts = raw.split("-").filter(hasLetters);
        return (
          <span key={r}>
            {r > 0 && " "}
            {parts.length > 1
              ? parts.map((part, k) => (
                  <span key={k}>
                    {k > 0 && "-"}
                    {word(part, `${r}-${k}`)}
                  </span>
                ))
              : word(raw, String(r))}
          </span>
        );
      })}
    </p>
  );
}

function offerNote(s: PassageState): string {
  const o = s.offer ?? {};
  if (!o.available) return "AI viết đoạn đang tắt trên máy chủ. Bạn vẫn ghép được đoạn từ chính các cụm của mình.";
  if (s.daily_left <= 0) return "Hôm nay AI đã viết đủ số đoạn cho bạn. Ghép từ cụm của bạn, hoặc quay lại ngày mai.";
  // D107: each scored recording's run brings one passage; past those, its price in runs.
  const price = !o.price
    ? "miễn phí"
    : o.price.covered_by_run
      ? `đã gồm trong lượt chấm bài của bạn (còn ${o.price.left} đoạn)`
      : `${runs(o.price.runs ?? 0)}, chỉ trừ khi viết xong`;
  return `AI viết một đoạn ngắn đúng band của bạn: ${price}. Đọc lại đoạn đó bao nhiêu lần cũng không mất thêm. Chỉ các từ và band được gửi đi, không gửi giọng nói.`;
}

function TakeResult({ d, allPassed }: { d: PassageTake; allPassed: boolean }) {
  return (
    <>
      <ul className="passage-verdicts">
        {d.words.map((w) => (
          <li key={w.word}>
            {w.passed ? (
              <span className="drill-ok">«{w.word}»: máy nghe rõ.</span>
            ) : (
              <>
                <span className="drill-miss">
                  {w.said ? `«${w.word}»: máy nghe thành «${w.said}».` : `«${w.word}»: máy chưa nghe rõ.`}
                </span>
                {w.pattern_tip && (
                  <>
                    {" "}
                    <b>{w.pattern_name}.</b> {w.pattern_tip}
                  </>
                )}
                {w.review_due && (
                  <>
                    {" "}
                    <span className="muted small-note">Vào danh sách ôn, nhắc lại ngày {dmy(w.review_due)}.</span>
                  </>
                )}
              </>
            )}
          </li>
        ))}
      </ul>
      {d.transcript && (
        <p className="muted small-note">
          Máy nghe được: <span lang="en">{d.transcript}</span>
        </p>
      )}
      {allPassed && (
        <>
          <p className="drill-ok">Các từ trong đoạn đã rõ cả.</p>
          <div className="button-row">
            <a className="button" href="/my-progress">
              Xem tiến độ
            </a>
          </div>
        </>
      )}
    </>
  );
}

export function Passage({ hint }: { hint: string }) {
  const qc = useQueryClient();
  const q = useQuery({ queryKey: passageKey, queryFn: () => api.get("/api/v1/learn/passage") as Promise<PassageState>, retry: false });
  const enabled = useRecordingEnabled();
  const recorderRef = useRef<RecorderControl | null>(null);
  const [made, setMade] = useState<PassageText | null>(null);
  const [take, setTake] = useState<PassageTake | null>(null);
  const [waiting, setWaiting] = useState(false);

  const s = q.data;
  const passage = made ?? s?.passage ?? null;
  const allowed = !!s?.offer?.available && (s?.daily_left ?? 0) > 0;

  const make = useMutation({
    mutationFn: (body: { source: "model" | "phrases"; fresh: boolean }) => api.post("/api/v1/learn/passage", body) as Promise<PassageText>,
    onSuccess: (_, body) => {
      if (body.source === "model") {
        qc.setQueryData<PassageState>(passageKey, (old) => (old ? { ...old, daily_left: Math.max(0, old.daily_left - 1) } : old));
      }
    },
  });
  const read = useMutation({
    mutationFn: ({ id, form }: { id: string; form: FormData }) =>
      api.postForm("/api/v1/learn/passage/{passage_id}/takes", form, { slots: { passage_id: id } }) as Promise<PassageTake>,
  });

  async function handleMake(source: "model" | "phrases", fresh: boolean) {
    const dismiss = notify(source === "model" ? "AI đang viết đoạn…" : "Đang ghép đoạn…", "info");
    try {
      const d = await make.mutateAsync({ source, fresh });
      setMade(d);
      setTake(null);
      recorderRef.current?.reset();
    } catch (err) {
      notify(messageOf(err, "Chưa tạo được đoạn đọc."), "error", true);
    } finally {
      dismiss();
    }
  }

  async function handleSubmit(audio: Blob, name: string) {
    if (!passage) return;
    const form = new FormData();
    form.append("audio", audio, name);
    setWaiting(true);
    try {
      const d = await read.mutateAsync({ id: passage.passage_id, form });
      recorderRef.current?.reset();
      if (!d.measured) {
        notify(d.tip || "Bản ghi chưa dùng được, hãy đọc lại.", "error");
        return;
      }
      // Each word's run of clear takes, as the server now counts it.
      qc.setQueryData<PassageState>(passageKey, (old) =>
        old
          ? {
              ...old,
              words: old.words.map((kept): PassageWord => {
                const w = d.words.find((x) => x.word === kept.word);
                return w?.drill ? { ...kept, ...w.drill } : kept;
              }),
            }
          : old,
      );
      setTake(d);
    } catch (err) {
      notify(messageOf(err, "Không gửi được bản ghi."), "error", true);
    } finally {
      setWaiting(false);
    }
  }

  if (q.isError) {
    return (
      <Page>
        <div id="passage">
          <div className="card">
            <div className="empty-state">
              <h2>Không mở được trang này</h2>
              <p>Trang đọc đoạn văn dành cho học viên.</p>
            </div>
          </div>
        </div>
      </Page>
    );
  }

  const busy = make.isPending;
  const words = s?.words ?? [];
  return (
    <Page>
      <div id="passage" aria-busy={q.isPending || undefined}>
        <section className="rs-card pr-strip" aria-labelledby="passage-words-h">
          <CardTitle icon="layers" text="Các từ trong đoạn" id="passage-words-h" />
          <ul className="pr-words" id="passage-words" aria-label="Từ trong đoạn">
            {words.map((w) => (
              <li key={w.word}>
                <span className={`drill-word${w.passed ? " is-done" : ""}`}>
                  <span lang="en">{w.word}</span>{" "}
                  {w.passed ? <span className="badge ok">đã rõ</span> : <span className="badge">{`${w.streak}/${s?.pass_streak}`}</span>}
                </span>
              </li>
            ))}
          </ul>
          <p className="rs-muted pr-strip-note">Mỗi lần máy nghe rõ một từ được tính như một lượt nói lại từ đó.</p>
          <p className="rs-muted pr-strip-note" id="passage-empty" hidden={!s || s.enough}>
            {s && !s.enough && (
              <>
                Cần ít nhất {s.min_words} từ đang luyện dở để viết đoạn đọc; bạn đang có {s.words.length}. Mở một báo cáo bài
                nói và bấm «Luyện lại các từ này» trước. <a href="/my-progress">Về Tiến độ</a>
              </>
            )}
          </p>
        </section>

        <section className="rs-card" id="passage-make" aria-labelledby="passage-make-h" hidden={!s?.enough || !!passage}>
          <CardTitle icon="sparkle" text="Tạo đoạn đọc" id="passage-make-h" />
          <p className="rs-muted" id="passage-offer">
            {s && offerNote(s)}
          </p>
          <div className="pr-actions pr-make">
            <button type="button" className="rs-primary" id="passage-model" disabled={busy || !allowed} onClick={() => handleMake("model", false)}>
              <Icon name="sparkle" /> AI viết đoạn
            </button>
            <button type="button" className="rs-ghost" id="passage-phrases" disabled={busy} onClick={() => handleMake("phrases", false)}>
              Ghép từ cụm của bạn (miễn phí)
            </button>
          </div>
        </section>

        <section className="rs-card drill-step" id="passage-read" aria-labelledby="passage-read-h" hidden={!s?.enough || !passage}>
          <div className="pr-read-head">
            <div className="pr-step-head">
              <span className="pr-step-icon" aria-hidden="true">
                <Icon name="book-open" />
              </span>
              <div>
                <h2 id="passage-read-h">Đọc to đoạn này</h2>
                <p className="rs-muted" id="passage-source">
                  {passage &&
                    (passage.source === "model" ? "Đoạn do AI viết theo band của bạn." : "Đoạn ghép từ các cụm trong bài nói của bạn.")}
                </p>
              </div>
            </div>
            <div className="pr-actions" id="passage-voice">
              {passage && <SpeakButtons key={passage.passage_id} items={[{ text: passage.text, label: "Nghe giọng mẫu, chậm", rate: 0.85 }]} />}
            </div>
          </div>
          {passage ? <PassageText p={passage} marks={take?.marks ?? null} /> : <p className="pr-phrase pr-passage" lang="en" id="passage-text" />}
          <form className="recorder-card pr-recorder" id="passage-form">
            <Recorder submitLabel="Gửi lần đọc này" hint={hint} maxSeconds={90} enabled={enabled} onSubmit={handleSubmit} controlRef={recorderRef} />
            <div id="passage-wait" className="pr-wait" aria-live="polite">
              {waiting ? "Đang nghe lần đọc này…" : ""}
            </div>
          </form>
          <div className="drill-result pr-result" id="passage-result" aria-live="polite">
            {take && <TakeResult d={take} allPassed={words.every((w) => w.passed)} />}
          </div>
          <details className="pr-again">
            <summary>
              <Icon name="refresh" />
              <span>Muốn đoạn khác?</span>
            </summary>
            <div className="pr-actions">
              <button type="button" className="rs-ghost" data-fresh="model" disabled={busy || !allowed} onClick={() => handleMake("model", true)}>
                AI viết đoạn khác
              </button>
              <button type="button" className="rs-ghost" data-fresh="phrases" disabled={busy} onClick={() => handleMake("phrases", true)}>
                Ghép từ cụm của bạn
              </button>
            </div>
          </details>
        </section>
      </div>
    </Page>
  );
}

function Page({ children }: { children: ReactNode }) {
  return (
    <StagePage className="pr-page">
      <BackLink href="/my-progress" text="Tiến độ" />
      <Hero eyebrow="Cùng nhau luyện nói" title="Đọc đoạn văn" lede="Đọc to cả đoạn để luyện các từ đang dở." />
      {children}
    </StagePage>
  );
}
