import { Companion } from "../Companion";
// The submission screen (D093), after the "Từng bước tự tin" mockup: one thing at a time --
// choose a task, then prepare and speak, then listen back and send. The header shows the
// world of the task's band, as the roadmap does. Recording and upload live in recorder.js
// (shared with the practice screens); this screen owns the steps around it. See SPEC_WEB M2, FR-39.
import { StudentBanner } from "../StudentBanner";
import { useQuery } from "@tanstack/react-query";
import { type CSSProperties, type ReactNode, useEffect, useRef, useState } from "react";
import { api, ApiError } from "../../api/client";
import { notify } from "../../lib/shell";
import { Icon } from "../../ui/Icon";
import { num } from "../billing/model";
import type { RecorderControl } from "../legacy";
import { Recorder } from "../Recorder";
import type { Bands } from "../types";
import { isTakeReady, longTakeNote, openingBand, runsLeft, type Task, uploadHint, windowOf, worldOf } from "./model";
import { useSubmitResponse } from "./useSubmitResponse";
import { TaskPicker } from "./TaskPicker";

function SpeakingPrompt({ text }: { text: string }) {
  // Keep the original wording, including any further questions in the follow-up.
  const split = text.search(/[?.]\s+(?=\p{Lu})/u);
  const question = split < 0 ? text : text.slice(0, split + 1);
  const instruction = split < 0 ? "" : text.slice(split + 1).trimStart();
  return (
    <div className="prompt-text">
      <h2 className="prompt-question" tabIndex={-1} aria-describedby={instruction ? "prompt-instruction" : undefined}>
        {question}
      </h2>
      {instruction && (
        <>
          {" "}
          <p id="prompt-instruction">{instruction}</p>
        </>
      )}
    </div>
  );
}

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

  const locked = ["recording", "submitting", "submitted"].includes(recState);
  const step = shownPhase === "choose" ? 1 : reviewing ? 3 : 2;
  const previousStep = useRef(step);
  useEffect(() => {
    if (previousStep.current === step) return;
    previousStep.current = step;
    const target = document.querySelector<HTMLElement>(step === 1 ? ".task-band-chip.on input" : step === 2 ? ".prompt-question" : "#rec-preview");
    target?.focus({ preventScroll: true });
    if (step === 3 && window.matchMedia("(max-width: 900px)").matches) {
      document.querySelector(".sb-console")?.scrollIntoView({ block: "center" });
    } else {
      document.querySelector(".sb-steps")?.scrollIntoView({ block: "start" });
    }
  }, [step]);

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
    if (locked) return;
    if (recState === "review" && !window.confirm("Bỏ bản ghi này để chọn đề khác?")) return;
    if (reviewing) recorderRef.current?.reset();
    if (running) stopPrep("Đã quay lại chọn đề.");
    setPhase("choose");
  }

  async function handleSubmit(audio: Blob, name: string) {
    if (audio.size > Number(limits.maxSizeMib) * 1024 * 1024) {
      notify(`Tệp vượt quá ${limits.maxSizeMib} MiB. Hãy chọn tệp nhỏ hơn.`, "error", true);
      return;
    }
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
        <h2 id="task-h">Chọn đề bài</h2>
      </div>
      {body}
    </section>
  );

  return (
    <div className="st-page sb-page st-banner-page" id="sb-page" data-world={world.info.world} data-phase={shownPhase}>
      <nav className="sb-steps" aria-label="Các bước nộp bài">
        {["Chọn đề", "Chuẩn bị & nói", "Nghe lại & nộp"].map((label, index) => {
          const number = index + 1;
          const done = step > number;
          const content = (
            <>
              <span className="sb-marker" aria-hidden="true">{done ? <Icon name="check" /> : number}</span>
              <span>{label}</span>
            </>
          );
          const id = `step-nav-${number}`;
          return (
            <div className="sb-milestone" key={id} data-done={done}>
              {index === 0 && done && !locked ? (
                <button id={id} type="button" className="sb-step" onClick={backToTasks}>
                  {content}
                </button>
              ) : (
                <span id={id} className="sb-step" aria-current={step === number ? "step" : undefined}>
                  {content}
                </span>
              )}
            </div>
          );
        })}
      </nav>

      {step === 1 ? (
        <StudentBanner
          world={world}
          prefix="sb"
          title={<>Thử thách nói <span>tiếng Anh</span></>}
          lede={
            world.band.startsWith("A")
              ? "Chọn một chủ đề và nói về những điều quen thuộc."
              : world.band.startsWith("B")
                ? "Chia sẻ trải nghiệm và trình bày suy nghĩ của bạn."
                : "Phân tích chủ đề và bảo vệ quan điểm của bạn."
          }
        >
          <p className="st-meta">
            {prepAllowed && <span><Icon name="hourglass" /> Chuẩn bị {prepSeconds} giây</span>}
            {chosen && <span><Icon name="mic" /> Nói {windowOf(chosen)}</span>}
          </p>
        </StudentBanner>
      ) : (
        <h1 className="sb-session-title">Bài nói của bạn</h1>
      )}

      <form id="f" className="sb-stage" data-prep-seconds={prepSeconds}>
        {tasks.isPending || bands.isPending ? (
          chooseSection(
            <div id="task-list" aria-busy="true" aria-live="polite">
              <div className="skeleton skeleton-block" />
            </div>,
          )
        ) : tasks.isError ? (
          chooseSection(
            <div id="task-list" className="sb-retry" role="alert">
              <p>Không tải được danh sách đề bài.</p>
              <button type="button" className="st-link-button" onClick={() => void tasks.refetch()} disabled={tasks.isFetching}>
                <Icon name="refresh" /> Thử lại
              </button>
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

        <section className="st-card sb-speak" id="sb-speak" aria-label="Ghi âm, nghe lại, nộp" hidden={shownPhase !== "speak"}>
          <div className="sb-scene">
            {shownPhase === "speak" && chosen && (
              <>
                <div className="sb-prompt" id="chosen-prompt" aria-live="polite">
                  <div className="prompt-header-row">
                    <span className="sb-level">{world.band}</span>
                    <span>{world.info.name}</span>
                    {!locked && !running && (
                      <button type="button" className="st-link-button" id="sb-change" onClick={backToTasks}>
                        <Icon name="refresh" /> Đổi đề
                      </button>
                    )}
                  </div>
                  <SpeakingPrompt text={chosen.prompt_text} />
                  {price && (reviewing || (!locked && !running && runsLeft(price) < price.runs)) && (
                    <p className="muted small" id="price-note">
                      {runsLeft(price) < price.runs ? (
                        <>Cần {num(price.runs)} lượt để chấm bài. <a href="/credits">Xem lượt của tôi</a></>
                      ) : (
                        <>Chỉ trừ <b>{num(price.runs)} lượt</b> khi có kết quả, gồm cả bản viết lại của AI.{" "}
                          <a href="/credits">Còn {num(runsLeft(price))} lượt</a>
                        </>
                      )}
                      {price.free_locked && (
                        <>
                          {" "}
                          · <a href="/account#contact">Xác minh email để nhận lượt miễn phí</a>
                        </>
                      )}
                    </p>
                  )}
                </div>
                <Companion prefix="sb" world={world.info.world} say={world.info.say} />
              </>
            )}
          </div>

          <p className="visually-hidden" id="prep-status" role="status">{prepMessage}</p>
          <div className="sb-console">
            <div className="sb-console-title">
              <h2>{reviewing ? "Nghe lại bài nói" : "Câu trả lời của bạn"}</h2>
              {chosen && !reviewing && <span><Icon name="hourglass" /> {windowOf(chosen)}</span>}
            </div>
            <Recorder
              preparation={
                <div className="sb-prep" id="prep" data-state={running ? "running" : "ready"} hidden={!prepVisible}>
                  <button type="button" className="st-link-button" id="prep-start" hidden={running} onClick={startPrep}>
                    <Icon name="hourglass" /> Ghi âm sau {prepSeconds} giây
                  </button>
                  <div className="sb-countdown" hidden={!running}>
                    <div className="sb-prep-ring" aria-hidden="true" style={{ "--p": String(1 - countdown.left / prepSeconds) } as CSSProperties}>
                      <span id="prep-left">{countdown.left}</span>
                    </div>
                    <p>Hết giờ sẽ tự động ghi âm.</p>
                    <div className="sb-prep-actions">
                      <button type="button" className="st-link-button" id="prep-skip" onClick={finishPrep}>
                        <Icon name="mic" /> Nói ngay
                      </button>
                      <button type="button" className="link-button" id="prep-cancel" onClick={() => stopPrep("Đã huỷ thời gian chuẩn bị.")}>
                        Huỷ
                      </button>
                    </div>
                  </div>
                </div>
              }
              submitLabel="Nộp bài và chấm"
              hint={uploadHint(limits.minDurationS, limits.maxDurationS, limits.maxSizeMib)}
              floorSeconds={limits.minDurationS}
              minSeconds={chosen?.min_seconds ?? 20}
              maxSeconds={chosen?.max_seconds ?? 300}
              enabled={health.isError ? false : health.data ? !!health.data.recording_enabled : undefined}
              onSubmit={handleSubmit}
              onChange={onRecorderState}
              onTake={(take) => longTakeNote(take.seconds, scorableMax)}
              controlRef={recorderRef}
            />
          </div>
        </section>
        <input type="hidden" id="task_id" name="task_id" value={chosen?.task_id ?? ""} />
      </form>
    </div>
  );
}
