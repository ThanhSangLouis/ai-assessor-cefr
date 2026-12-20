// The usability test inside SpeakUp (SCRUM-209, TC2.7): the task panel every page shows
// while this browser takes part. It says one goal at a time, where to look underneath;
// the server sees a task done in the product's own data, so the panel only asks it, on
// each page and every few seconds, what to show. The start page is public/Usability.tsx.
import { useEffect, useRef, useState } from "react";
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

export function UsabilityPanel() {
  const [state, setState] = useState<State | null>(null);
  const [gone, setGone] = useState(false);
  const [collapsed, setCollapsed] = useState(folded);
  // The task just closed, waiting for an optional note, and whether it was given up.
  const [ask, setAsk] = useState<{ key: string; skipped: boolean } | null>(null);
  const [sus, setSus] = useState(false);
  const busy = useRef(false);
  const noting = useRef(false); // a note is asked: the next task's page waits for it
  // Kept across pages: a task closed by opening a page still asks for its note there.
  const lastKey = useRef<string | null>(sessionStorage.getItem("ut-last"));
  const box = useRef<HTMLElement>(null);
  const note = useRef<HTMLTextAreaElement>(null);

  const take = (data: State) => {
    const key = data.task ? data.task.key : data.state;
    const prev = lastKey.current;
    const asks = !!prev && key !== prev && !!data.last && !data.last.noted && data.last.key === prev;
    if (asks) {
      noting.current = true;
      setAsk({ key: data.last!.key, skipped: data.last!.outcome === "skipped" });
    } else if (!noting.current && data.state === "task") openTask(data.task);
    if (key !== prev) {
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
    if (busy.current) return;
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

  // Keep the end of the page reachable: the page gets room below for the panel. On the
  // sign-in pages the room goes inside the form's column, so their full-height layout
  // grows as one piece instead of showing a blank band under it.
  useEffect(() => {
    const target = document.querySelector<HTMLElement>(".auth-figma-right") ?? document.body;
    target.style.paddingBottom = gone || !box.current ? "" : `${box.current.offsetHeight + 24}px`;
  });

  if (gone || !state) return null;

  const act = async (name: string) => {
    if (busy.current) return;
    busy.current = true;
    try {
      if (name === "fold") {
        sessionStorage.setItem("ut-collapsed", collapsed ? "0" : "1");
        setCollapsed(!collapsed);
      } else if (name === "skip") {
        if (!window.confirm("Bỏ qua việc này?")) return;
        const { ok, data } = await usabilityCall("/me/skip", {});
        if (ok) take(data as unknown as State);
      } else if (name === "note" || name === "nonote") {
        const text = name === "note" ? (note.current?.value.trim() ?? "") : "";
        if (text && ask) await usabilityCall("/me/note", { key: ask.key, note: text });
        setAsk(null);
        noting.current = false;
        openTask(state.task);
      } else if (name === "leave") {
        if (state.state !== "thanks" && !window.confirm("Dừng tham gia thực nghiệm?")) return;
        await usabilityCall("/me/leave", {});
        setGone(true);
      }
    } finally {
      busy.current = false;
    }
  };

  const progress =
    state.state === "task" && state.task && state.code
      ? `Việc ${state.done + 1}/${state.total}`
      : state.state === "task" && state.task
        ? "Việc 1"
        : "Thực nghiệm";

  if (collapsed) {
    return (
      <aside ref={box} className="ut-panel is-folded" aria-label="Việc thực nghiệm" aria-live="polite">
        <button type="button" className="ut-pill" aria-expanded="false" aria-label="Mở khung việc" onClick={() => void act("fold")}>
          {progress}
          <Icon name="chevron-down" className="icon ut-up" />
        </button>
      </aside>
    );
  }

  let body: React.ReactNode = null;
  let actions: React.ReactNode = null;
  const task = state.task;
  if (ask) {
    body = (
      <>
        <p className={ask.skipped ? "ut-goal" : "ut-done"}>
          {!ask.skipped && <Icon name="check-circle" />}
          {ask.skipped ? "Đã bỏ qua." : "Xong."}
        </p>
        <label className="ut-label" htmlFor="ut-note">
          {ask.skipped ? "Vì sao? (không bắt buộc)" : "Có chỗ nào khó? (không bắt buộc)"}
        </label>
        <textarea ref={note} id="ut-note" rows={2} maxLength={500}></textarea>
      </>
    );
    actions = (
      <>
        <button type="button" className="ut-btn" onClick={() => void act("note")}>
          Gửi
        </button>
        <button type="button" className="ut-btn ut-btn-soft" onClick={() => void act("nonote")}>
          Làm tiếp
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
    body = <p className="ut-goal">Xong các việc. Còn một phiếu 10 câu.</p>;
    actions = (
      <button type="button" className="ut-btn" onClick={() => setSus(true)}>
        Mở phiếu <Icon name="arrow-right" />
      </button>
    );
  } else if (state.state === "thanks") {
    body = <p className="ut-goal">Cảm ơn bạn đã tham gia!</p>;
    actions = (
      <button type="button" className="ut-btn ut-btn-soft" onClick={() => void act("leave")}>
        Đóng
      </button>
    );
  } else if (task) {
    body = (
      <>
        <p className="ut-goal">{task.goal}</p>
        <p className="ut-hint">{task.hint}</p>
      </>
    );
    // One click to the screen of the task; hidden once the participant is on it.
    const here = location.pathname.replace(/\/+$/, "") === task.href.replace(/\/+$/, "");
    actions = (
      <>
        {!here && (
          <a className="ut-btn" href={task.href}>
            Mở màn hình <Icon name="arrow-right" />
          </a>
        )}
        {state.code && (
          <button type="button" className="ut-btn ut-btn-soft" onClick={() => void act("skip")}>
            Bỏ qua
          </button>
        )}
      </>
    );
  }

  return (
    <>
      <aside ref={box} className="ut-panel" aria-label="Việc thực nghiệm" aria-live="polite">
        <div className="ut-head">
          <span className="ut-tag">{progress}</span>
          {state.state !== "thanks" && (
            <button type="button" className="ut-stop" onClick={() => void act("leave")}>
              Dừng
            </button>
          )}
          <button type="button" className="ut-icon" aria-expanded="true" aria-label="Thu nhỏ khung việc" onClick={() => void act("fold")}>
            <Icon name="chevron-down" />
          </button>
        </div>
        <div className="ut-body">
          {body}
          {actions && <div className="ut-actions">{actions}</div>}
        </div>
      </aside>
      {sus && (
        <SusSheet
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

/** The ten-question SUS form, a modal sheet: one tap per row, one optional comment. */
function SusSheet({ onClose, onSent }: { onClose: () => void; onSent: (s: State) => void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [answers, setAnswers] = useState<(number | undefined)[]>(() => SUS.map(() => undefined));
  const [comment, setComment] = useState("");
  const [msg, setMsg] = useState("");
  const left = answers.filter((a) => a === undefined).length;
  useEffect(() => {
    dialog.current?.showModal();
  }, []);
  const submit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (left) {
      setMsg(`Còn ${left} câu chưa chọn.`);
      return;
    }
    const { ok, data } = await usabilityCall("/me/sus", { answers, hardest: comment });
    if (!ok) {
      setMsg(typeof data.detail === "string" ? data.detail : "Chưa gửi được, thử lại.");
      return;
    }
    onSent(data as unknown as State);
  };
  return (
    <dialog ref={dialog} className="ut-sus" aria-labelledby="ut-sus-title" onClose={onClose}>
      <form method="dialog" id="ut-sus-form" onSubmit={(e) => void submit(e)}>
        <h2 id="ut-sus-title">Bạn thấy SpeakUp thế nào?</h2>
        <p className="ut-sus-scale">10 câu, khoảng 1 phút. Mỗi câu chọn một mức.</p>
        <div className="ut-sus-ends" aria-hidden="true">
          <span>Không đồng ý</span>
          <span>Đồng ý</span>
        </div>
        <ol>
          {SUS.map((q, i) => (
            <li key={q} className="ut-sus-row">
              <span id={`ut-q${i}`}>{q}</span>
              <div className="ut-scale" role="radiogroup" aria-labelledby={`ut-q${i}`}>
                  {[1, 2, 3, 4, 5].map((v) => (
                    <label key={v}>
                      <input
                        type="radio"
                        name={`q${i}`}
                        value={v}
                        aria-label={`${v} trên 5`}
                        checked={answers[i] === v}
                        onChange={() => setAnswers((all) => all.map((a, j) => (j === i ? v : a)))}
                      />
                      <span>{v}</span>
                    </label>
                  ))}
              </div>
            </li>
          ))}
        </ol>
        <label className="ut-label" htmlFor="ut-comment">
          Góp ý thêm (không bắt buộc)
        </label>
        <textarea
          id="ut-comment"
          rows={2}
          maxLength={500}
          placeholder="Điều bạn muốn SpeakUp sửa nhất"
          value={comment}
          onChange={(e) => setComment(e.target.value)}
        ></textarea>
        <p className="ut-feedback" id="ut-sus-msg" role="status">
          {msg}
        </p>
        <div className="ut-actions">
          <button type="submit">{left ? `Gửi (còn ${left} câu)` : "Gửi"}</button>
          <button type="button" className="secondary" onClick={() => dialog.current?.close()}>
            Để sau
          </button>
        </div>
      </form>
    </dialog>
  );
}
