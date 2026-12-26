// One response under review (FR-29..31, docs/sdd/SPEC_WEB.md M6), moved from
// static/review_one.js (SCRUM-202). SDD R-10 sets under 3 minutes of review per
// response on average, so everything fits on ONE screen with keyboard shortcuts, and
// the player stays pinned under the header: scrolling back up to press play burns
// that budget. The markup, ids and classes are those of the old Jinja page, which the
// stylesheet and the E2E tests read.
import { useEffect, useMemo, useRef, useState, type RefObject } from "react";
import { ApiError } from "../../api/client";
import { localTime } from "../../lib/format";
import { notify } from "../../lib/shell";
import { reasonName, statusName } from "../../student/legacy";
import { PageHead } from "../PageHead";
import type { HistoryRow, ReviewAssessment, ReviewEvidence, ReviewResponse, ReviewWord } from "../types";
import { freshQueue, useHistory, useReview, useReviewChanges } from "./useReview";
import {
  BANDS,
  EVIDENCE_SHOWN,
  MIN_REASON,
  QUICK_REASONS,
  SPREAD_DISAGREE,
  TIMELINE_KINDS,
  backLink,
  bandNeedsScore,
  criterionName,
  decisionBody,
  mmss,
  nextAfterSave,
  noResult,
  partialCoverage,
  takesDecision,
  timeline,
  windowWidths,
  withReason,
  wordAt,
} from "./rules";

type Seek = (seconds: number) => void;
type LockMutation = ReturnType<typeof useReviewChanges>["lock"];

/**
 * Take the lock before the fields open. Without it the response can still be read but
 * the fields stay disabled, so two teachers cannot overwrite each other's decision.
 * Leaving the page gives it back, so one accidental open does not hold it 15 minutes.
 */
function useLock(responseId: string, lock: LockMutation, open: boolean): { held: boolean; refusal: string } {
  const { mutate, isIdle, isSuccess, error } = lock;
  useEffect(() => {
    if (!open || !isIdle) return;
    mutate(undefined, {
      onError: (e) => {
        if (e instanceof ApiError && e.status === 409) {
          notify("Bài này đang được người khác duyệt. Chỉ xem được, không sửa được.", "warn");
        }
      },
    });
  }, [open, isIdle, mutate]);
  useEffect(() => {
    if (!isSuccess) return;
    // Not sendBeacon: it can only POST, and POST on this path CLAIMS the lock, so leaving
    // renewed it for 15 minutes. `keepalive` lets the DELETE outlive the page.
    const release = () =>
      void fetch(`/api/v1/review/${encodeURIComponent(responseId)}/lock`, { method: "DELETE", keepalive: true });
    window.addEventListener("pagehide", release);
    return () => window.removeEventListener("pagehide", release);
  }, [responseId, isSuccess]);
  const refusal = error instanceof ApiError && error.status === 409 ? error.message : "";
  return { held: isSuccess, refusal };
}

/** The player's clock and length, read from its events. */
function usePlayer(player: RefObject<HTMLAudioElement | null>) {
  const [time, setTime] = useState(0);
  const [duration, setDuration] = useState(NaN);
  useEffect(() => {
    const p = player.current;
    if (!p) return;
    const onTime = () => setTime(p.currentTime);
    const onMeta = () => setDuration(p.duration);
    p.addEventListener("timeupdate", onTime);
    p.addEventListener("seeked", onTime);
    p.addEventListener("loadedmetadata", onMeta);
    if (p.readyState >= 1) onMeta();
    return () => {
      p.removeEventListener("timeupdate", onTime);
      p.removeEventListener("seeked", onTime);
      p.removeEventListener("loadedmetadata", onMeta);
    };
  }, [player]);
  return { time, duration };
}

/**
 * Space plays and pauses, J and L step 5 seconds, N jumps to the next evidence. Skipped
 * while the caret is in a field, or typing "l" would seek instead of writing the letter.
 */
function useShortcuts(player: RefObject<HTMLAudioElement | null>, marks: number[], seek: Seek) {
  const next = useRef(-1);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const p = player.current;
      const active = document.activeElement;
      if (!p || (active && ["INPUT", "TEXTAREA", "SELECT"].includes(active.tagName))) return;
      const key = e.key.toLowerCase();
      if (e.key === " ") {
        // A focused button, link or the player itself already uses the space bar.
        if (e.target instanceof Element && e.target.closest("button, a, summary, audio")) return;
        e.preventDefault();
        if (p.paused) void p.play().catch(() => {});
        else p.pause();
      } else if (key === "j") {
        p.currentTime = Math.max(0, p.currentTime - 5);
      } else if (key === "l") {
        p.currentTime += 5;
      } else if (key === "n" && marks.length) {
        next.current = (next.current + 1) % marks.length;
        const at = marks[next.current];
        if (at != null) seek(at);
      }
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [player, marks, seek]);
}

export interface ReviewOneProps {
  responseId: string;
}

export function ReviewOne({ responseId }: ReviewOneProps) {
  const player = useRef<HTMLAudioElement>(null);
  const review = useReview(responseId);
  const changes = useReviewChanges(responseId);
  const d = review.data;
  const open = !!d && takesDecision(d);
  const { held, refusal } = useLock(responseId, changes.lock, open);
  const history = useHistory(responseId, review.isSuccess);
  const { time, duration } = usePlayer(player);
  const back = useMemo(() => backLink(window.location.search), []);

  const seek: Seek = useMemo(
    () => (seconds) => {
      const p = player.current;
      if (!p) return;
      p.currentTime = seconds;
      void p.play().catch(() => {});
    },
    [],
  );
  const evidence = useMemo(() => d?.assessment?.evidence ?? [], [d]);
  const shown = useMemo(() => evidence.slice(0, EVIDENCE_SHOWN), [evidence]);
  const marks = useMemo(() => shown.filter((e) => e.start_s != null).map((e) => e.start_s as number), [shown]);
  useShortcuts(player, marks, seek);

  const failed = review.isError;
  const loading = review.isPending;
  return (
    <>
      <p className="crumb">
        <a href={back.href}>{back.label}</a>
      </p>
      <PageHead
        icon="headphones"
        title="Duyệt bài nói"
        lede="Nghe lại, đối chiếu bằng chứng, rồi giữ hoặc sửa kết quả. Mọi quyết định được ghi lại kèm lý do."
      />
      <div id="lock-warning">
        {refusal && (
          <div className="notice notice-danger">
            <b>{refusal}.</b> Ô nhập bị khóa để hai người không ghi đè quyết định của nhau.
          </div>
        )}
      </div>

      <div className="player-bar">
        <audio
          id="phat"
          ref={player}
          controls
          preload="metadata"
          aria-label="Bản ghi của bài đang duyệt"
          src={`/api/v1/responses/${encodeURIComponent(responseId)}/audio`}
        />
        <a className="button small secondary jump-decision" href="#decision">
          Tới phần quyết định
        </a>
        <Timeline evidence={evidence} duration={duration} time={time} seek={seek} />
      </div>

      <div className="two-col">
        <div className="card">
          <h2>Bản chép lời</h2>
          <div className="transcript-toolbar">
            <span>Từ đang phát được tô sáng. Bấm vào một từ để tua tới đó.</span>
            <span className="legend">
              <span className="swatch" aria-hidden="true" />
              Máy nghe không rõ
            </span>
          </div>
          <Transcript d={d} loading={loading} time={time} seek={seek} />
          <ul className="shortcuts">
            <li>
              <kbd>Space</kbd> phát/dừng
            </li>
            <li>
              <kbd>J</kbd> lùi 5 giây
            </li>
            <li>
              <kbd>L</kbd> tới 5 giây
            </li>
            <li>
              <kbd>N</kbd> bằng chứng kế tiếp
            </li>
          </ul>
          <div id="evidence-panel">
            <Evidence items={shown} seek={seek} />
          </div>
        </div>

        <div className="stack">
          <div className="card" id="machine-score" aria-busy={loading || undefined}>
            {loading ? (
              <>
                <div className="skeleton skeleton-title" />
                <div className="skeleton skeleton-block" />
                <div className="skeleton skeleton-line medium" />
              </>
            ) : failed || !d ? (
              <p className="error">Không tìm thấy bài này.</p>
            ) : (
              <MachineScore d={d} seek={seek} />
            )}
          </div>
          <div className="card anchor-target" id="decision">
            {d &&
              (open ? (
                <DecisionForm
                  responseId={responseId}
                  a={d.assessment ?? null}
                  noScore={noResult(d.assessment)}
                  locked={!held}
                  changes={changes}
                />
              ) : (
                <Decided verified={!!d.assessment?.teacher_verified} />
              ))}
          </div>
          <div className="card" id="history">
            {history.data && <History rows={history.data} />}
          </div>
        </div>
      </div>
    </>
  );
}

/** The words, the one being spoken lit; a click seeks to a word. */
interface TranscriptProps {
  d?: ReviewResponse;
  loading: boolean;
  time: number;
  seek: Seek;
}

function Transcript({ d, loading, time, seek }: TranscriptProps) {
  const box = useRef<HTMLDivElement>(null);
  const words: ReviewWord[] = useMemo(() => d?.speech_recognition?.words ?? [], [d]);
  const starts = useMemo(() => words.map((w) => w.start_s ?? null), [words]);
  const speaking = wordAt(starts, time);

  // Keep the word being spoken in view.
  useEffect(() => {
    const el = box.current;
    const word = el?.querySelectorAll<HTMLElement>(".word")[speaking];
    if (!el || !word) return;
    const top = word.offsetTop - el.offsetTop;
    if (top < el.scrollTop || top > el.scrollTop + el.clientHeight - 40) el.scrollTop = top - el.clientHeight / 2;
  }, [speaking]);

  if (loading) {
    return (
      <div className="transcript" id="transcript" aria-busy="true">
        <div className="skeleton skeleton-line" />
        <div className="skeleton skeleton-line medium" />
        <div className="skeleton skeleton-line" />
        <div className="skeleton skeleton-line short" />
      </div>
    );
  }
  if (!d) return <div className="transcript" id="transcript" />;
  if (!words.length) {
    return (
      <div className="transcript" id="transcript">
        {d.speech_recognition?.text || "Không có bản chép."}
      </div>
    );
  }
  return (
    <div className="transcript" id="transcript" ref={box}>
      {words.map((w, i) => (
        <span key={i}>
          {i > 0 && " "}
          <span
            className={`word${w.is_uncertain ? " ngo" : ""}${i === speaking ? " speaking" : ""}`}
            data-seconds={w.start_s ?? undefined}
            title={w.is_uncertain ? "Máy có thể nghe nhầm từ này" : undefined}
            onClick={() => w.start_s != null && seek(w.start_s)}
          >
            {w.text}
          </span>
        </span>
      ))}
    </div>
  );
}

/** The recording as one ruled strip under the player; the orange head follows the audio. */
interface TimelineProps {
  evidence: ReviewEvidence[];
  duration: number;
  time: number;
  seek: Seek;
}

function Timeline({ evidence, duration, time, seek }: TimelineProps) {
  const { total, marks } = timeline(evidence, duration);
  if (!marks.length) return <div className="rec-timeline" id="rec-timeline" hidden />;
  const kinds = Array.from(new Set(marks.map((m) => m.kind)));
  const head = duration > 0 ? `${(time / duration) * 100}%` : "0";
  return (
    <div className="rec-timeline" id="rec-timeline">
      <div className="rec-track">
        {marks.map((m, i) => (
          <button
            key={i}
            type="button"
            className={`rec-mark kind-${m.kind}`}
            data-seconds={m.start}
            style={{ left: m.left, width: m.width }}
            aria-label={`${m.name} ở ${mmss(m.start)}, dài ${m.length.toFixed(1)} giây`}
            onClick={() => seek(m.start)}
          />
        ))}
        <span className="rec-head" style={{ left: head }} />
      </div>
      <div className="rec-scale">
        <span>0:00</span>
        <span>{mmss(total / 2)}</span>
        <span>{mmss(total)}</span>
      </div>
      <div className="rec-keys">
        {kinds.map((k) => (
          <span key={k}>
            <i className={`rec-mark kind-${k}`} style={{ position: "static", display: "inline-block" }} />
            {TIMELINE_KINDS[k] ?? k}
          </span>
        ))}
        <span>dài đúng thời lượng</span>
      </div>
    </div>
  );
}

/** Evidence sits on the listening side of the screen: each card seeks the player to its moment. */
interface EvidenceProps {
  items: ReviewEvidence[];
  seek: Seek;
}

function Evidence({ items, seek }: EvidenceProps) {
  if (!items.length) return null;
  return (
    <>
      <h3 className="block-title">Bằng chứng</h3>
      <div className="evidence-grid">
        {items.map((e, i) => {
          const body = (
            <>
              <span className="evidence-head">
                <span className="evidence-kind">{criterionName(e.criterion)}</span>
                {e.start_s != null && <span className="evidence-time">{mmss(e.start_s)}</span>}
              </span>
              <p className="evidence-note">{e.note}</p>
              {e.snippet && <p className="evidence-snippet">…{e.snippet}…</p>}
            </>
          );
          const start = e.start_s;
          return start != null ? (
            <button key={i} type="button" className="evidence" data-seconds={start} onClick={() => seek(start)}>
              {body}
              <span className="evidence-action">▶ Nghe đoạn này</span>
            </button>
          ) : (
            <div key={i} className="evidence">
              {body}
            </div>
          );
        })}
      </div>
    </>
  );
}

/**
 * The machine's result as it actually is: ONE overall estimate. The model has no
 * per-criterion labels to train on, so five lines would show one number five times.
 * What IS per criterion is the coverage, so that is what is listed.
 */
interface MachineScoreProps {
  d: ReviewResponse;
  seek: Seek;
}

function MachineScore({ d, seek }: MachineScoreProps) {
  const a: ReviewAssessment = d.assessment ?? {};
  const iv = a.interval;
  const partial = partialCoverage(a);
  return (
    <>
      <div className="card-head">
        <h2>Máy chấm</h2>
        <span className={`badge ${d.status}`}>{statusName(d.status)}</span>
      </div>
      {a.overall_score != null ? (
        <>
          <div className="score-panel" data-band={a.overall_band ?? ""}>
            <div className="score-figure">
              <span className="score">{a.overall_score.toFixed(2)}</span> <span className="score-scale">trên thang 1 – 6</span>
            </div>
            <div className="score-meta">
              <span className="score-band">{a.overall_band}</span>
              <p className="score-caption">
                Một ước lượng tổng thể, chưa hiệu chuẩn. Mô hình không có điểm riêng cho từng tiêu chí.
              </p>
            </div>
          </div>
          {iv && (
            // Trust Layer (D022): the bands the machine hesitates between.
            <p className="interval-line">
              Khoảng tin cậy {Math.round(iv.coverage * 100)}%:{" "}
              <b>
                {iv.low.toFixed(2)} – {iv.high.toFixed(2)}
              </b>
              , band có thể: <b>{(iv.band_set ?? []).join(", ")}</b>
            </p>
          )}
        </>
      ) : (
        <p className="muted">Máy không chấm được bài này.</p>
      )}
      <Windows a={a} seek={seek} />
      {!!d.reasons?.length && (
        // The same Vietnamese names as the queue, which filters by them.
        <p className="muted reason-line">
          Lý do gắn cờ:{" "}
          {d.reasons.map((c, i) => (
            <span key={c}>
              {i > 0 && " "}
              <span className="badge">{reasonName(c)}</span>
            </span>
          ))}
        </p>
      )}
      {!!partial.length && (
        <p className="muted">
          Đo chưa đủ ở: {partial.map((c) => `${criterionName(c.criterion)} (${c.percent}%)`).join(", ")}
        </p>
      )}
    </>
  );
}

/**
 * A long recording: where the number above comes from, which a reviewer needs BEFORE
 * listening. Its score is the median of cuts scored on their own, a merge not yet
 * validated; cuts far apart hide two different halves, and the place to listen is
 * the border between them. A cut is a button: it plays its start.
 */
interface WindowsProps {
  a: ReviewAssessment;
  seek: Seek;
}

function Windows({ a, seek }: WindowsProps) {
  const ws = a.windows ?? [];
  if (ws.length < 2) return null;
  const spread = a.window_spread;
  const widths = windowWidths(ws);
  return (
    <>
      <div className="notice notice-warn" style={{ marginTop: "var(--sp-3)" }}>
        <b>Điểm gộp từ {ws.length} đoạn.</b> Bản ghi dài hơn dải huấn luyện của mô hình nên được cắt nhỏ, chấm riêng
        rồi lấy trung vị. Cách gộp chưa được kiểm định, vì vậy bài này bắt buộc qua giảng viên.
        {spread != null && (
          <>
            {" "}
            Khoảng cách giữa đoạn cao nhất và thấp nhất: <b>{spread.toFixed(2)} điểm</b>.
            {spread >= SPREAD_DISAGREE && " Các đoạn lệch nhau nhiều — nên nghe cả hai phía ranh giới."}
          </>
        )}
      </div>
      <div className="window-strip" role="list">
        {ws.map((w, i) => (
          <button
            key={w.index}
            type="button"
            className={`window-chunk${w.overall_score == null ? " unscored" : ""}`}
            role="listitem"
            data-seconds={w.start_s}
            style={{ flex: `0 0 ${(widths[i] ?? 0).toFixed(2)}%` }}
            title={`Nghe đoạn ${w.index + 1}`}
            onClick={() => seek(w.start_s)}
          >
            <b>{w.overall_score == null ? "không chấm được" : `${w.overall_score.toFixed(2)} (${w.band})`}</b>
            <span className="muted">
              {mmss(w.start_s)}–{mmss(w.end_s)}
            </span>
          </button>
        ))}
      </div>
    </>
  );
}

interface DecidedProps {
  verified: boolean;
}

function Decided({ verified }: DecidedProps) {
  return (
    <>
      <h2>Quyết định của giảng viên</h2>
      <p className="muted" id="decided-note">
        {verified
          ? "Bài này đã có quyết định của giảng viên. Xem ở phần Lịch sử."
          : "Bài này không ở trạng thái nhận quyết định."}
      </p>
    </>
  );
}

type Said = { tone: "error" | "success"; text: string } | null;

/**
 * The teacher decides last; a result counts as confirmed only once saved here. The
 * reason is mandatory even when agreeing. `noScore`: the machine could not score
 * (not English, an empty transcript, no model), so there is nothing to agree with:
 * the teacher scores it or closes it.
 */
interface DecisionFormProps {
  responseId: string;
  a: ReviewAssessment | null;
  noScore: boolean;
  locked: boolean;
  changes: ReturnType<typeof useReviewChanges>;
}

function DecisionForm({ responseId, a, noScore, locked, changes }: DecisionFormProps) {
  const [score, setScore] = useState("");
  const [band, setBand] = useState("");
  const [reason, setReason] = useState("");
  const [said, setSaid] = useState<Said>(null);
  const reasonField = useRef<HTMLTextAreaElement>(null);
  const saving = changes.decide.isPending || changes.close.isPending;
  // A saved decision leaves the page: the fields stay shut until it has gone.
  const saved = changes.decide.isSuccess || changes.close.isSuccess;
  const off = locked || saving || saved;

  async function handleSave(agree: boolean, close = false) {
    if (off) return;
    if (reason.trim().length < MIN_REASON) {
      const text = "Cần ghi lý do (ít nhất 5 ký tự) cho mọi quyết định, kể cả khi đồng ý với máy.";
      setSaid({ tone: "error", text });
      notify(text, "error");
      reasonField.current?.focus();
      return;
    }
    try {
      if (close) await changes.close.mutateAsync(reason);
      else await changes.decide.mutateAsync(decisionBody(reason, score, band, agree));
    } catch (e) {
      if (e instanceof ApiError && e.status === 401) return;
      setSaid({ tone: "error", text: e instanceof Error ? e.message : "Không lưu được quyết định." });
      notify("Không lưu được quyết định.", "error", true);
      return;
    }
    const q = new URLSearchParams(window.location.search);
    const roster = q.get("roster") ?? "";
    if (roster) {
      setSaid({ tone: "success", text: "Đã lưu. Đang quay lại lớp…" });
      notify("Đã lưu quyết định.", "ok");
      window.location.href = `/teach/classes/${encodeURIComponent(roster)}`;
      return;
    }
    // US-15: the response leaves the queue and the next one opens by itself.
    setSaid({ tone: "success", text: "Đã lưu. Đang mở bài kế tiếp…" });
    notify("Đã lưu quyết định. Đang mở bài kế tiếp…", "ok");
    const classId = q.get("class") ?? "";
    window.location.href = nextAfterSave(await freshQueue(classId), responseId, classId);
  }

  return (
    <>
      <h2>Quyết định của giảng viên</h2>
      <p className="muted">Giảng viên quyết định cuối cùng. Kết quả chỉ được coi là xác nhận sau khi lưu ở đây.</p>
      {noScore ? (
        <div className="notice">
          <b>Máy không chấm được bài này.</b> Hãy nghe lại rồi nhập điểm hoặc band của bạn, hoặc đóng bài để sinh viên nộp
          lại.
        </div>
      ) : (
        <div className="button-row">
          <button type="button" id="agree-button" disabled={off} onClick={() => void handleSave(true)}>
            Đồng ý với kết quả AI
          </button>
        </div>
      )}
      <label htmlFor="sc">{noScore ? "Điểm của giảng viên" : "Điểm mới, để trống nếu giữ nguyên"}</label>
      <input
        id="sc"
        type="number"
        step="0.25"
        min="1"
        max="6"
        disabled={off}
        placeholder={a?.overall_score == null ? "1 – 6" : String(a.overall_score)}
        value={score}
        onChange={(e) => setScore(e.target.value)}
      />
      <label htmlFor="bd">Band mới</label>
      <select id="bd" disabled={off} value={band} onChange={(e) => setBand(e.target.value)}>
        <option value="">{noScore ? "Chọn band" : "Giữ nguyên"}</option>
        {BANDS.map((b) => (
          <option key={b}>{b}</option>
        ))}
      </select>
      <p className="muted small" id="bd-hint" hidden={!bandNeedsScore(a, band, score)}>
        Nhập cả điểm thuộc band này, nếu không bài sẽ không tính vào trình độ của sinh viên.
      </p>
      <label htmlFor="ly">Nhận xét gửi sinh viên, bắt buộc kể cả khi đồng ý</label>
      <textarea
        id="ly"
        ref={reasonField}
        rows={3}
        disabled={off}
        placeholder="Ví dụ: phát âm rõ hơn máy đánh giá, nội dung đủ ý"
        value={reason}
        onChange={(e) => setReason(e.target.value)}
      />
      <div className="chips reason-chips" role="group" aria-label="Lý do soạn sẵn, bấm để chèn">
        {QUICK_REASONS.map((t) => (
          <button
            key={t}
            type="button"
            data-reason={t}
            disabled={off}
            onClick={() => {
              setReason((r) => withReason(r, t));
              reasonField.current?.focus();
            }}
          >
            {t}
          </button>
        ))}
      </div>
      <div className="button-row">
        <button type="button" id="save-button" disabled={off} onClick={() => void handleSave(false)}>
          Lưu quyết định
        </button>
        {noScore && (
          <button type="button" id="close-button" className="secondary" disabled={off} onClick={() => void handleSave(false, true)}>
            Đóng — không chấm được
          </button>
        )}
      </div>
      <div id="tb" aria-live="polite">
        {said && <p className={said.tone}>{said.text}</p>}
      </div>
    </>
  );
}

interface HistoryProps {
  rows: HistoryRow[];
}

function History({ rows }: HistoryProps) {
  if (!rows.length) {
    return (
      <>
        <h2>Lịch sử</h2>
        <p className="muted">Chưa có lần sửa nào. Bài này vẫn giữ nguyên kết quả của máy.</p>
      </>
    );
  }
  return (
    <>
      <h2>Lịch sử</h2>
      <table>
        <thead>
          <tr>
            <th>Lúc</th>
            <th>Điểm</th>
            <th>Band</th>
            <th>Lý do</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((x, i) => (
            <tr key={i}>
              <td className="muted">{localTime(x.decided_at)}</td>
              <td>
                {x.old_score ?? "—"} → {x.new_score ?? "—"}
              </td>
              <td>
                {x.old_band ?? "—"} → {x.new_band ?? "—"}
              </td>
              <td>{x.reason}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </>
  );
}
