// The submission screen (D093), after the "Từng bước tự tin" mockup: one thing at a time --
// choose a task, then prepare and speak, then listen back and send. The header shows the
// world of the task's band, as the roadmap does. Recording and upload live in recorder.js
// (shared with the practice screens); this screen owns the steps around it. See SPEC_WEB M2, FR-39.
import { useQuery } from "@tanstack/react-query";
import { type CSSProperties, type ReactNode, useEffect, useRef, useState } from "react";
import { api, ApiError } from "../../api/client";
import { notify } from "../../lib/shell";
import { Icon } from "../../ui/Icon";
import { num } from "../billing/model";
import type { RecorderControl } from "../legacy";
import { Recorder } from "../Recorder";
import type { Bands } from "../types";
import { isTakeReady, longTakeNote, mascotOf, openingBand, runsLeft, type Task, uploadHint, windowOf, worldOf } from "./model";
import { useSubmitResponse } from "./useSubmitResponse";
import { TaskPicker } from "./TaskPicker";

export interface SubmitLimits {
  prepSeconds: number;
  minDurationS: number;
  maxDurationS: number;
  maxSizeMib: number;
  sampleRateHz: number;
}

interface Health {
  recording_enabled?: boolean;
  scorable_duration_s?: { accepted_high?: number };
}

interface Quote {
  metering: boolean;
  runs: number;
  free_runs_left: number;
  wallet_runs: number;
  plan_runs_left?: number | null;
  free_locked: boolean;
}

interface Countdown {
  running: boolean;
  endsAt: number;
  left: number;
}

export function SubmitScreen({ limits }: { limits: SubmitLimits }) {
  const submit = useSubmitResponse();
  const { prepSeconds } = limits;
  const [wantedId] = useState(() => new URLSearchParams(location.search).get("task"));
  // null: the page's own default (the choose step, or the speaking step when a link named a task).
  const [phase, setPhase] = useState<"choose" | "speak" | null>(null);
  const [bandChosen, setBandChosen] = useState<string | null>(null);
  const [chosenId, setChosenId] = useState<string | null>(null);
  const [recState, setRecState] = useState("idle");
  const [prepAllowed, setPrepAllowed] = useState(false);
  const [countdown, setCountdown] = useState<Countdown>({ running: false, endsAt: 0, left: prepSeconds });
  const [prepMessage, setPrepMessage] = useState("");
  const warnedRef = useRef(false);
  const recorderRef = useRef<RecorderControl | null>(null);

  const tasks = useQuery({
    queryKey: ["tasks"],
    queryFn: () => api.get("/api/v1/tasks") as Promise<Task[]>,
  });
  const bands = useQuery({
    queryKey: ["learn", "bands"],
    queryFn: () => api.get("/api/v1/learn/bands") as Promise<Bands>,
    retry: false,
  });
  // The server says whether recording in the page works, and how long a take the model can score in one pass is.
  const health = useQuery({
    queryKey: ["health"],
    queryFn: () => api.get("/api/v1/health") as Promise<Health>,
    retry: false,
  });

  const allTasks = (tasks.data ?? []).filter((t) => t.band);
  const wanted = allTasks.find((t) => t.task_id === wantedId);
  const from = bands.data?.plan?.goal?.band_from ?? bands.data?.suggested_from ?? null;
  const band = bandChosen ?? openingBand(allTasks, wanted, from);
  const chosen = allTasks.find((t) => t.task_id === chosenId) ?? null;
  const shownPhase = phase ?? (wanted ? "speak" : "choose");
  const world = worldOf(chosen?.band ?? "A1");
  const bandList = [...new Set(allTasks.map((t) => t.band).filter((b): b is string => !!b))];
  const quote = useQuery({
    queryKey: ["me", "credits", "quote", chosen?.max_seconds],
    queryFn: () => api.get("/api/v1/me/credits/quote", { query: { seconds: String(chosen?.max_seconds ?? 0) } }) as Promise<Quote>,
    enabled: !!chosen,
  });
  const price = quote.data && quote.data.metering ? quote.data : null;
  const scorableMax = health.data?.scorable_duration_s?.accepted_high ? Number(health.data.scorable_duration_s.accepted_high) : null;
  const reviewing = isTakeReady(recState) && shownPhase !== "choose";

  // Once the server has answered (or failed to), the preparation may start only where recording in the page works.
  useEffect(() => {
    if (health.data || health.isError) setPrepAllowed(recorderRef.current?.canRecordLive() ?? false);
  }, [health.data, health.isError]);

  // The preparation countdown: ticks four times a second; says so at ten seconds and at the end.
  const endsAt = countdown.endsAt;
  const running = countdown.running;
  useEffect(() => {
    if (!running) return;
    const timer = setInterval(() => {
      const left = Math.max(0, Math.ceil((endsAt - Date.now()) / 1000));
      if (left <= 0) {
        clearInterval(timer);
        finishPrep();
        return;
      }
      setCountdown((c) => ({ ...c, left }));
      if (left <= 10 && !warnedRef.current) {
        warnedRef.current = true;
        setPrepMessage("Còn 10 giây chuẩn bị.");
      }
    }, 250);
    return () => clearInterval(timer);
    // finishPrep reads only refs and setters; the countdown restarts only when it starts.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [running, endsAt]);

  function stopPrep(message?: string) {
    setCountdown({ running: false, endsAt: 0, left: prepSeconds });
    recorderRef.current?.setPrep(false);
    if (message) setPrepMessage(message);
  }

  function finishPrep() {
    stopPrep();
    const started = recorderRef.current?.startNow() ?? false;
    setPrepMessage(started ? "Hết giờ chuẩn bị. Đang ghi âm, hãy bắt đầu nói." : "Hết giờ chuẩn bị. Bấm nút ghi âm để bắt đầu nói.");
    if (!started) notify("Hết giờ chuẩn bị. Bấm nút ghi âm để bắt đầu.", "info");
  }

  function startPrep() {
    warnedRef.current = false;
    setCountdown({ running: true, endsAt: Date.now() + prepSeconds * 1000, left: prepSeconds });
    recorderRef.current?.setPrep(true);
    setPrepMessage(`Bắt đầu ${prepSeconds} giây chuẩn bị.`);
  }

  // A recording started by hand, or a file chosen: the countdown has no job left.
  function onRecorderState(state: string) {
    setRecState(state);
    if (state !== "idle" && running) stopPrep();
    if (state !== "idle" && shownPhase === "choose" && chosen) setPhase("speak");
    if (state === "idle") setPrepAllowed(recorderRef.current?.canRecordLive() ?? false);
  }

  // Choosing the prompt already chosen changes nothing. Another prompt throws the take away.
  function choose(task: Task) {
    if (task.task_id === chosenId) return;
    if (chosen) recorderRef.current?.reset();
    if (running) stopPrep("Đã đổi đề, thời gian chuẩn bị bắt đầu lại từ đầu khi bạn bấm.");
    setChosenId(task.task_id);
  }

  function backToTasks() {
    if (recState === "recording") return;
    if (recState === "review" && !window.confirm("Bỏ bản ghi này để chọn đề khác?")) return;
    if (running) stopPrep("Đã quay lại chọn đề.");
    setPhase("choose");
  }

  async function handleSubmit(audio: Blob, name: string) {
    if (!chosen || submit.isPending || submit.isSuccess) return;
    const body = new FormData();
    body.append("task_id", chosen.task_id);
    body.append("audio", audio, name);
    try {
      const d = await submit.mutateAsync(body);
      recorderRef.current?.done();
      notify("Đã nhận bài, đang chuyển sang màn hình theo dõi…", "ok");
      location.href = `/responses/${d.response_id}/progress`;
    } catch (err) {
      if (err instanceof ApiError && err.status === 0) notify("Không kết nối được máy chủ. Bài chưa được gửi đi.", "error", true);
      else notify(`Không nộp được bài: ${err instanceof Error ? err.message : "lỗi không rõ"}`, "error", true);
    }
  }

  const prepVisible = prepAllowed && !["recording", "review", "submitting", "submitted"].includes(recState);
  const chooseSection = (body: ReactNode) => (
    <section className="st-card sb-choose" id="sb-choose" aria-labelledby="task-h" hidden={shownPhase !== "choose"}>
      <div className="st-card-top">
        <h2 id="task-h">Bạn muốn kể điều gì?</h2>
      </div>
      {body}
      <div className="sb-go-row">
        <button type="button" className="sb-go" id="sb-go" disabled={!chosen} onClick={() => setPhase("speak")}>
          Nói về đề này <Icon name="arrow-right" />
        </button>
      </div>
    </section>
  );

  return (
    <div className="st-page sb-page" id="sb-page" data-world={world.info.world} data-phase={shownPhase}>
      <header className="st-hero" aria-labelledby="sb-h">
        <div className="st-hero-copy">
          <p className="st-place">
            <b id="sb-band">{world.band}</b>
            <span id="sb-world">{world.info.name}</span>
          </p>
          <h1 id="sb-h">Mỗi lần cất lời, thêm một lần tự tin.</h1>
          <p className="st-hero-lede">Chọn một đề, kể câu chuyện của bạn.</p>
          <p className="st-meta">
            <span>
              <Icon name="hourglass" /> Chuẩn bị {prepSeconds} giây
            </span>
            <span>
              <Icon name="mic" />{" "}
              <span id="sb-window-text">{chosen ? `Nói ${windowOf(chosen)}` : "Nói theo thời lượng của đề"}</span>
            </span>
          </p>
        </div>
        <div className="st-companion" aria-hidden="true">
          <p className="st-say" id="sb-say">
            {world.info.say}
          </p>
          <img id="sb-mascot" src={mascotOf(world.info.world)} alt="" width={210} height={210} />
        </div>
      </header>

      <nav className="st-steps sb-steps" aria-label="Các bước nộp bài">
        <button
          type="button"
          className={`st-step stepper-step${shownPhase === "choose" ? " is-active" : " is-done"}`}
          id="step-nav-1"
          data-phase-go="choose"
          onClick={backToTasks}
        >
          <span className="st-step-num stepper-badge" id="step-badge-1">
            {shownPhase === "choose" ? "1" : <Icon name="check" />}
          </span>
          <span>Chọn đề</span>
        </button>
        <span id="step-div-1" hidden />
        <div className={`st-step stepper-step${shownPhase === "choose" ? "" : reviewing ? " is-done" : " is-active"}`} id="step-nav-2">
          <span className="st-step-num stepper-badge" id="step-badge-2">
            {reviewing ? <Icon name="check" /> : "2"}
          </span>
          <span>Chuẩn bị &amp; nói</span>
        </div>
        <span id="step-div-2" hidden={!reviewing} className={reviewing ? "is-active" : undefined} />
        <div className={`st-step stepper-step${reviewing ? " is-active" : ""}`} id="step-nav-3">
          <span className="st-step-num stepper-badge" id="step-badge-3">
            3
          </span>
          <span>Nghe lại &amp; nộp</span>
        </div>
      </nav>

      <form id="f" className="sb-stage" data-prep-seconds={prepSeconds}>
        {tasks.isPending || bands.isPending ? (
          chooseSection(
            <div id="task-list" aria-busy="true" aria-live="polite">
              <div className="skeleton skeleton-block" />
            </div>,
          )
        ) : tasks.isError ? (
          chooseSection(
            <div id="task-list">
              <p className="error">Không tải được danh sách đề bài.</p>
            </div>,
          )
        ) : !allTasks.length ? (
          chooseSection(
            <div id="task-list">
              <div className="empty-state">
                <div className="empty-mark" aria-hidden="true">
                  ◇
                </div>
                <h2>Chưa có đề bài nào</h2>
                <p>Trung tâm chưa mở đề đánh giá. Hãy quay lại sau.</p>
              </div>
            </div>,
          )
        ) : (
          <TaskPicker
            key={band ?? ""}
            band={band ?? ""}
            bands={bandList}
            pool={allTasks.filter((t) => t.band === band)}
            pinned={wanted && wanted.band === band && bandChosen === null ? wanted : undefined}
            chosenId={chosenId}
            hidden={shownPhase !== "choose"}
            onBand={setBandChosen}
            onChoose={choose}
            onGo={() => setPhase("speak")}
          />
        )}

        <section className="st-card sb-speak" id="sb-speak" aria-labelledby="rec-h" hidden={shownPhase !== "speak"}>
          <div className="st-card-top">
            <span className="st-kind">
              <Icon name="target" /> Đề của bạn
            </span>
            <button type="button" className="st-link-button" id="sb-change" data-phase-go="choose" onClick={backToTasks}>
              <Icon name="list" /> Đổi đề
            </button>
          </div>
          <h2 id="rec-h" className="visually-hidden">
            Ghi âm, nghe lại, nộp
          </h2>
          <div className="sb-prompt" id="chosen-prompt" aria-live="polite">
            {chosen && (
              <>
                <div className="prompt-header-row">
                  <span className="prompt-band-badge">{chosen.band ? `Đề ${chosen.band}` : chosen.title || "Đề bài"}</span>
                  <span className="prompt-time">{windowOf(chosen)}</span>
                </div>
                <h3 className="prompt-question prompt-text" tabIndex={-1}>
                  {chosen.prompt_text}
                </h3>
                {price && (
                  <p className="muted small" id="price-note">
                    Chấm bài này: <b>{num(price.runs)} lượt</b>, đã gồm AI viết lại bài, chỉ trừ khi có kết quả; bạn còn {num(runsLeft(price))} lượt.{" "}
                    <a href="/credits">Lượt của tôi</a>
                    {price.free_locked && (
                      <>
                        {" "}
                        · <a href="/account#email-card">Xác minh email để nhận lượt miễn phí</a>
                      </>
                    )}
                  </p>
                )}
              </>
            )}
          </div>

          <div className="prep sb-prep" id="prep" data-state={running ? "running" : "ready"} hidden={!prepVisible}>
            <div className="sb-prep-ring" id="prep-ring" aria-hidden="true" style={{ "--p": String(1 - countdown.left / prepSeconds) } as CSSProperties}>
              <span id="prep-left">{countdown.left}</span>
            </div>
            <div className="sb-prep-text">
              <p className="sb-prep-title" id="prep-title">
                {running ? "Đang chuẩn bị câu trả lời..." : "Chuẩn bị câu trả lời (tùy chọn)"}
              </p>
              <p className="sb-prep-sub" id="prep-hint">
                {running ? "Đọc đề, nghĩ ý chính và ví dụ. Hết giờ, máy tự bắt đầu ghi âm." : `${prepSeconds} giây suy nghĩ trước khi nói.`}
              </p>
            </div>
            <div className="sb-prep-actions">
              <button type="button" className="st-link-button" id="prep-start" hidden={running} onClick={startPrep}>
                <Icon name="hourglass" /> Chuẩn bị
              </button>
              <button type="button" className="st-link-button" id="prep-skip" hidden={!running} onClick={finishPrep}>
                <Icon name="mic" /> Nói ngay
              </button>
              <button type="button" className="link-button" id="prep-cancel" hidden={!running} onClick={() => stopPrep("Đã huỷ thời gian chuẩn bị.")}>
                Huỷ
              </button>
            </div>
            <p className="visually-hidden" id="prep-status" role="status" aria-live="polite">
              {prepMessage}
            </p>
          </div>

          <Recorder
            submitLabel="Nộp bài và chấm"
            hint={uploadHint(limits.minDurationS, limits.maxDurationS, limits.maxSizeMib, limits.sampleRateHz)}
            floorSeconds={limits.minDurationS}
            minSeconds={chosen?.min_seconds ?? 20}
            maxSeconds={chosen?.max_seconds ?? 300}
            enabled={health.isError ? false : health.data ? !!health.data.recording_enabled : undefined}
            onSubmit={handleSubmit}
            onChange={onRecorderState}
            onTake={(take) => longTakeNote(take.seconds, scorableMax)}
            controlRef={recorderRef}
          />
        </section>
        <input type="hidden" id="task_id" name="task_id" value={chosen?.task_id ?? ""} />
      </form>
    </div>
  );
}
