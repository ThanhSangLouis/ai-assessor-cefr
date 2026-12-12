// The result card, read first: the one overall result, what to work on, and what to do next.
// A learner reads the result, the weakest aspect and three actions; a teacher or an
// administrator also reads the facts of the recording and the reasons it was or was not scored.
// An answer that was refused shows no band and no score in any form (AC-09.2).
import type { CSSProperties, ReactNode } from "react";
import { Icon } from "../../ui/Icon";
import { reasonName, statusName } from "../legacy";
import { useLevel } from "./queries";
import { CommentItem, PriorityList } from "./Comments";
import {
  againHref,
  bandPlace,
  clock,
  CRITERION_NAMES,
  EMPTY_ASSESSMENT,
  NOT_ENGLISH,
  podiumItems,
  reasonHint,
  recordingFacts,
  vocabBandName,
} from "./model";
import type { Assessment, ReportData, Shared } from "./types";

const comma = (v: number) => v.toFixed(2).replace(".", ",");
const criterion = (c: string) => CRITERION_NAMES[c] ?? c;

export function Summary({ data, s }: { data: ReportData; s: Shared }) {
  const a = data.assessment ?? EMPTY_ASSESSMENT;
  const rejected = data.status === "REJECTED" || data.status === "FAILED";
  return (
    <section className="card anchor-target" id="report-summary" aria-labelledby="result-h">
      <div className="card-head">
        <h2 id="result-h">Kết quả</h2>
        <span className={`badge ${data.status}`}>{statusName(data.status)}</span>
      </div>
      {rejected ? (
        <Rejection data={data} s={s} />
      ) : (
        <>
          <ScoreBlock data={data} a={a} isStudent={s.isStudent} />
          {s.isStudent && a.overall_score != null && <LevelStrip />}
          {s.isStudent ? <Focus a={a} s={s} /> : <Facts data={data} />}
          <NextStep a={a} s={s} />
        </>
      )}
    </section>
  );
}

// --------------------------------------------------------------------------- the score

function ScoreBlock({ data, a, isStudent }: { data: ReportData; a: Assessment; isStudent: boolean }) {
  if (a.overall_score == null) {
    return (
      <>
        <div className="notice">
          Hệ thống <b>chưa chấm</b> bài này vì không đủ căn cứ tin cậy. Bài đã được chuyển cho giảng viên xem lại. Phần
          bằng chứng bên dưới vẫn dùng được để tự luyện.
        </div>
        <WhyNotScored data={data} a={a} isStudent={isStudent} />
      </>
    );
  }
  // After a review the teacher's band is the result; the 0-6 number stays as the reference it
  // was decided against, not as a second headline.
  const verified = !!a.teacher_verified && !!a.overall_band;
  const band = a.overall_band ?? "";
  const estimate = verified
    ? "Giảng viên đã xác nhận band · không phải chứng chỉ CEFR"
    : "Ước lượng của máy cho riêng bài này · không phải chứng chỉ CEFR";
  const place = a.band_position;
  return (
    <>
      <div className="score-panel" data-band={band}>
        <div className="score-figure">
          {verified ? (
            <>
              <span className="score">{band}</span>
              <span className="score-scale">giảng viên xác nhận</span>
            </>
          ) : (
            <>
              <span className="score">{a.overall_score.toFixed(2)}</span>
              <span className="score-scale">trên thang 0 – 6</span>
            </>
          )}
        </div>
        <div className="cube-stage band-podium" aria-hidden="true">
          <div className="cube-row">
            {podiumItems(a.overall_band).map((c) => (
              <span key={c.label} className={`cube ${c.cls}`} style={{ "--h": `${c.h}px` } as CSSProperties}>
                <span className="f-front">{c.label}</span>
                <span className="f-side" />
                <span className="f-top" />
              </span>
            ))}
          </div>
        </div>
        <div className="score-meta">
          {verified ? (
            <span className="score-ref">Điểm tham chiếu {a.overall_score.toFixed(2)} / 6</span>
          ) : (
            <span className="score-band">{band}</span>
          )}
          {place && (
            <>
              <p className="band-place">{bandPlace(place)}</p>
              <BandTrack place={place} />
            </>
          )}
          {/* A learner's copy shows the estimate on paper only; a staff copy says a teacher is to confirm it. */}
          {isStudent ? (
            <p className="score-caption print-only">{estimate}</p>
          ) : (
            <p className="score-caption">
              {estimate}
              {!verified && data.status === "REVIEW_REQUIRED" && (
                <>
                  {" · "}
                  <b>giảng viên sẽ xác nhận</b>
                </>
              )}
              {" · "}
              <a className="band-help" href="/bands">
                Band nghĩa là gì?
              </a>
            </p>
          )}
        </div>
      </div>
      <VocabularyVerdict a={a} />
      <FlagNotices data={data} />
      {!isStudent && !a.is_calibrated && !a.interval && (
        <p className="muted small-note" title={a.calibration_version ?? "chưa có"}>
          Mô hình chưa hiệu chuẩn: đọc như chỉ dấu mức độ, chưa phải phép đo chính xác.
        </p>
      )}
    </>
  );
}

type Place = NonNullable<Assessment["band_position"]>;

function BandTrack({ place }: { place: Place }) {
  const at = Math.round(place.share * 100);
  return (
    <>
      <div className="band-track" role="img" aria-label={bandPlace(place)}>
        <span className="band-track-fill" style={{ width: `${at}%` }} />
        <span className="band-track-mark" style={{ left: `${at}%` }} />
      </div>
      <div className="band-track-ends">
        <span>{place.band}</span>
        <span>{place.next ?? ""}</span>
      </div>
    </>
  );
}

/** How the result was reached when the vocabulary count is on: speaking, vocabulary, and the lower of the two. */
function VocabularyVerdict({ a }: { a: Assessment }) {
  const v = a.vocabulary;
  if (!v || !a.model_band) return null;
  const reasons = a.reasons ?? [];
  return (
    <div className="vocab-panel">
      <dl className="vocab-parts">
        <div>
          <dt>Kỹ năng nói</dt>
          <dd>{a.model_band}</dd>
        </div>
        <div>
          <dt>Vốn từ</dt>
          <dd>{vocabBandName(v.band)}</dd>
        </div>
        <div className="is-result">
          <dt>Kết quả</dt>
          <dd>{a.overall_band ?? ""}</dd>
        </div>
      </dl>
      {reasons.includes("VOCABULARY_CEILING") ? (
        <p className="vocab-why">
          Cần ít nhất {Number(v.needed)} từ khác nhau ở mức {a.model_band} trở lên để đạt {a.model_band}.
        </p>
      ) : reasons.includes("VOCABULARY_BELOW_BAND") ? (
        <p className="vocab-why">Vốn từ trong bài thấp hơn kỹ năng nói. Giảng viên sẽ nghe lại để quyết định.</p>
      ) : null}
    </div>
  );
}

/** Notices for the flags that leave the score as it is (off-topic, a copied prompt). */
function FlagNotices({ data }: { data: ReportData }) {
  const reasons = data.reasons ?? [];
  return (
    <>
      {reasons.includes("OFF_TOPIC_SUSPECTED") && (
        <div className="notice">
          Bài nói có vẻ <b>chưa bám đề</b>. Điểm không bị trừ; giảng viên sẽ nghe lại để xác nhận.
        </div>
      )}
      {reasons.includes("PROMPT_COPY_SUSPECTED") && (
        <div className="notice">
          Một phần lớn bài nói <b>trùng nguyên văn với đề bài</b>. Hãy trả lời bằng lời của bạn. Giảng viên sẽ nghe lại để
          xác nhận.
        </div>
      )}
    </>
  );
}

/** Why the answer has no score: the measurements outside the model's range, and the recognition faults. */
function WhyNotScored({ data, a, isStudent }: { data: ReportData; a: Assessment; isStudent: boolean }) {
  const items = a.out_of_range ?? [];
  const reasons = data.reasons ?? [];
  return (
    <>
      {items.length > 0 && (
        <div className="notice">
          <b>Vì sao chưa chấm được.</b>
          <ul>
            {items.map((it) => (
              <li key={it.feature}>{outOfRangeLine(it, isStudent)}</li>
            ))}
          </ul>
        </div>
      )}
      {reasons.includes("LANGUAGE_NOT_ENGLISH") && <div className="notice">{NOT_ENGLISH}</div>}
      {reasons.includes("ASR_HALLUCINATION") && (
        <div className="notice">
          {isStudent
            ? "Bản ghi có đoạn im lặng dài nên bản chép lời có thể chưa đầy đủ. Lần sau hãy dừng ghi ngay khi nói xong."
            : "Bộ nhận dạng tiếng nói lặp lại một từ nhiều lần bất thường — thường xảy ra khi bản ghi có đoạn im lặng dài ở cuối. Phần lặp đã được cắt bỏ, nhưng bản chép lời có thể chưa đầy đủ."}
        </div>
      )}
      {reasons.includes("ASR_VERSION_MISMATCH") && (
        <div className="notice">
          {isStudent
            ? "Kết quả bài này cần giảng viên xác nhận."
            : "Hệ nhận dạng đang chạy khác với hệ mà mô hình được huấn luyện, nên điểm có thể lệch. Kết quả cần giảng viên xác nhận."}
        </div>
      )}
    </>
  );
}

/** Why a measurement was out of range, said with its remedy. Long recordings are the usual case. */
function outOfRangeLine(it: NonNullable<Assessment["out_of_range"]>[number], isStudent: boolean): ReactNode {
  const r = (n: number) => Math.round(n);
  switch (it.feature) {
    case "total_dur":
      return (
        <>
          Bài dài <b>{r(it.value)} giây</b>. Hệ thống chỉ chấm được bài khoảng {r(it.trained_low)}–{r(it.trained_high)}{" "}
          giây (tối đa {r(it.accepted_high)} giây). Hãy ghi lại ngắn gọn hơn.
        </>
      );
    case "vad_speech_sec":
      return (
        <>
          Thời lượng nói thực tế <b>{r(it.value)} giây</b>, dài hơn mức hệ thống chấm được (tối đa khoảng{" "}
          {r(it.accepted_high)} giây).
        </>
      );
    case "n_words":
      return (
        <>
          Bài có <b>{r(it.value)} từ</b>, ngoài khoảng {r(it.trained_low)}–{r(it.trained_high)} từ mà hệ thống chấm được.
        </>
      );
    case "words_per_sec":
      return (
        <>
          Tốc độ nói <b>{it.value.toFixed(2)} từ/giây</b>, ngoài khoảng {it.trained_low.toFixed(2)}–
          {it.trained_high.toFixed(2)} mà hệ thống chấm được.
        </>
      );
    default:
      return isStudent ? (
        "Bản ghi khác xa các bài máy chấm được."
      ) : (
        <>
          Phép đo <code>{it.feature}</code> = {it.value}, ngoài khoảng {it.trained_low}–{it.trained_high}.
        </>
      );
  }
}

function Rejection({ data, s }: { data: ReportData; s: Shared }) {
  const reasons = (data.reasons ?? []).map((r) => reasonHint(r, s.limits) ?? reasonName(r)).join(" ");
  return (
    <>
      <div className="notice notice-danger">
        <b>Bản ghi chưa dùng được.</b> {reasons} Hệ thống không chấm điểm cho bài này.
      </div>
      {s.isStudent && (
        <div className="button-row">
          <a className="button" href={againHref(s.taskId)}>
            Ghi âm lại đề này
          </a>
        </div>
      )}
    </>
  );
}

// --------------------------------------------------------------------------- the learner's level

/** D124: the learner's level, under this answer's score: the band once there is one, and until then how far they are. */
function LevelStrip() {
  const { data: lv } = useLevel(true);
  const reached = lv?.status === "ok" && !!lv.band && lv.score != null;
  const done = lv ? Math.min(lv.count, lv.needed) : 0;
  const missing = lv ? Math.max(1, lv.needed - lv.count) : 0;
  const why = lv?.waiting ? ` · ${lv.waiting} bài đang chờ giảng viên` : "";
  const nextHref = lv?.next_task ? `/?task=${encodeURIComponent(lv.next_task.task_id)}` : "/";
  return (
    <div className="level-strip" id="level-strip" aria-live="polite" data-state={lv?.status} hidden={!lv?.status}>
      {lv?.status &&
        (reached ? (
          <>
            <b className="level-band">{lv.band}</b>
            <div className="level-text">
              <strong>Trình độ hiện tại</strong>
              <span>
                Trung bình {lv.count} bài gần nhất · {comma(lv.score ?? 0)} / 6
              </span>
            </div>
            <a className="button secondary" href="/my-progress">
              <Icon name="chart" />
              <span>Xem tiến độ</span>
            </a>
          </>
        ) : (
          <>
            <span className="level-pips" role="img" aria-label={`Đã có ${done} trên ${lv.needed} đề`}>
              {Array.from({ length: lv.needed }, (_, i) => (
                <i key={i} className={i < done ? "is-done" : undefined} />
              ))}
            </span>
            <div className="level-text">
              <strong>Trình độ hiện tại</strong>
              <span>
                Còn {missing} đề nữa là có trình độ{why}
              </span>
            </div>
            <a className="button" href={nextHref}>
              <Icon name="mic" />
              <span>Làm đề tiếp theo</span>
            </a>
          </>
        ))}
    </div>
  );
}

// --------------------------------------------------------------------------- what to work on

/** D126: the comment on the aspect the answer is weakest in, and the measurements that pull the score down most. */
function Focus({ a, s }: { a: Assessment; s: Shared }) {
  const weak = a.weakest_criteria ?? [];
  const byId = new Map((a.evidence ?? []).map((e) => [e.evidence_id, e]));
  const comments = (a.comments ?? []).filter((c) => c.criterion && weak.includes(c.criterion));
  const priorities = a.priorities ?? [];
  if (!comments.length && !priorities.length) return null;
  return (
    <div className="focus">
      <h3 className="block-title">Cần luyện trước</h3>
      {comments.length > 0 && (
        <ul className="comment-list">
          {comments.map((c, i) => (
            <CommentItem
              key={i}
              comment={c}
              byId={byId}
              s={s}
              lead={
                <>
                  <b>{criterion(c.criterion ?? "")}.</b>{" "}
                </>
              }
            />
          ))}
        </ul>
      )}
      {priorities.length > 0 && <PriorityList priorities={priorities} />}
    </div>
  );
}

/** The recording in four numbers, a teacher's and an administrator's (D100, D126). */
function Facts({ data }: { data: ReportData }) {
  const f = recordingFacts(data);
  if (!f.seconds && !f.words) return null;
  const tile = (mark: string, value: ReactNode, label: string) => (
    <li>
      <span className="fact-mark">
        <Icon name={mark} />
      </span>
      <b>{value}</b>
      <span>{label}</span>
    </li>
  );
  return (
    <ul className="report-facts" aria-label="Số đo bản ghi">
      {f.seconds ? tile("clock", clock(f.seconds), "thời lượng") : null}
      {f.words ? tile("message", f.words, "từ") : null}
      {f.perMinute ? tile("trend", f.perMinute, "từ / phút") : null}
      {f.words ? tile("headphones", f.unclear, "từ máy nghe chưa rõ") : null}
    </ul>
  );
}

/** What to do next: the practice on the weakest aspect, the same task again, a new task. */
function NextStep({ a, s }: { a: Assessment; s: Shared }) {
  const weak = a.weakest_criteria ?? [];
  if (!s.isStudent) {
    return weak.length ? (
      <div className="next-step">
        <p className="next-step-line">
          <span className="next-step-label">Nên luyện trước</span>
          {weak.map((c) => (
            <span key={c} className="aspect-chip">
              {criterion(c)}
            </span>
          ))}
        </p>
      </div>
    ) : null;
  }
  const first = weak[0];
  return (
    <div className="next-step">
      <div className="button-row">
        <a className="button" href="/practice">
          <Icon name="target" />
          <span>{first ? `Luyện ${(CRITERION_NAMES[first] ?? "").toLowerCase()}` : "Luyện tập"}</span>
        </a>
        {/* The same task again, as a new answer with its own result. */}
        <a className="button secondary" href={againHref(s.taskId)}>
          <Icon name="refresh" />
          <span>Nói lại đề này</span>
        </a>
        <a className="button secondary" href="/">
          <Icon name="mic" />
          <span>Bài mới</span>
        </a>
      </div>
    </div>
  );
}
