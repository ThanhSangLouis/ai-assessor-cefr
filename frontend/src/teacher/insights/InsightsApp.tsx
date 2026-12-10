// How the class moves through a path (D025, M18): totals per lesson and per step, the
// words a class keeps leaving out, and the latest attempts (paged). Never a ranking of
// people. Counts are "lượt" and "người".
import { useState, type FormEvent } from "react";
import { localTime } from "../../lib/format";
import { notify } from "../../lib/shell";
import { PAGE_SIZE, Pager, usePaging } from "../../ui/Pager";
import { TableScroll } from "../../ui/TableScroll";
import { Dialog } from "../Dialog";
import { Loading } from "../PageHead";
import { usePaths, useAddLesson } from "../paths/usePathMutations";
import { loadError, say } from "../support";
import type { InsightLesson, Insights } from "../types";
import { AttemptDialog, ListenLabel } from "./AttemptDialog";
import { useInsights } from "./useInsights";

const MAX_PICK = 12;
const pct = (x: number | null | undefined) => Math.round((Number(x) || 0) * 100);

function Bar({ ratio, low = false }: { ratio: number | null | undefined; low?: boolean }) {
  return (
    <span className={`bar${low ? " low" : ""}`} aria-hidden="true">
      <span style={{ width: `${Math.min(100, pct(ratio))}%` }} />
    </span>
  );
}

export function InsightsApp() {
  const [pathId, setPathId] = useState(() => new URLSearchParams(location.search).get("path") ?? "");
  const q = useInsights(pathId);
  const choose = (id: string) => {
    setPathId(id);
    history.replaceState(null, "", `?path=${encodeURIComponent(id)}`);
  };
  const paths = q.data?.paths ?? [];

  return (
    <>
      {paths.length > 1 && q.data?.path && (
        <div className="path-switch" id="path-switch">
          <label htmlFor="path-select">Lộ trình</label>
          <select id="path-select" value={q.data.path.path_id} onChange={(e) => choose(e.target.value)}>
            {paths.map((p) => (
              <option key={p.path_id} value={p.path_id}>
                {p.title}
              </option>
            ))}
          </select>
        </div>
      )}
      <div id="insights" aria-live="polite">
        {q.isPending ? (
          <Loading />
        ) : q.isError ? (
          <p className="error">{loadError(q.error, "thống kê luyện tập")}</p>
        ) : !q.data.path ? (
          <div className="card">
            <div className="empty-state">
              <h2>Chưa có lộ trình nào</h2>
              <p>
                Tạo lộ trình ở trang <a href="/teach">Lộ trình luyện</a>.
              </p>
            </div>
          </div>
        ) : (
          <Loaded d={q.data} />
        )}
      </div>
    </>
  );
}

function Loaded({ d }: { d: Insights }) {
  const [attempt, setAttempt] = useState<string | null>(null);
  return (
    <>
      <Lessons lessons={d.lessons} />
      <Words d={d} />
      <Recent d={d} onOpen={setAttempt} />
      <AttemptDialog id={attempt} onClose={() => setAttempt(null)} />
    </>
  );
}

function Lessons({ lessons }: { lessons: InsightLesson[] }) {
  const used = lessons.filter((l) => l.attempts);
  const paging = usePaging(used, PAGE_SIZE);
  if (!lessons.length) {
    return (
      <section className="card">
        <div className="empty-state">
          <h2>Lộ trình chưa có bài học nào được xuất bản</h2>
          <p>
            Xuất bản bài học ở trang <a href="/teach">Lộ trình luyện</a> để sinh viên bắt đầu học.
          </p>
        </div>
      </section>
    );
  }
  const attempts = lessons.reduce((n, l) => n + l.attempts, 0);
  const done = lessons.reduce((n, l) => n + l.completed, 0);
  // Lessons nobody has opened say nothing row by row: they fold into one list.
  const idle = lessons.filter((l) => !l.attempts);
  return (
    <section className="card" aria-labelledby="ins-lessons-h">
      <div className="card-head">
        <h2 id="ins-lessons-h">Theo bài học</h2>
        {attempts > 0 && (
          <span className="muted">
            {attempts} lượt luyện · {done} lượt hoàn thành bài · {used.length}/{lessons.length} bài đã có người học
          </span>
        )}
      </div>
      {used.length ? (
        <>
          <p className="muted">Bấm một bài để xem tỷ lệ đạt từng bước. «Hay dừng»: bước đạt dưới 60%, từ ba lượt trở lên.</p>
          <div className="ins-lessons">
            {paging.shown.map((l) => (
              <details className="ins-lesson" key={l.lesson_id}>
                <summary>
                  <span className="ins-title">
                    <b>{l.title}</b>
                    <span className="muted">
                      {l.unit} · {l.band}
                    </span>
                  </span>
                  {l.learners ? (
                    <>
                      <span className="ins-num">
                        <b>{l.learners}</b> người học
                      </span>
                      <span className="ins-done">
                        <Bar ratio={l.learners ? l.completed / l.learners : 0} />
                        <span>
                          {l.completed}/{l.learners} hoàn thành
                        </span>
                      </span>
                      <span className="ins-num">
                        <b>{l.attempts}</b> lượt
                      </span>
                    </>
                  ) : (
                    <span className="ins-idle">Chưa có ai học bài này</span>
                  )}
                  <span className="ins-stall">
                    {l.stall_step ? (
                      <>
                        Hay dừng ở: <b>{l.stall_step}</b>
                      </>
                    ) : null}
                  </span>
                </summary>
                <table className="ins-steps">
                  <thead>
                    <tr>
                      <th scope="col">Bước</th>
                      <th scope="col" className="num">
                        Lượt
                      </th>
                      <th scope="col" className="num">
                        Người
                      </th>
                      <th scope="col">Tỷ lệ đạt</th>
                    </tr>
                  </thead>
                  <tbody>
                    {l.steps.map((s, i) => (
                      <tr key={s.step_id}>
                        <td>
                          {i + 1}. {s.title}
                        </td>
                        <td className="num">{s.attempts}</td>
                        <td className="num">{s.learners}</td>
                        <td>
                          {s.pass_rate == null ? (
                            <span className="muted">chưa có lượt</span>
                          ) : (
                            <span className="rate">
                              <Bar ratio={s.pass_rate} low={s.pass_rate < 0.6} />
                              <span>{pct(s.pass_rate)}%</span>
                            </span>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </details>
            ))}
          </div>
          <Pager at={paging.at} pages={paging.pages} total={used.length} from={paging.from} count={paging.shown.length} onPage={paging.setPage} label="Trang danh sách bài học" />
        </>
      ) : (
        <p className="muted">Chưa ai luyện bài nào trong lộ trình này.</p>
      )}
      {idle.length > 0 && (
        <details className="fold">
          <summary>{idle.length} bài chưa ai học</summary>
          <ul className="ins-idle-list">
            {idle.map((l) => (
              <li key={l.lesson_id}>
                {l.title}{" "}
                <span className="muted">
                  {l.unit} · {l.band}
                </span>
              </li>
            ))}
          </ul>
        </details>
      )}
    </section>
  );
}

function Words({ d }: { d: Insights }) {
  const paths = usePaths();
  const add = useAddLesson();
  const [picked, setPicked] = useState<string[]>([]);
  const [open, setOpen] = useState(false);
  const units = paths.data?.find((p) => p.path_id === d.path?.path_id)?.units ?? [];
  const toggle = (w: string) =>
    setPicked((cur) => {
      if (cur.includes(w)) return cur.filter((x) => x !== w);
      if (cur.length >= MAX_PICK) {
        notify(`Chọn tối đa ${MAX_PICK} từ cho một bài.`, "warn");
        return cur;
      }
      return [...cur, w];
    });

  return (
    <section className="card" aria-labelledby="ins-words-h">
      <div className="card-head">
        <h2 id="ins-words-h">Từ cả lớp hay bỏ</h2>
        <button
          type="button"
          className="small"
          id="make-review"
          disabled={!picked.length}
          onClick={() => {
            if (!units.length) return notify("Lộ trình chưa có chặng nào để đặt bài ôn.", "warn");
            setOpen(true);
          }}
        >
          {picked.length ? `Tạo bài ôn từ ${picked.length} từ đã chọn` : "Chọn từ để tạo bài ôn"}
        </button>
      </div>
      <p className="muted">
        Từ khóa, từ gợi ý và đáp án chỗ trống mà máy chưa nghe ra, đếm trên mọi lượt luyện của lộ trình. Chọn tối đa {MAX_PICK} từ để tạo một bài ôn.
      </p>
      {d.missed_words.length ? (
        <ul className="word-picks">
          {d.missed_words.map((w) => (
            <li key={w.word}>
              <button type="button" className="word-pick" aria-pressed={picked.includes(w.word)} title={w.lessons.join(", ")} onClick={() => toggle(w.word)}>
                <span lang="en">{w.word}</span>
                <span className="count" aria-label={`${w.count} lần`}>
                  {w.count}
                </span>
              </button>
            </li>
          ))}
        </ul>
      ) : (
        <p className="muted">Chưa có từ nào.</p>
      )}
      <Dialog id="words-dialog" open={open} onClose={() => setOpen(false)} titleId="words-h">
        <ReviewForm
          picked={picked}
          units={units}
          busy={add.isPending}
          onSubmit={async (unitId, title, prompt) => {
            try {
              const out = await add.mutateAsync({
                unitId,
                body: {
                  title,
                  keywords: picked,
                  free_prompt: prompt,
                  summary: "Ôn những từ cả lớp hay bỏ: tự đặt câu với từng nhóm từ, rồi nói tự do.",
                },
              });
              location.href = `/teach/lessons/${encodeURIComponent(out.lesson_id)}`;
            } catch (e) {
              say(e);
            }
          }}
          onCancel={() => setOpen(false)}
        />
      </Dialog>
    </section>
  );
}

function ReviewForm({
  picked,
  units,
  busy,
  onSubmit,
  onCancel,
}: {
  picked: string[];
  units: { unit_id: string; title: string; band?: string | null }[];
  busy: boolean;
  onSubmit: (unitId: string, title: string, prompt: string) => void;
  onCancel: () => void;
}) {
  const [unit, setUnit] = useState(units[0]?.unit_id ?? "");
  const [title, setTitle] = useState("Ôn những từ cả lớp hay bỏ");
  const [prompt, setPrompt] = useState("");
  const submit = (e: FormEvent) => {
    e.preventDefault();
    onSubmit(unit, title.trim(), prompt.trim());
  };
  return (
    <form id="words-form" onSubmit={submit}>
      <h2 id="words-h">Bài ôn từ cả lớp hay bỏ</h2>
      <p className="muted">
        Bài mới gồm các bước ghép câu với những từ đã chọn, mỗi bước ba từ, rồi một bước nói tự do dùng lại các từ đó. Bài được tạo ở dạng nháp để bạn sửa trước khi xuất bản.
      </p>
      <p id="words-picked" className="word-chips-line">
        {picked.map((w) => (
          <span key={w} className="chip" lang="en">
            {w}{" "}
          </span>
        ))}
      </p>
      <label htmlFor="words-unit">Đặt vào chặng</label>
      <select id="words-unit" value={unit} onChange={(e) => setUnit(e.target.value)}>
        {units.map((u) => (
          <option key={u.unit_id} value={u.unit_id}>
            {u.title}
            {u.band ? ` · ${u.band}` : ""}
          </option>
        ))}
      </select>
      <label htmlFor="words-title">Tên bài</label>
      <input id="words-title" required maxLength={160} autoComplete="off" value={title} onChange={(e) => setTitle(e.target.value)} />
      <label htmlFor="words-prompt">Đề nói tự do</label>
      <textarea id="words-prompt" maxLength={600} rows={2} placeholder="Ví dụ: Kể về một ngày học trên lớp của bạn." value={prompt} onChange={(e) => setPrompt(e.target.value)} />
      <div className="button-row">
        <button type="submit" disabled={busy}>
          Tạo bài nháp
        </button>
        <button type="button" className="secondary" onClick={onCancel}>
          Huỷ
        </button>
      </div>
    </form>
  );
}

function Recent({ d, onOpen }: { d: Insights; onOpen: (id: string) => void }) {
  const paging = usePaging(d.recent, PAGE_SIZE);
  if (!d.recent.length) {
    return (
      <section className="card" aria-labelledby="ins-recent-h">
        <h2 id="ins-recent-h">Lượt luyện gần đây</h2>
        <p className="muted">Chưa có lượt luyện nào.</p>
      </section>
    );
  }
  return (
    <section className="card" aria-labelledby="ins-recent-h">
      <div className="card-head">
        <h2 id="ins-recent-h">Lượt luyện gần đây</h2>
        <span className="muted">{d.recent.length} lượt mới nhất</span>
      </div>
      <TableScroll label="Lượt luyện gần đây">
        <table className="ins-recent">
          <thead>
            <tr>
              <th scope="col">Lúc</th>
              <th scope="col">Sinh viên</th>
              <th scope="col">Bài và bước</th>
              <th scope="col">Kết quả</th>
              <th scope="col">Giáo viên</th>
              <th scope="col">
                <span className="visually-hidden">Thao tác</span>
              </th>
            </tr>
          </thead>
          <tbody>
            {paging.shown.map((a) => (
              <tr key={a.attempt_id}>
                <td className="nowrap">{localTime(a.created_at)}</td>
                <td>
                  <code>{a.learner}</code>
                </td>
                <td>
                  {a.lesson}
                  <div className="muted">
                    {a.step}
                    {a.round ? ` · lượt ${a.round}` : ""}
                  </div>
                </td>
                <td>{a.passed ? <span className="badge state-on">Đạt</span> : <span className="badge state-warn">Chưa đạt</span>}</td>
                <td>{a.teacher_reviewed ? <span className="badge">Đã xem lại</span> : <span className="muted">—</span>}</td>
                <td>
                  <button type="button" className="small secondary" onClick={() => onOpen(a.attempt_id)}>
                    <ListenLabel />
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </TableScroll>
      <Pager at={paging.at} pages={paging.pages} total={d.recent.length} from={paging.from} count={paging.shown.length} onPage={paging.setPage} label="Trang lượt luyện gần đây" />
    </section>
  );
}
