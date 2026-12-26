// The words of the answer by band (D125, D127), and under them the answer rewritten one band
// higher (D069), with the targets in numbers for a teacher and the rewrite for a learner. The
// card is hidden while there are neither words nor a rewrite to offer.
import { useState } from "react";
import { ApiError } from "../../api/client";
import { notify } from "../../lib/shell";
import { Icon } from "../../ui/Icon";
import { Ipa } from "../../ui/Ipa";
import { speakHtml } from "../legacy";
import { Shadowing } from "../practice/parts";
import { BASIC_BANDS, type VocabRow, VOCAB_BANDS, vocabRows } from "./model";
import { verifiedWords } from "./coaching";
import { useCoach } from "./queries";
import { useUpgrade } from "./useReportMutations";
import type { Coach, NextBand, Shared, Transcript, Upgrade, VocabularyProfile } from "./types";

const num = (x: number) => String(x).replace(".", ",");

export function CoachCard({ vocabulary, transcript, s }: { transcript?: Transcript | null; vocabulary?: VocabularyProfile | null; s: Shared }) {
  const { data: c } = useCoach(s.id, true);
  const v = s.isStudent && vocabulary && transcript
    ? { ...vocabulary, words: verifiedWords(vocabulary, transcript) } : vocabulary;
  const hasRewrite = !!c && ((!s.isStudent && !!c.next_band) || !!c.upgrade || c.can_upgrade);
  const leadWithRewrite = s.isStudent && hasRewrite;
  return (
    <section className="card anchor-target" id="report-coach" aria-labelledby="coach-h" hidden={!v && !hasRewrite}>
      <h2 id="coach-h">{leadWithRewrite ? "Nâng cấp bài nói" : v ? "Vốn từ trong bài" : "Lên band tiếp theo"}</h2>
      {v && !leadWithRewrite && (s.isStudent ? (
        <details className="report-vocab">
          <summary>Xem từ theo trình độ</summary>
          <VocabularyWords v={v} />
        </details>
      ) : <VocabularyWords v={v} />)}
      <div id="coach-body">{c && <CoachBody c={c} s={s} />}</div>
      {v && leadWithRewrite && (
        <details className="report-vocab">
          <summary>Vốn từ trong bài</summary>
          <VocabularyWords v={v} />
        </details>
      )}
    </section>
  );
}

// --------------------------------------------------------------------------- the words

function VocabularyWords({ v }: { v: VocabularyProfile }) {
  const counts = v.counts;
  const rows = vocabRows(VOCAB_BANDS, counts, v.words);
  // The basic words too, so the rows add up to the whole answer. A result stored before the words
  // were kept has only their number.
  const basic = Number(counts.A1 ?? 0) + Number(counts.A2 ?? 0);
  const kept = BASIC_BANDS.some((b) => (v.words[b] ?? []).length > 0);
  const first = kept ? vocabRows(BASIC_BANDS, counts, v.words) : [];
  const basicOnly = !kept && basic > 0 && rows.length > 0;
  if (!first.length && !rows.length && !basicOnly) {
    return <p className="muted">Bài dùng các từ cơ bản (A1, A2).</p>;
  }
  return (
    <ul className="vocab-words">
      {basicOnly && (
        <li>
          <b>A1–A2</b>
          <span className="vocab-count">{basic} từ</span>
        </li>
      )}
      {first.map((r) => (
        <WordRow key={r.band} row={r} />
      ))}
      {rows.map((r) => (
        <WordRow key={r.band} row={r} />
      ))}
    </ul>
  );
}

/** One band's words: a dozen in the row, the rest it holds behind a toggle, the rest it does not hold only counted. */
function WordRow({ row, ipa }: { row: VocabRow; ipa?: Record<string, string> }) {
  const [open, setOpen] = useState(false);
  return (
    <li>
      <b>{row.band}</b>
      <span className="vocab-count">{row.count} từ</span>
      <div className="vocab-chips">
        {row.shown.map((w, i) => (
          <span key={i} className="word-chip" lang="en">
            {w} <Ipa text={ipa?.[w]} />
          </span>
        ))}
        {row.folded.length > 0 ? (
          <>
            <span className="vocab-rest" hidden={!open}>
              {row.folded.map((w, i) => (
                <span key={i} className="word-chip" lang="en">
                  {w} <Ipa text={ipa?.[w]} />
                </span>
              ))}
              {row.unlisted > 0 && <span className="vocab-more">và {row.unlisted} từ khác</span>}
            </span>
            <button type="button" className="vocab-toggle" aria-expanded={open} onClick={() => setOpen(!open)}>
              {open ? "Thu gọn" : row.more}
            </button>
          </>
        ) : (
          row.unlisted > 0 && <span className="vocab-more">và {row.unlisted} từ khác</span>
        )}
      </div>
    </li>
  );
}

// --------------------------------------------------------------------------- the rewrite

function CoachBody({ c, s }: { c: Coach; s: Shared }) {
  return (
    <>
      {!s.isStudent && c.next_band && <Targets nb={c.next_band} />}
      {c.upgrade ? <Rewrite u={c.upgrade} id={s.id} /> : c.can_upgrade ? <UpgradeButton c={c} id={s.id} /> : null}
    </>
  );
}

/** D069: the targets in numbers, read off the scoring model, for the teacher. */
function Targets({ nb }: { nb: NextBand }) {
  return (
    <>
      <p className="coach-gap">
        <b>{nb.from_band}</b> → <b>{nb.to_band}</b>
        {nb.gap == null ? "" : `: còn ${num(nb.gap)} điểm`}. Lần tới, nhắm vào:
      </p>
      <ul className="coach-targets">
        {nb.targets.map((t, i) => (
          <li key={i}>
            <span className="coach-label">{t.label}</span>
            <span className="coach-move">
              <s>{num(t.now)}</s>
              <Icon name={t.direction === "up" ? "arrow-up" : "arrow-down"} />
              <b>{num(t.target)}</b>
            </span>
            <span className="coach-unit">{t.unit}</span>
          </li>
        ))}
      </ul>
      <p className="muted small-note">
        {nb.enough ? `Đạt cả ${nb.targets.length} thì đủ lên ${nb.to_band}.` : "Hướng đi cho vài bài tới."} Giảng viên
        quyết định band.
      </p>
    </>
  );
}

/** The button that asks for the rewrite; the price is said before it is pressed, on the metered channel (D072). */
function UpgradeButton({ c, id }: { c: Coach; id: string }) {
  const upgrade = useUpgrade(id);
  const pending = upgrade.isPending;
  const price = c.price;
  return (
    <div className="coach-upgrade-row">
      <button
        type="button"
        className="secondary"
        id="coach-upgrade"
        disabled={pending}
        onClick={() =>
          upgrade.mutate(undefined, {
            onError: (err) =>
              notify(
                err instanceof ApiError
                  ? err.fromServer
                    ? err.message
                    : "Chưa viết lại được."
                  : "Mất kết nối, hãy thử lại.",
                "error",
              ),
          })
        }
      >
        <Icon name="sparkle" />
        <span>{pending ? "Đang viết lại…" : `AI viết lại bài này${c.upgrade_to ? ` ở mức ${c.upgrade_to}` : ""}`}</span>
      </button>
      {price?.covered_by_run ? (
        <span className="small-note">Đã gồm trong lượt chấm bài này</span>
      ) : price?.runs ? (
        <span className="small-note">
          <b>{num(price.runs)} lượt</b>, chỉ trừ khi AI viết xong
        </span>
      ) : null}
    </div>
  );
}

/** The rewrite, read in the browser's voice (shadow.js), its changes, its phrases and the words it adds by band. */
function Rewrite({ u, id }: { u: Upgrade; id: string }) {
  const added = vocabRows(VOCAB_BANDS, u.new_words?.counts, u.new_words?.words);
  return (
    <>
      <h3 className="block-title" id="coach-upgrade-h">
        Gợi ý diễn đạt ở mức {u.to_band} <span className="muted">(gợi ý của AI, có thể sai)</span>
      </h3>
      {u.changes.length > 0 && (
        <>
          <h4>Bạn có thể diễn đạt thế nào?</h4>
          <ul className="coach-changes">
            {u.changes.map((c, i) => (
              <li key={i}>
                <div><small>Câu của bạn</small><span lang="en">{c.from}</span></div>
                <div><small>Gợi ý <span dangerouslySetInnerHTML={{ __html: speakHtml(c.to, "Nghe", 0) }} /></small>
                  <span lang="en"><Change from={c.from} to={c.to} /></span>
                  <Ipa text={c.ipa} />
                </div>
                {c.why_vi && <span className="muted">{c.why_vi}</span>}
              </li>
            ))}
          </ul>
        </>
      )}
      <details className="speech-rewrite">
        <summary>Nghe và luyện theo bản viết lại</summary>
      <Shadowing className="shadow-host" text={u.rewritten_text} ipa={u.rewritten_ipa} />
      {added.length > 0 && (
        <>
          <h4 id="coach-new-words" className="anchor-target">
            Từ mới trong bài gợi ý
          </h4>
          <ul className="vocab-words">
            {added.map((r) => (
              <WordRow key={r.band} row={r} ipa={u.new_words?.ipa} />
            ))}
          </ul>
        </>
      )}
      </details>
      {u.phrases.length > 0 && (
        <>
          <h4>Cụm từ nên dùng</h4>
          <ul className="coach-phrases">
            {u.phrases.map((p, i) => (
              <li key={i}>
                <b lang="en">{p.phrase}</b> <Ipa text={p.ipa} />: {p.meaning_vi}{" "}
                <span dangerouslySetInnerHTML={{ __html: speakHtml(p.phrase, "Nghe", 0) }} />
              </li>
            ))}
          </ul>
          <p className="muted small-note">
            Các cụm này đã vào <a href="/practice/phrases">Sổ cụm từ</a> để ôn mỗi ngày.
          </p>
        </>
      )}
      {/* D069: the three-round drill measures pace and pauses and gives no score; it says so. */}
      <div className="button-row coach-drill">
        <a className="button secondary" href={`/responses/${id}/retell`}>
          <Icon name="target" />
          <span>Luyện nói lại 3 lượt</span>
        </a>
        <span className="small-note">Luyện tập, không chấm điểm</span>
      </div>
    </>
  );
}

function Change({ from, to }: { from: string; to: string }) {
  const a = from.split(" ");
  const b = to.split(" ");
  let start = 0;
  let end = 0;
  const length = Math.min(a.length, b.length);
  while (start < length && a[start] === b[start]) start++;
  while (end < length - start && a[a.length - end - 1] === b[b.length - end - 1]) end++;
  return <>{b.slice(0, start).join(" ")} <strong>{b.slice(start, b.length - end).join(" ")}</strong> {b.slice(b.length - end).join(" ")}</>;
}
