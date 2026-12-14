// The usability test inside SpeakUp (SCRUM-209, TC2.7): the task panel every page shows
// while this browser takes part. It says one goal at a time and never where to click;
// the server sees a task done in the product's own data, so the panel only asks it, on
// each page and every few seconds, what to show. The start page is public/Usability.tsx.
import { useEffect, useRef, useState } from "react";

export const USABILITY_API = "/api/v1/usability";
const POLL_MS = 5000;
const BANDS = ["A1", "A2", "B1", "B2", "C1", "C2"];
const SUS = [
  "Tôi nghĩ tôi sẽ muốn dùng hệ thống này thường xuyên.",
  "Tôi thấy hệ thống phức tạp không cần thiết.",
  "Tôi thấy hệ thống dễ dùng.",
  "Tôi nghĩ tôi cần người kỹ thuật giúp mới dùng được hệ thống này.",
  "Tôi thấy các chức năng của hệ thống được gắn kết tốt với nhau.",
  "Tôi thấy hệ thống có quá nhiều chỗ không nhất quán.",
  "Tôi nghĩ đa số mọi người sẽ học dùng hệ thống này rất nhanh.",
  "Tôi thấy hệ thống rất rườm rà, khó dùng.",
  "Tôi thấy tự tin khi dùng hệ thống.",
  "Tôi phải học nhiều thứ trước khi dùng được hệ thống này.",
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
  task?: { key: string; goal: string; hint?: string; asks?: boolean } | null;
  last?: { key: string; noted?: boolean; outcome?: string } | null;
}

const folded = () => sessionStorage.getItem("ut-collapsed") === "1";

export function UsabilityPanel() {
  const [state, setState] = useState<State | null>(null);
  const [gone, setGone] = useState(false);
  const [collapsed, setCollapsed] = useState(folded);
  const [feedback, setFeedback] = useState("");
  // The task just closed, waiting for an optional note, and whether it was given up.
  const [ask, setAsk] = useState<{ key: string; skipped: boolean } | null>(null);
  const [sus, setSus] = useState(false);
  const busy = useRef(false);
  const lastKey = useRef<string | null>(null);
  const box = useRef<HTMLElement>(null);
  const answer = useRef<HTMLSelectElement>(null);
  const note = useRef<HTMLTextAreaElement>(null);

  const take = (data: State) => {
    const key = data.task ? data.task.key : data.state;
    const prev = lastKey.current;
    if (prev && key !== prev && data.last && !data.last.noted && data.last.key === prev) {
      setAsk({ key: data.last.key, skipped: data.last.outcome === "skipped" });
    }
    if (key !== prev) {
      setFeedback("");
      // A new goal is shown even if the panel was folded out of the way.
      if (prev) {
        setCollapsed(false);
        sessionStorage.setItem("ut-collapsed", "0");
      }
    }
    lastKey.current = key;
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

  // Keep the end of the page reachable: the page gets room below for the panel.
  useEffect(() => {
    document.body.style.paddingBottom = gone || !box.current ? "" : `${box.current.offsetHeight + 24}px`;
  });

  if (gone || !state) return null;

  const act = async (name: string) => {
    if (busy.current) return;
    busy.current = true;
    try {
      if (name === "fold") {
        sessionStorage.setItem("ut-collapsed", collapsed ? "0" : "1");
        setCollapsed(!collapsed);
      } else if (name === "hint") {
        const { ok } = await usabilityCall("/me/hint", {});
        busy.current = false;
        if (ok) await refresh();
      } else if (name === "skip") {
        if (!window.confirm("Bỏ qua việc này?")) return;
        const { ok, data } = await usabilityCall("/me/skip", {});
        if (ok) take(data as unknown as State);
      } else if (name === "answer") {
        const value = answer.current?.value;
        if (!value) return;
        const { ok, data } = await usabilityCall("/me/answer", { answer: value });
        if (ok) {
          // Before take(): a new task clears the feedback of the one before.
          setFeedback(data.correct ? "" : "Chưa đúng. Bạn xem lại rồi trả lời lần nữa.");
          take(data as unknown as State);
        }
      } else if (name === "note" || name === "nonote") {
        const text = name === "note" ? (note.current?.value.trim() ?? "") : "";
        if (text && ask) await usabilityCall("/me/note", { key: ask.key, note: text });
        setAsk(null);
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
          {progress} ▴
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
        <p className={ask.skipped ? "ut-goal" : "ut-done"}>{ask.skipped ? "Đã bỏ qua." : "✓ Xong."}</p>
        <label className="ut-label" htmlFor="ut-note">
          {ask.skipped ? "Vì sao? (không bắt buộc)" : "Có chỗ nào khó? (không bắt buộc)"}
        </label>
        <textarea ref={note} id="ut-note" rows={2} maxLength={500}></textarea>
      </>
    );
    actions = (
      <>
        <button type="button" onClick={() => void act("note")}>
          Gửi
        </button>
        <button type="button" className="secondary" onClick={() => void act("nonote")}>
          Làm tiếp
        </button>
      </>
    );
  } else if (state.state === "sign_in") {
    body = <p className="ut-goal">Đăng nhập lại tài khoản bạn đã tạo để làm tiếp.</p>;
  } else if (state.state === "wrong_role") {
    body = <p className="ut-goal">Chỉ dành cho tài khoản sinh viên.</p>;
  } else if (state.state === "sus") {
    body = <p className="ut-goal">Xong các việc. Còn một phiếu 10 câu.</p>;
    actions = (
      <button type="button" onClick={() => setSus(true)}>
        Mở phiếu
      </button>
    );
  } else if (state.state === "thanks") {
    body = <p className="ut-goal">Cảm ơn bạn đã tham gia!</p>;
    actions = (
      <button type="button" className="secondary" onClick={() => void act("leave")}>
        Đóng
      </button>
    );
  } else if (task) {
    body = (
      <>
        <p className="ut-goal">{task.goal}</p>
        {task.asks && (
          <div className="ut-ask">
            <select ref={answer} id="ut-answer" aria-label="Band của bạn" defaultValue="">
              <option value="">Chọn band…</option>
              {BANDS.map((b) => (
                <option key={b} value={b}>
                  {b}
                </option>
              ))}
              <option value="none">Chưa thấy kết quả</option>
            </select>
            <button type="button" onClick={() => void act("answer")}>
              Trả lời
            </button>
          </div>
        )}
        {feedback && <p className="ut-feedback">{feedback}</p>}
        {task.hint && <p className="ut-hint">{task.hint}</p>}
      </>
    );
    actions = (
      <>
        {!task.hint && (
          <button type="button" className="secondary" onClick={() => void act("hint")}>
            Gợi ý
          </button>
        )}
        {state.code && (
          <button type="button" className="link-button" onClick={() => void act("skip")}>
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
          <button type="button" className="ut-icon" aria-expanded="true" aria-label="Thu nhỏ khung việc" onClick={() => void act("fold")}>
            ▾
          </button>
        </div>
        <div className="ut-body">
          {body}
          <div className="ut-actions">
            {actions}
            {state.state !== "thanks" && (
              <button type="button" className="link-button ut-stop" onClick={() => void act("leave")}>
                Dừng
              </button>
            )}
          </div>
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

/** The ten-question SUS form, a modal sheet. */
function SusSheet({ onClose, onSent }: { onClose: () => void; onSent: (s: State) => void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [msg, setMsg] = useState("");
  useEffect(() => {
    dialog.current?.showModal();
  }, []);
  const submit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const form = e.currentTarget;
    const answers = SUS.map((_, i) => Number(form.querySelector<HTMLInputElement>(`input[name="q${i}"]:checked`)?.value));
    if (answers.some((a) => !a)) {
      setMsg("Còn câu chưa chọn mức.");
      return;
    }
    const { ok, data } = await usabilityCall("/me/sus", {
      answers,
      hardest: form.querySelector<HTMLTextAreaElement>("#ut-hardest")?.value ?? "",
      fix_first: form.querySelector<HTMLTextAreaElement>("#ut-fix")?.value ?? "",
    });
    if (!ok) {
      setMsg(typeof data.detail === "string" ? data.detail : "Chưa gửi được, thử lại.");
      return;
    }
    onSent(data as unknown as State);
  };
  return (
    <dialog ref={dialog} className="ut-sus" aria-labelledby="ut-sus-title" onClose={onClose}>
      <form method="dialog" id="ut-sus-form" onSubmit={(e) => void submit(e)}>
        <h2 id="ut-sus-title">Phiếu đánh giá SpeakUp</h2>
        <p className="ut-sus-scale">1 = rất không đồng ý · 5 = rất đồng ý</p>
        <ol>
          {SUS.map((q, i) => (
            <li key={q}>
              <fieldset>
                <legend>{q}</legend>
                <div className="ut-scale">
                  {[1, 2, 3, 4, 5].map((v) => (
                    <label key={v}>
                      <input type="radio" name={`q${i}`} value={v} required />
                      <span>{v}</span>
                    </label>
                  ))}
                </div>
              </fieldset>
            </li>
          ))}
        </ol>
        <label className="ut-label" htmlFor="ut-hardest">
          Điều gì khiến bạn khó chịu nhất?
        </label>
        <textarea id="ut-hardest" rows={2} maxLength={500}></textarea>
        <label className="ut-label" htmlFor="ut-fix">
          Bạn muốn sửa gì đầu tiên?
        </label>
        <textarea id="ut-fix" rows={2} maxLength={500}></textarea>
        <p className="ut-feedback" id="ut-sus-msg" role="status">
          {msg}
        </p>
        <div className="ut-actions">
          <button type="submit">Gửi phiếu</button>
          <button type="button" className="secondary" onClick={() => dialog.current?.close()}>
            Để sau
          </button>
        </div>
      </form>
    </dialog>
  );
}
