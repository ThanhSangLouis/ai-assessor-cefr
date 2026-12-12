// "Đang xử lý bài nói": the processing screen. It checks the response's status every
// couple of seconds (less while the live stream is up), moves the steps along, and
// opens the report by itself when the response is done. See docs/sdd/SPEC_WEB.md M3.
import { useQuery } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { ApiError, api } from "../../api/client";
import { notify } from "../../lib/shell";
import { Icon } from "../../ui/Icon";
import { barValue, LIVE_POLL_MS, mmss, phaseOf, POLL_MS, STEPS, TIMEOUT_MS } from "./model";

const STEP_TEXT: Record<(typeof STEPS)[number], { label: string; note: string }> = {
  badge: { label: "Đã nhận bài", note: "Bản ghi đã lên máy chủ và được xếp hàng." },
  qc: { label: "Kiểm tra chất lượng bản ghi", note: "Đo thời lượng, tỷ lệ im lặng, tiếng ồn nền." },
  asr: { label: "Nhận dạng tiếng nói", note: "Chuyển lời nói thành văn bản kèm mốc thời gian từng từ." },
  cham: { label: "Chấm điểm", note: "Tính các phép đo và đưa ra ước lượng tổng thể." },
};

export function ProgressScreen({ responseId }: { responseId: string }) {
  const [startedAt] = useState(() => Date.now());
  const [now, setNow] = useState(() => Date.now());

  const isFinished = (s: string | undefined) => s !== undefined && s !== "QUEUED" && s !== "RUNNING";
  const status = useQuery({
    queryKey: ["responses", responseId, "status"],
    queryFn: () =>
      api.get("/api/v1/responses/{response_id}/status", { slots: { response_id: responseId } }) as Promise<{ status: string }>,
    retry: false,
    // A refusal (no such response) is final; a network blip is checked again.
    // Still in the queue or running: check every couple of seconds, less while the live stream is up.
    refetchInterval: (q) => {
      if (Date.now() - startedAt > TIMEOUT_MS) return false;
      if (q.state.error) return q.state.error instanceof ApiError && q.state.error.status === 404 ? false : POLL_MS;
      if (isFinished(q.state.data?.status)) return false;
      return window.ui?.live?.connected ? LIVE_POLL_MS : POLL_MS;
    },
  });
  const refetch = status.refetch;

  const notFound = status.error instanceof ApiError && status.error.status === 404;
  const connectionLost = !!status.error && !notFound;
  const current = status.data?.status;
  const done = isFinished(current);
  const timedOut = !done && !notFound && now - startedAt > TIMEOUT_MS;
  const stopped = done || notFound || timedOut;
  const phase = notFound ? null : phaseOf(current, timedOut);
  const bar = barValue(phase);

  // The elapsed clock runs on its own timer, so the seconds keep moving between checks.
  useEffect(() => {
    if (stopped) return;
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, [stopped]);

  // Done: move on to the report so the reader does not have to click again. The report
  // replaces this page in the history, so Back does not return here.
  useEffect(() => {
    if (!done) return;
    notify("Đã chấm xong. Đang mở báo cáo…", "ok");
    location.replace(`/responses/${responseId}`);
  }, [done, responseId]);

  useEffect(() => {
    if (timedOut) notify("Bài xử lý lâu bất thường. Hãy thử lại sau ít phút.", "warn", true);
  }, [timedOut]);

  // The response left the queue: look now rather than at the next check, and keep the
  // shared toast away, since this page opens the report itself.
  useEffect(() => {
    const onFinished = (e: Event) => {
      const detail = (e as CustomEvent<{ response_id: string }>).detail;
      if (detail.response_id !== responseId || stopped) return;
      e.preventDefault();
      void refetch();
    };
    document.addEventListener("live:response.finished", onFinished);
    return () => document.removeEventListener("live:response.finished", onFinished);
  }, [responseId, refetch, stopped]);

  return (
    <>
      <div className="page-head">
        <h1>
          <span className="head-icon">
            <Icon name="clock" />
          </span>
          Đang xử lý bài nói
        </h1>
        <p className="lede">
          Mã bài <code>{responseId}</code>. Trang này tự chuyển sang báo cáo khi chấm xong — không cần bấm gì thêm.
        </p>
      </div>

      <div className="card" id="td" data-response-id={responseId}>
        <div className="progress-head">
          <h2>Tiến trình</h2>
          <span className="elapsed" id="elapsed" aria-label="Thời gian đã trôi">
            Đã chờ {mmss(now - startedAt)}
          </span>
        </div>

        <div
          className={`progress-bar${phase?.cls === "failed" ? " failed" : ""}`}
          id="progress-bar"
          role="progressbar"
          aria-valuemin={0}
          aria-valuemax={STEPS.length}
          aria-valuenow={Math.min(STEPS.length, Math.round(bar.done))}
          aria-label="Tiến trình xử lý bài nói"
        >
          <span id="progress-fill" style={{ width: `${bar.percent}%` }} />
        </div>

        <ol className="steps" id="steps">
          {STEPS.map((step, i) => (
            <li key={step} data-step={step} className={stepClass(i, phase)}>
              <span className="step-label">{STEP_TEXT[step].label}</span>
              <span className="step-note">{STEP_TEXT[step].note}</span>
            </li>
          ))}
        </ol>

        <Message
          responseId={responseId}
          notFound={notFound}
          connectionLost={connectionLost}
          timedOut={timedOut}
          current={current}
          checked={status.data !== undefined}
        />
      </div>
    </>
  );
}

/** A step is done before the one in progress, in progress on it, and empty after it. */
function stepClass(i: number, phase: { step: number; cls: string } | null): string {
  if (!phase) return "";
  if (i < phase.step) return "done";
  if (i === phase.step) return phase.cls;
  return "";
}

function Message({
  responseId,
  notFound,
  connectionLost,
  timedOut,
  current,
  checked,
}: {
  responseId: string;
  notFound: boolean;
  connectionLost: boolean;
  timedOut: boolean;
  current: string | undefined;
  checked: boolean;
}) {
  const base = { id: "tb", className: "muted", role: "status", "aria-live": "polite" } as const;
  if (notFound) {
    return (
      <p {...base}>
        <span className="error">Không tìm thấy bài này.</span> Có thể mã bài bị sai. <a href="/my-responses">Xem danh sách bài của bạn</a>.
      </p>
    );
  }
  if (timedOut) {
    return (
      <p {...base}>
        <span className="error">Bài xử lý lâu bất thường.</span> Mở lại <a href={`/responses/${responseId}`}>trang kết quả</a> sau ít phút, hoặc báo
        giảng viên nếu vẫn không có kết quả.
      </p>
    );
  }
  if (connectionLost) {
    return (
      <p {...base}>
        <span className="error">Mất kết nối máy chủ, đang thử lại…</span>
      </p>
    );
  }
  if (!checked) return <p {...base}>Đang kiểm tra trạng thái…</p>;
  if (current === "QUEUED") return <p {...base}>Bài đang xếp hàng chờ xử lý.</p>;
  if (current === "RUNNING") return <p {...base}>Đang nhận dạng và chấm điểm.</p>;
  return <p {...base}>Đã xử lý xong, đang mở báo cáo…</p>;
}
