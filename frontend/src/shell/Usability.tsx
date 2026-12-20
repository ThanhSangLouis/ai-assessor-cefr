// The usability test inside SpeakUp (SCRUM-209, TC2.7): the task panel every page shows
// while this browser takes part. It says one goal at a time, where to look underneath;
// the server sees a task done in the product's own data, so the panel only asks it, on
// each page and every few seconds, what to show. The start page is public/Usability.tsx.
import { Fragment, useEffect, useLayoutEffect, useRef, useState } from "react";
import { screenGuide, type Guide } from "./usabilityGuide";
import { Icon } from "../ui/Icon";

export const USABILITY_API = "/api/v1/usability";
const POLL_MS = 5000;
// The ten items of the SUS (Brooke, 1996), in plain words; the order and the
// positive/negative wording must stay, the score depends on them.
const SUS = [
  "Tôi muốn dùng SpeakUp thường xuyên.",
  "SpeakUp rắc rối hơn mức cần thiết.",
  "SpeakUp dễ dùng.",
  "Tôi cần người khác chỉ mới dùng được.",
  "Các phần của SpeakUp ăn khớp với nhau.",
  "Có nhiều chỗ làm tôi bối rối vì không giống nhau.",
  "Người mới sẽ biết dùng rất nhanh.",
  "Dùng SpeakUp thấy rườm rà, vướng víu.",
  "Tôi thấy tự tin khi dùng SpeakUp.",
  "Tôi phải học nhiều thứ mới dùng được.",
];

interface Answer {
  ok: boolean;
  status: number;
  data: Record<string, unknown>;
}

/** One call to the usability API; offline, it answers "not ok" and the panel asks again later. */
export async function usabilityCall(path: string, body?: unknown): Promise<Answer> {
  let r: Response;
  try {
    r = await fetch(USABILITY_API + path, {
      method: body === undefined ? "GET" : "POST",
      headers: body === undefined ? {} : { "Content-Type": "application/json" },
      body: body === undefined ? undefined : JSON.stringify(body),
      credentials: "same-origin",
    });
  } catch {
    return { ok: false, status: 0, data: { detail: "Mất kết nối, thử lại sau." } };
  }
  const data = (await r.json().catch(() => ({}))) as Record<string, unknown>;
  return { ok: r.ok, status: r.status, data };
}

interface State {
  state: string;
  code?: string;
  done: number;
  total: number;
  task?: { key: string; goal: string; hint: string; href: string } | null;
  last?: { key: string; noted?: boolean; outcome?: string } | null;
}

const folded = () => sessionStorage.getItem("ut-collapsed") === "1";

/** Open the screen of a task once, when it first shows: the participant lands where it is done. */
function openTask(task: State["task"]) {
  if (!task || sessionStorage.getItem("ut-opened") === task.key) return;
  sessionStorage.setItem("ut-opened", task.key);
  const path = (p: string) => p.replace(/\/+$/, "") || "/";
  if (path(location.pathname) !== path(task.href)) location.assign(task.href);
}

const pagePath = () => location.pathname.replace(/\/+$/, "") || "/";

function useGuide(enabled: boolean) {
  const [guide, setGuide] = useState<(Guide & { element?: HTMLElement }) | null>(null);
  useEffect(() => {
    const main = document.getElementById("main");
    if (!enabled || !main) return;
    const update = () => {
      const next = screenGuide(pagePath());
      // The form can arrive after its route, and a retry may replace its nodes.
      const element = next?.target
        ? Array.from(main.querySelectorAll<HTMLElement>(next.target)).find((node) => node.getClientRects().length)
        : undefined;
      setGuide((prev) => {
        if (!next) return null;
        if (prev?.goal === next.goal && prev.hint === next.hint && prev.element === element && prev.quiet === next.quiet && prev.recording === next.recording) return prev;
        return { ...next, element };
      });
    };
    const observer = new MutationObserver(update);
    observer.observe(main, {
      subtree: true, childList: true, attributes: true,
      attributeFilter: ["data-kind", "data-state", "data-phase", "aria-current", "aria-pressed", "disabled", "hidden"],
    });
    update();
    return () => observer.disconnect();
  }, [enabled]);
  return enabled ? guide : null;
}

// The recorder button also contains a caption. Ring only the round microphone.
function spotAnchor(target: HTMLElement) {
  const mic = target.querySelector<HTMLElement>(".rec-dot");
  return mic && mic.offsetWidth >= 60 ? mic : target;
}

// Cut a rounded opening in the backdrop. The actual control stays in place
// and receives pointer events through the opening, even inside a stacking context.
function Spotlight({ target, dismiss }: { target: HTMLElement; dismiss: () => void }) {
  const shade = useRef<HTMLDivElement>(null);
  const ring = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const backdrop = shade.current;
    const outline = ring.current;
    if (!backdrop || !outline) return;
    const anchor = spotAnchor(target);
    const padding = anchor === target ? 7 : 13;
    let frame = 0;
    const place = () => {
      const rect = anchor.getBoundingClientRect();
      const x = rect.left - padding;
      const y = rect.top - padding;
      const w = rect.width + padding * 2;
      const h = rect.height + padding * 2;
      const corner = getComputedStyle(anchor).borderTopLeftRadius;
      const radius = corner.endsWith("%") ? Math.min(w, h) / 2 : parseFloat(corner) + padding;
      const r = Math.min(w / 2, h / 2, Math.max(16, radius));
      const arc = `A${r} ${r} 0 0 1`;
      const hole = [
        `M${x + r} ${y} H${x + w - r} ${arc} ${x + w} ${y + r}`,
        `V${y + h - r} ${arc} ${x + w - r} ${y + h}`,
        `H${x + r} ${arc} ${x} ${y + h - r} V${y + r} ${arc} ${x + r} ${y} Z`,
      ].join(" ");
      backdrop.style.clipPath = `path(evenodd, "M0 0H${innerWidth}V${innerHeight}H0Z ${hole}")`;
      Object.assign(outline.style, {
        left: `${x}px`, top: `${y}px`, width: `${w}px`, height: `${h}px`, borderRadius: `${r}px`,
      });
    };
    const schedule = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(place);
    };
    const escape = (event: KeyboardEvent) => {
      if (event.key === "Escape") dismiss();
    };
    target.setAttribute("data-ut-highlight", "true");
    place();
    const observer = new ResizeObserver(schedule);
    observer.observe(anchor);
    observer.observe(document.body);
    window.addEventListener("scroll", schedule, true);
    window.addEventListener("resize", schedule);
    document.addEventListener("keydown", escape);
    target.addEventListener("click", dismiss, true);
    target.addEventListener("input", dismiss);
    return () => {
      observer.disconnect();
      cancelAnimationFrame(frame);
      window.removeEventListener("scroll", schedule, true);
      window.removeEventListener("resize", schedule);
      document.removeEventListener("keydown", escape);
      target.removeEventListener("click", dismiss, true);
      target.removeEventListener("input", dismiss);
      target.removeAttribute("data-ut-highlight");
    };
  }, [target, dismiss]);
  return (
    <>
      <div className="ut-spot-shade" ref={shade} aria-hidden="true" onClick={dismiss} />
      <div className="ut-spot-ring" ref={ring} aria-hidden="true" />
    </>
  );
}

// Keep manual placement unless it would cover the highlighted control.
function usePlacement(panel: React.RefObject<HTMLElement | null>, el: HTMLElement | undefined, highlight: boolean) {
  const [preferred, setPreferred] = useState<boolean | null>(null);
  const auth = pagePath() === "/signup" || pagePath() === "/login";
  const [automatic, setAutomatic] = useState(auth);
  const atTop = highlight ? automatic : preferred ?? automatic;

  useEffect(() => {
    const card = panel.current;
    if (!card || !el) return;
    const anchor = highlight ? spotAnchor(el) : el;
    const reveal = () => {
      const rect = anchor.getBoundingClientRect();
      if (rect.bottom > window.innerHeight - 80 || rect.top < 80) {
        anchor.scrollIntoView({ block: "center", inline: "nearest", behavior: "instant" });
      }
    };
    const place = () => {
      const box = card.getBoundingClientRect();
      const rect = anchor.getBoundingClientRect();
      if (rect.left > box.right + 16 || rect.right < box.left - 16) {
        card.style.removeProperty("--ut-room");
        setAutomatic(preferred ?? auth);
        return;
      }
      if (highlight) {
        const above = rect.top - 40;
        const below = window.innerHeight - rect.bottom - 40;
        const fits = (preferred ?? auth) ? above : below;
        const top = fits >= card.scrollHeight + 2 ? preferred ?? auth : above > below;
        card.style.setProperty("--ut-room", `${Math.max(80, top ? above : below)}px`);
        setAutomatic(top);
        return;
      }
      const mobile = window.innerWidth < 768;
      const bottomGap = mobile && document.body.classList.contains("has-sidebar") ? 76 : 18;
      const topGap = mobile || auth ? 64 : 18;
      const clearAbove = rect.top - topGap;
      const clearBelow = window.innerHeight - bottomGap - rect.bottom;
      const size = box.height + 15;
      setAutomatic(auth ? clearAbove >= size || clearAbove > clearBelow : clearBelow < size && clearAbove > clearBelow);
    };
    const resize = () => {
      if (highlight) reveal();
      place();
    };
    resize();
    const observer = new ResizeObserver(place);
    observer.observe(card);
    observer.observe(anchor);
    window.addEventListener("resize", resize);
    if (highlight) window.addEventListener("scroll", place, true);
    return () => {
      observer.disconnect();
      card.style.removeProperty("--ut-room");
      window.removeEventListener("resize", resize);
      window.removeEventListener("scroll", place, true);
    };
  }, [auth, panel, el, highlight, preferred]);
  return { position: `${auth ? "ut-auth" : ""} ${atTop ? "ut-top" : ""}`, atTop, setAtTop: setPreferred };
}

// Do not prompt students to skip while they are speaking or waiting for
// automatic completion. Keep an escape route if processing stalls.
function DelayedSkip({ skip }: { skip: () => void }) {
  const [ready, setReady] = useState(false);
  useEffect(() => {
    const timer = window.setTimeout(() => setReady(true), 30000);
    return () => window.clearTimeout(timer);
  }, []);
  return ready ? <button type="button" className="ut-btn ut-btn-soft" onClick={skip}>Bỏ qua</button> : null;
}

function Instruction({ text }: { text: string }) {
  return (
    <p className="ut-instruction">
      {text.split(/(“[^”]+”)/).map((part, i) => part.startsWith("“")
        ? <strong key={i}>{part.slice(1, -1)}</strong>
        : <Fragment key={i}>{part}</Fragment>)}
    </p>
  );
}

function ClassCode({ code }: { code: string }) {
  const [status, setStatus] = useState("");
  const value = useRef<HTMLElement>(null);
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(code);
      setStatus("Đã sao chép");
    } catch {
      if (value.current) window.getSelection()?.selectAllChildren(value.current);
      setStatus("Sao chép thủ công");
    }
  };
  return (
    <div className="ut-code">
      <span>Mã lớp</span>
      <strong ref={value}>{code}</strong>
      <button type="button" onClick={() => void copy()} aria-live="polite">
        <Icon name={status === "Đã sao chép" ? "check" : "copy"} />{status || "Sao chép"}
      </button>
    </div>
  );
}

export function UsabilityPanel() {
  const [state, setState] = useState<State | null>(null);
  const [hintFor, setHintFor] = useState<string | null>(null);
  const [gone, setGone] = useState(false);
  const [collapsed, setCollapsed] = useState(folded);
  // The task just closed, waiting for an optional note, and whether it was given up.
  const [ask, setAsk] = useState<{ key: string; skipped: boolean } | null>(null);
  const [sus, setSus] = useState(false);
  const [answers, setAnswers] = useState<(number | undefined)[]>(() => SUS.map(() => undefined));
  const [comment, setComment] = useState("");
  const busy = useRef(false);
  const noting = useRef(false); // a note is asked: the next task's page waits for it
  // Kept across pages: a task closed by opening a page still asks for its note there.
  const lastKey = useRef<string | null>(sessionStorage.getItem("ut-last"));
  const [draft, setDraft] = useState("");
  const [error, setError] = useState("");

  const take = (data: State) => {
    const key = data.task ? data.task.key : data.state;
    const prev = lastKey.current;
    const asks = !!prev && key !== prev && !!data.last && !data.last.noted && data.last.key === prev;
    if (asks) {
      setCollapsed(false);
      noting.current = true;
      setAsk({ key: data.last!.key, skipped: data.last!.outcome === "skipped" });
    } else if (!noting.current && data.state === "task") openTask(data.task);
    if (key !== prev) {
      setHintFor(null);
      // A new goal is shown even if the panel was folded out of the way.
      if (prev) {
        setCollapsed(false);
        sessionStorage.setItem("ut-collapsed", "0");
      }
    }
    lastKey.current = key;
    sessionStorage.setItem("ut-last", key);
    setState(data);
  };

  const refresh = async () => {
    if (busy.current || noting.current) return;
    const { ok, status, data } = await usabilityCall("/me?path=" + encodeURIComponent(location.pathname));
    if (!ok) {
      if (status === 404) setGone(true);
      return;
    }
    take(data as unknown as State);
  };

  const asking = ask !== null;
  useEffect(() => {
    const first = window.setTimeout(() => void refresh(), 0);
    const timer = window.setInterval(() => {
      if (document.visibilityState === "visible" && !asking) void refresh();
    }, POLL_MS);
    return () => {
      window.clearTimeout(first);
      window.clearInterval(timer);
    };
    // refresh reads refs and setters only; the poll restarts when a note is asked.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [asking]);

  const task = state?.task;
  const path = pagePath();
  const here = !!task && (path === task.href ||
    (task.key === "S7" && path.startsWith("/practice/lessons/")) ||
    (task.key === "S3" && path.startsWith("/responses/")));
  const guide = useGuide(!gone && !asking && here && state?.state === "task");
  const showHint = !!guide && hintFor === guide.goal && !collapsed && !guide.quiet;

  const panel = useRef<HTMLElement>(null);

  const { position, atTop, setAtTop } = usePlacement(panel, collapsed ? undefined : guide?.element, showHint);

  if (gone || !state) return null;

  const act = async (name: string) => {
    if (busy.current) return;
    busy.current = true;
    setError("");
    try {
      if (name === "fold") {
        setHintFor(null);
        sessionStorage.setItem("ut-collapsed", collapsed ? "0" : "1");
        setCollapsed(!collapsed);
      } else if (name === "skip") {
        if (!window.confirm("Bỏ qua bước này và chuyển sang bước tiếp theo? Bước này sẽ được ghi là chưa hoàn thành.")) return;
        const { ok, data } = await usabilityCall("/me/skip", {});
        if (ok) take(data as unknown as State);
        else setError("Chưa bỏ qua được. Vui lòng thử lại.");
      } else if (name === "note") {
        const text = draft.trim();
        if (text && ask) {
          const result = await usabilityCall("/me/note", { key: ask.key, note: text });
          if (!result.ok) {
            setError("Chưa lưu được góp ý. Bạn hãy thử gửi lại.");
            return;
          }
        }
        setDraft("");
        setAsk(null);
        noting.current = false;
        openTask(state.task);
      } else if (name === "leave") {
        if (state.state !== "thanks" && !window.confirm("Dừng tham gia thực nghiệm?")) return;
        const result = await usabilityCall("/me/leave", {});
        if (!result.ok) {
          setError("Chưa dừng được phiên. Vui lòng thử lại.");
          return;
        }
        setGone(true);
      }
    } finally {
      busy.current = false;
    }
  };

  const count = state.total + 1;
  const current = Math.min(count, Math.max(1, state.done + (ask ? 0 : 1)));
  const progress = `Bước ${current}/${count}`;
  if (collapsed) {
    return (
      <aside className={`ut-panel is-folded ${position}`} aria-label="Việc thực nghiệm" aria-live="polite">
        <button type="button" className="ut-pill" aria-expanded="false" aria-label="Mở khung việc" onClick={() => void act("fold")}>
          {progress}
          <Icon name="chevron-down" className="icon ut-up" />
        </button>
      </aside>
    );
  }

  let body: React.ReactNode = null;
  let actions: React.ReactNode = null;
  if (ask) {
    body = (
      <>
        <p className={ask.skipped ? "ut-goal" : "ut-done"}>
          {!ask.skipped && <Icon name="check-circle" />}
          {ask.skipped ? "Đã bỏ qua." : `Hoàn thành bước ${current}`}
        </p>
        <label className="ut-label" htmlFor="ut-note">
          {ask.skipped ? "Vì sao? (không bắt buộc)" : "Có chỗ nào khó? (không bắt buộc)"}
        </label>
        <textarea placeholder="Để trống nếu không có góp ý." value={draft} onChange={(e) => setDraft(e.target.value)} id="ut-note" rows={2} maxLength={500} />
      </>
    );
    actions = (
      <>
        <button type="button" className="ut-btn" onClick={() => void act("note")}>
          {draft.trim() ? "Gửi" : "Làm tiếp"} <Icon name="arrow-right" />
        </button>
      </>
    );
  } else if (state.state === "google") {
    // Signed in without Google: the test counts only Google accounts (one person, one account).
    body = <p className="ut-goal">Thực nghiệm chỉ nhận tài khoản Google. Liên kết Google để làm tiếp.</p>;
    actions = (
      <a className="ut-btn" href="/auth/google/start?mode=link">
        Liên kết Google <Icon name="arrow-right" />
      </a>
    );
  } else if (state.state === "sign_in") {
    body = <p className="ut-goal">Đăng nhập lại tài khoản bạn đã tạo để làm tiếp.</p>;
  } else if (state.state === "wrong_role") {
    body = (
      <p className="ut-goal">Thực nghiệm chỉ dành cho tài khoản học viên. Đăng xuất rồi đăng nhập tài khoản học viên để làm tiếp.</p>
    );
  } else if (state.state === "sus") {
    body = <div>
      <p className="ut-goal">Bước cuối · Đánh giá SpeakUp</p>
      <Instruction text="Bấm “Mở phiếu”, trả lời 2 phần, mỗi phần 5 câu, rồi bấm “Gửi đánh giá”." />
    </div>;
    actions = (
      <button type="button" className="ut-btn" onClick={() => setSus(true)}>
        Mở phiếu <Icon name="arrow-right" />
      </button>
    );
  } else if (state.state === "thanks") {
    body = <div>
      <p className="ut-done"><Icon name="check-circle" />Đã gửi đánh giá</p>
      <p className="ut-instruction">Cảm ơn bạn đã tham gia! Bạn có thể đóng trang.</p>
    </div>;
    actions = (
      <button type="button" className="ut-btn ut-btn-soft" onClick={() => void act("leave")}>
        Đóng
      </button>
    );
  } else if (task) {
    const join = task.key === "S2";
    const code = join ? /^Mã lớp: ([A-Za-z0-9_-]+)\./.exec(task.hint)?.[1] : undefined;
    const goal = guide?.goal ?? (join ? "Tham gia lớp học" : task.key === "S7" ? "Học một bài trong lộ trình" : task.goal);
    body = (
      <div className="ut-copy">
        <p className="ut-goal">
          {goal === "Tạo tài khoản bằng Google" ? <>Tạo tài khoản <em>bằng Google</em></> : goal}
        </p>
        {code && <ClassCode code={code} key={code} />}
        {join && !code ? <Instruction text={task.hint} /> : guide?.hint && <Instruction text={guide.hint} />}
      </div>
    );
    actions = (
      <>
        {guide?.element && !guide.quiet && (
          <button type="button" className="ut-btn ut-help" aria-expanded={showHint} onClick={() => setHintFor(showHint ? null : guide.goal)}>
            <Icon name="info" />{showHint ? "Tắt đánh dấu" : "Chỉ vị trí"}
          </button>
        )}
        {!here && (
          <a className="ut-btn" href={task.href}>
            Mở màn hình <Icon name="arrow-right" />
          </a>
        )}
        {state.code && !guide?.recording && (guide?.quiet ? (
          <DelayedSkip key={guide.goal} skip={() => void act("skip")} />
        ) : (
          <button type="button" className="ut-btn ut-btn-soft" onClick={() => void act("skip")}>
            Bỏ qua
          </button>
        ))}
      </>
    );
  }

  return (
    <>
      {showHint && guide.element && <Spotlight target={guide.element} dismiss={() => setHintFor(null)} />}
      <aside ref={panel} className={`ut-panel ut-card-panel ${position}`} aria-label="Việc thực nghiệm" aria-live="polite">
        <div className="ut-head">
          <div className="ut-tag">
            <span><Icon name="clipboard" /> Thực nghiệm · {progress}</span>
            <div className="ut-meter" aria-hidden="true">
              {Array.from({ length: count }, (_, i) => <i key={i} data-active={i < current} />)}
            </div>
          </div>
          <button type="button" className="ut-icon ut-move" onClick={() => setAtTop(!atTop)}
            title={atTop ? "Chuyển xuống dưới" : "Chuyển lên trên"}
            aria-label={atTop ? "Chuyển xuống dưới" : "Chuyển lên trên"}>
            <Icon name="arrow-right" />
          </button>
          {state.state !== "thanks" && (
            <button type="button" className="ut-stop" aria-label="Dừng thực nghiệm" title="Dừng thực nghiệm" onClick={() => void act("leave")}>
              {guide?.quiet ? "Thoát" : "Dừng"}
            </button>
          )}
          <button type="button" className="ut-icon" aria-expanded="true" aria-label="Thu nhỏ khung việc" onClick={() => void act("fold")}>
            <Icon name="chevron-down" />
          </button>
        </div>
        <div className="ut-body">
          {body}
          {error && <p role="alert" className="ut-feedback">{error}</p>}
          {actions && <div className="ut-actions">{actions}</div>}
        </div>
      </aside>
      {sus && (
        <SusSheet
          answers={answers}
          setAnswers={setAnswers}
          comment={comment}
          setComment={setComment}
          onClose={() => setSus(false)}
          onSent={(data) => {
            setSus(false);
            take(data);
          }}
        />
      )}
    </>
  );
}

const PAGE_SIZE = 5;
const SCALE = ["Rất không đồng ý", "Không đồng ý", "Trung lập", "Đồng ý", "Rất đồng ý"];

/** Keep the original SUS indices in both groups, including after a revision. */
function SusSheet({ onClose, onSent, answers, setAnswers, comment, setComment }: {
  onClose: () => void;
  onSent: (s: State) => void;
  answers: (number | undefined)[];
  setAnswers: React.Dispatch<React.SetStateAction<(number | undefined)[]>>;
  comment: string;
  setComment: (text: string) => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const content = useRef<HTMLFormElement>(null);
  const [start, setStart] = useState(() => answers.slice(0, PAGE_SIZE).includes(undefined) ? 0 : PAGE_SIZE);
  const [sending, setSending] = useState(false);
  const [msg, setMsg] = useState("");
  const [missing, setMissing] = useState<number | null>(null);
  const end = Math.min(start + PAGE_SIZE, SUS.length);
  const last = end === SUS.length;
  const count = answers.filter((a) => a !== undefined).length;

  useEffect(() => {
    dialog.current?.showModal();
  }, []);

  useEffect(() => {
    content.current?.scrollTo(0, 0);
    content.current?.focus({ preventScroll: true });
  }, [start]);

  const changePage = (next: number) => {
    setMissing(null);
    setMsg("");
    setStart(next);
  };

  const submit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (sending) return;
    const first = answers.slice(0, end).findIndex((a) => a === undefined);
    if (first !== -1) {
      setMissing(first);
      const input = dialog.current?.querySelector<HTMLInputElement>(`input[name="q${first}"]`);
      input?.closest("li")?.scrollIntoView({ block: "center" });
      input?.focus({ preventScroll: true });
      return;
    }
    if (!last) {
      changePage(end);
      return;
    }
    setSending(true);
    setMsg("");
    const { ok, data } = await usabilityCall("/me/sus", { answers, hardest: comment });
    setSending(false);
    if (!ok) {
      setMsg(typeof data.detail === "string" ? data.detail : "Chưa gửi được, thử lại.");
      return;
    }
    onSent(data as unknown as State);
  };
  return (
    <dialog ref={dialog} className="ut-sus" aria-labelledby="ut-sus-title" onClose={onClose}
      onCancel={(e) => { if (sending) e.preventDefault(); }}>
      <form id="ut-sus-form" onSubmit={(e) => void submit(e)} ref={content} tabIndex={-1}
        aria-label={`Câu ${start + 1} đến ${end} trên ${SUS.length}`}>
        <div className="ut-sus-content">
          <div className="ut-sus-brand">
            <img src="/static/art/speakup_logo.svg" alt="SpeakUp" width={122} />
            <h2 id="ut-sus-title">Bạn thấy SpeakUp thế nào?</h2>
            <button type="button" disabled={sending} onClick={() => dialog.current?.close()}>Để sau</button>
          </div>
          <div className="ut-sus-key">
            <div className="ut-sus-progress">
              <strong>Phần {start / PAGE_SIZE + 1}/{Math.ceil(SUS.length / PAGE_SIZE)}</strong>
              <progress aria-label="Số câu đã trả lời" value={count} max={SUS.length} />
              <span aria-live="polite">{count}/{SUS.length} câu</span>
            </div>
            <div className="ut-sus-legend" aria-hidden="true">
              {SCALE.map((text) => <span key={text}>{text}</span>)}
            </div>
          </div>
          <ol start={start + 1}>
            {SUS.slice(start, end).map((q, index) => {
              const i = start + index;
              return (
                <li key={q} className="ut-sus-row" data-missing={missing === i}>
                  <span id={`ut-q${i}`}>{i + 1}. {q}</span>
                  {missing === i && <p className="ut-feedback" role="alert">Bạn hãy chọn một mức cho câu này.</p>}
                  <div className="ut-scale" role="radiogroup" aria-labelledby={`ut-q${i}`}
                    aria-required="true" aria-invalid={missing === i}>
                    {SCALE.map((text, j) => (
                      <label key={text}>
                        <input
                          type="radio"
                          name={`q${i}`}
                          value={j + 1}
                          aria-label={`${j + 1} · ${text}`}
                          checked={answers[i] === j + 1}
                          disabled={sending}
                          onChange={() => {
                            if (missing === i) setMissing(null);
                            setMsg("");
                            setAnswers((all) => all.map((a, k) => (k === i ? j + 1 : a)));
                          }}
                        />
                        <span>{j + 1}</span>
                      </label>
                    ))}
                  </div>
                </li>
              );
            })}
          </ol>
          {last && (
            <div className="ut-sus-note">
              <label htmlFor="ut-comment">Góp ý thêm <span>(không bắt buộc)</span></label>
              <textarea id="ut-comment" rows={2} maxLength={500} disabled={sending}
                placeholder="Bạn muốn SpeakUp cải thiện điều gì nhất?"
                value={comment} onChange={(e) => setComment(e.target.value)} />
            </div>
          )}
        </div>
        <div className="ut-sus-footer">
          <p className="ut-feedback" id="ut-sus-msg" role="status">{msg}</p>
          <div className="ut-actions">
            {start > 0 && (
              <button type="button" className="secondary" disabled={sending} onClick={() => changePage(start - PAGE_SIZE)}>
                Quay lại
              </button>
            )}
            <button type="submit" disabled={sending}>
              {sending ? "Đang gửi…" : last ? "Gửi đánh giá" : "Tiếp tục"}
              {!last && <Icon name="arrow-right" />}
            </button>
          </div>
        </div>
      </form>
    </dialog>
  );
}
