// The result report (SPEC_WEB M4) of one response. A learner reads three cards: the result and what
// to do next, the words of the answer with its rewrite, and the recording with its transcript. A
// teacher and an administrator open the same page and also read the comments, the moments and the
// technical detail (D068, D100, D126, SCRUM-195).
//
// Why the result is shaped this way. The scorer is trained on one overall label per response, so the
// page has one overall score, and the per-aspect numbers are not printed as scores. What was measured
// (pauses, fillers, words the recogniser could not hear, vocabulary range) is shown as evidence with
// a timestamp.
//
// Printing is the export path: the browser turns this page into a PDF with the print stylesheet, after
// opening every folded section (a closed one would print as a single line).
import { type ReactNode, type RefObject, useEffect, useRef, useState } from "react";
import { ApiError } from "../../api/client";
import { vnShort } from "../../lib/format";
import { notify, notifyLink } from "../../lib/shell";
import { Icon } from "../../ui/Icon";
import { CommentsCard } from "./Comments";
import { DetailCard } from "./Detail";
import { EvidenceCard } from "./Evidence";
import { GuidedListening } from "./Replay";
import { EMPTY_ASSESSMENT, taskOf } from "./model";
import { useOwnList, useReport } from "./queries";
import { LevelStrip, NextStep, Summary } from "./Summary";
import { CoachCard } from "./Words";
import type { Limits, ReportData, Shared } from "./types";

export function ReportScreen({ responseId, role, limits }: { responseId: string; role: string; limits: Limits }) {
  const isStudent = role === "student";
  // Staff are the teacher and the administrator: they see the response id, the JSON and the detail.
  const staff = !isStudent;
  const report = useReport(responseId);
  const own = useOwnList(isStudent);
  const [missingAudio, setMissingAudio] = useState<string>();
  const player = useRef<HTMLAudioElement>(null);
  const clearStop = useRef<(() => void) | null>(null);
  useEffect(() => () => clearStop.current?.(), [responseId]);
  const root = useRef<HTMLDivElement>(null);
  const openedForPrint = useRef<HTMLDetailsElement[]>([]);

  const data = report.data;
  // Still in the queue or running: the progress page waits for it, and replaces this one in the history.
  const pending = data?.status === "QUEUED" || data?.status === "RUNNING";
  const notFound = report.error instanceof ApiError && report.error.status === 404;
  const noReport = report.error instanceof ApiError && report.error.status === 409;
  const offline = report.isError && !notFound && !noReport;

  useEffect(() => {
    if (pending) location.replace(`/responses/${responseId}/progress`);
  }, [pending, responseId]);

  useEffect(() => {
    if (offline) notify("Không kết nối được máy chủ.", "error");
  }, [offline]);

  // D086: a teacher decided this very response while it is open. Say so; reloading is the reader's
  // choice, since they may be listening to the recording.
  useEffect(() => {
    const onReviewed = (e: Event) => {
      const detail = (e as CustomEvent<{ response_id: string }>).detail;
      if (detail.response_id !== responseId) return;
      e.preventDefault();
      notifyLink("Giảng viên vừa duyệt bài này.", { href: location.pathname, label: "Tải lại để xem" });
    };
    document.addEventListener("live:review.done", onReviewed);
    return () => document.removeEventListener("live:review.done", onReviewed);
  }, [responseId]);

  // Opening every folded section before printing, and closing them again after: the list lives in a ref,
  // not on the DOM, so nothing is left marked if the print is cancelled.
  useEffect(() => {
    const restore = () => {
      openedForPrint.current.forEach((d) => {
        d.open = false;
      });
      openedForPrint.current = [];
    };
    window.addEventListener("afterprint", restore);
    return () => window.removeEventListener("afterprint", restore);
  }, []);

  const print = () => {
    openedForPrint.current = Array.from(root.current?.querySelectorAll<HTMLDetailsElement>("details:not([open])") ?? []);
    openedForPrint.current.forEach((d) => {
      d.open = true;
    });
    window.print();
  };

  // Pressing play on a moment or a word: the recording starts there; a span stops at its end.
  const seek = (seconds: number, end?: number) => {
    const audio = player.current;
    if (!audio) return;
    clearStop.current?.();
    audio.currentTime = seconds;
    if (end !== undefined) {
      const stop = () => {
        if (audio.currentTime >= end) {
          audio.pause();
          clearStop.current?.();
        }
      };
      const clear = () => {
        audio.removeEventListener("timeupdate", stop);
        audio.removeEventListener("pause", clear);
        audio.removeEventListener("seeked", arm);
        audio.removeEventListener("seeking", clear);
        clearStop.current = null;
      };
      clearStop.current = clear;
      audio.addEventListener("timeupdate", stop);
      audio.addEventListener("pause", clear);
      const arm = () => audio.addEventListener("seeking", clear);
      audio.addEventListener("seeked", arm, { once: true });
    }
    void audio.play().catch(() => notify("Chưa phát được bản ghi. Hãy thử lại.", "error"));
  };

  const shared: Shared = {
    id: responseId,
    audioUnavailable: missingAudio === responseId,
    onAudioError: () => setMissingAudio(responseId),
    isStudent,
    limits,
    taskId: taskOf(own.data, responseId),
    seek,
  };

  const loading = !data || pending || (isStudent && own.isPending);
  let body: ReactNode;
  if (notFound) body = <NotFound />;
  else if (noReport) body = <NoReport />;
  else if (offline) body = <Offline />;
  else if (loading) body = <Skeleton />;
  else body = <Report data={data} s={shared} player={player} staff={staff} />;

  return (
    <>
      <div className="page-head page-head-row">
        <div>
          <h1>
            <span className="head-icon">
              <Icon name="news" />
            </span>
            Báo cáo bài nói
          </h1>
          {staff && (
            <p className="lede">
              Mã bài <code>{responseId}</code>
            </p>
          )}
        </div>
        <div className="button-row page-tools">
          <button type="button" className="button secondary small" id="print-report" onClick={print}>
            <Icon name="printer" />
            <span>In / PDF</span>
          </button>
          {staff && (
            <a
              className="button secondary small"
              href={`/api/v1/responses/${encodeURIComponent(responseId)}`}
              download={`report-${responseId}.json`}
            >
              <Icon name="download" />
              <span>JSON</span>
            </a>
          )}
        </div>
      </div>
      <div className={isStudent ? "report student-report" : "report"} id="evidence" ref={root} data-response-id={responseId}>
        {body}
      </div>
    </>
  );
}

/** The report's cards, in the order a reader asks: what did I get, what do I do next, what is it based on, how was it measured. */
function Report({
  data,
  s,
  player,
  staff,
}: {
  data: ReportData;
  s: Shared;
  player: RefObject<HTMLAudioElement | null>;
  staff: boolean;
}) {
  const a = data.assessment ?? EMPTY_ASSESSMENT;
  const rejected = data.status === "REJECTED" || data.status === "FAILED";
  // A refused answer shows its reasons and nothing else, with the technical detail open.
  if (rejected) {
    return (
      <>
        <Summary data={data} s={s} />
        {s.isStudent && <TeacherNote data={data} />}
        {staff && <DetailCard data={data} a={a} open />}
      </>
    );
  }
  return (
    <>
      <Summary data={data} s={s} />
      {s.isStudent && <TeacherNote data={data} />}
      {staff && <CoachCard vocabulary={a.vocabulary} s={s} />}
      {staff && <CommentsCard a={a} s={s} />}
      <EvidenceCard data={data} a={a} s={s} player={player} />
      {s.isStudent && data.status === "COMPLETED" && a.overall_score != null && <CoachCard vocabulary={a.vocabulary} transcript={data.speech_recognition} s={s} />}
      {!s.audioUnavailable && <GuidedListening s={s} />}
      {s.isStudent && (
        <section className="card result-actions">
          <h2>Luyện tập tiếp theo</h2>
          <NextStep a={a} s={s} ready={data.status === "COMPLETED" && a.overall_score != null} />
          {data.status === "COMPLETED" && a.overall_score != null && <LevelStrip />}
        </section>
      )}
      {staff && <DetailCard data={data} a={a} open={false} />}
    </>
  );
}

/** What the teacher wrote when they decided this response (D138). */
function TeacherNote({ data }: { data: ReportData }) {
  if (!data.reviews?.length) return null;
  return (
    <section className="card teacher-note" aria-labelledby="teacher-note-h">
      <h2 id="teacher-note-h">Giảng viên nhận xét</h2>
      {data.reviews.map((r) => (
        <p key={r.decided_at}>
          {r.reason} <small className="muted">{vnShort(r.decided_at)}</small>
        </p>
      ))}
    </section>
  );
}

function Skeleton() {
  return (
    <div className="card">
      <div className="skeleton skeleton-title" />
      <div className="skeleton skeleton-block" />
      <div className="skeleton skeleton-line" />
      <div className="skeleton skeleton-line medium" />
    </div>
  );
}

function NotFound() {
  return (
    <div className="empty-state">
      <div className="empty-mark" aria-hidden="true">
        ∅
      </div>
      <h2>Không tìm thấy bài này</h2>
      <p>
        Mã bài có thể sai, hoặc bài thuộc về tài khoản khác. Bạn chỉ xem được báo cáo của chính mình.
      </p>
      <div className="button-row">
        <a className="button" href="/my-responses">
          Xem bài của tôi
        </a>
        <a className="button secondary" href="/">
          Nộp bài mới
        </a>
      </div>
    </div>
  );
}

/** The response is on record, but with no recording and no report behind it. */
function NoReport() {
  return (
    <div className="empty-state">
      <div className="empty-mark" aria-hidden="true">
        ∅
      </div>
      <h2>Bài này không có bản ghi âm</h2>
      <p>Hệ thống chỉ lưu kết quả, không có báo cáo chi tiết để xem.</p>
    </div>
  );
}

function Offline() {
  return (
    <div className="empty-state">
      <div className="empty-mark" aria-hidden="true">
        ⚠
      </div>
      <h2>Không kết nối được máy chủ</h2>
      <p>Báo cáo vẫn được lưu, chưa mất đi đâu. Hãy tải lại trang sau ít phút.</p>
      <div className="button-row">
        <a className="button" href="">
          Tải lại trang
        </a>
      </div>
    </div>
  );
}
