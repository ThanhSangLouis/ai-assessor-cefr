// The assessment prompts by band (D076), one band at a time: tabs by band, a search and
// a state filter, one row per prompt. Adding and editing happen in a dialog; saving a
// new wording makes a new version on the server.
import { useState, type FormEvent } from "react";
import { notify } from "../../lib/shell";
import { Icon } from "../../ui/Icon";
import { TableScroll } from "../../ui/TableScroll";
import { BANDS, asBand } from "../catalog";
import { Dialog } from "../Dialog";
import { Loading } from "../PageHead";
import { TablePager, usePaging } from "../Paging";
import { loadError, say } from "../support";
import type { TaskRow } from "../types";
import { visibleTasks, type StateFilter } from "./filter";
import { useTaskMutations, useTasks } from "./useTaskMutations";

const BAND_KEY = "teach-tasks-band";

function keptBand(): string | null {
  try {
    const kept = localStorage.getItem(BAND_KEY);
    return kept && (BANDS as readonly string[]).includes(kept) ? kept : null;
  } catch {
    return null; // a private window: the first band with prompts
  }
}

function rememberBand(band: string) {
  try {
    localStorage.setItem(BAND_KEY, band);
  } catch {
    /* no storage: the first band it is */
  }
}

/** A dialog's state: closed, a new prompt, or an existing one being edited. */
type Editing = { task: TaskRow | null } | null;

export function TaskBank() {
  const tasks = useTasks();
  const [chosen, setChosen] = useState<string | null>(keptBand);
  const [search, setSearch] = useState("");
  const [state, setState] = useState<StateFilter>("on");
  const [editing, setEditing] = useState<Editing>(null);

  if (tasks.isPending)
    return (
      <section className="card task-bank" aria-label="Ngân hàng đề">
        <Loading />
      </section>
    );
  if (tasks.isError) return <p className="error">{loadError(tasks.error, "ngân hàng đề")}</p>;

  const rows = tasks.data;
  // The tab kept from last time, else the first band with prompts.
  const band = chosen ?? BANDS.find((b) => rows.some((t) => t.band === b)) ?? BANDS[0];
  const shown = visibleTasks(rows, band, search, state);

  function pick(next: string) {
    setChosen(next);
    rememberBand(next);
  }

  return (
    <section className="card task-bank" aria-label="Ngân hàng đề">
      <div className="tabs bank-tabs" role="tablist" aria-label="Band" id="bank-tabs">
        {BANDS.map((b) => (
          <button
            key={b}
            type="button"
            role="tab"
            data-band={b}
            className={b === band ? "chosen" : ""}
            aria-selected={b === band}
            onClick={() => pick(b)}
          >
            {b} <span className="tab-count">{rows.filter((t) => t.band === b && t.active).length}</span>
          </button>
        ))}
      </div>
      <div className="bank-toolbar">
        <label className="visually-hidden" htmlFor="bank-search">
          Tìm đề
        </label>
        <input
          id="bank-search"
          type="search"
          placeholder="Tìm theo nội dung hoặc từ khóa"
          autoComplete="off"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
        <label className="visually-hidden" htmlFor="bank-state">
          Trạng thái
        </label>
        <select id="bank-state" value={state} onChange={(e) => setState(e.target.value as StateFilter)}>
          <option value="on">Đang dùng</option>
          <option value="off">Đã tắt</option>
          <option value="all">Tất cả</option>
        </select>
        <button type="button" id="bank-add" onClick={() => setEditing({ task: null })}>
          <Icon name="plus" />
          <span>Thêm đề</span>
        </button>
      </div>
      <div id="task-bank" aria-live="polite">
        {shown.length ? (
          <Paged key={`${band}|${search}|${state}`} rows={shown} onEdit={(task) => setEditing({ task })} />
        ) : (
          <p className="muted bank-empty">Không có đề nào {search ? "khớp tìm kiếm" : `ở band ${band}`}.</p>
        )}
      </div>
      <TaskDialog editing={editing} band={band} onClose={() => setEditing(null)} onSaved={(saved) => pick(saved)} />
    </section>
  );
}

/** SCRUM-212: 25 prompts a page; another band, search or state starts from the first. */
function Paged({ rows, onEdit }: { rows: TaskRow[]; onEdit: (task: TaskRow) => void }) {
  const paging = usePaging(rows);
  return (
    <>
      <Rows rows={paging.shown} onEdit={onEdit} />
      <TablePager at={paging.at} pages={paging.pages} total={rows.length} from={paging.from} count={paging.shown.length} onPage={paging.setPage} label="Trang ngân hàng đề" />
    </>
  );
}

function Rows({ rows, onEdit }: { rows: TaskRow[]; onEdit: (task: TaskRow) => void }) {
  const { toggle } = useTaskMutations();

  async function handleToggle(t: TaskRow) {
    try {
      await toggle.mutateAsync({ taskId: t.task_id, active: !t.active });
      notify(t.active ? "Đã tắt đề." : "Đã bật lại đề.", "ok");
    } catch (error) {
      say(error, true);
    }
  }

  return (
    <TableScroll>
      <table className="bank-table">
        <thead>
          <tr>
            <th scope="col">Đề bài</th>
            <th scope="col">Từ khóa</th>
            <th scope="col">
              <span className="visually-hidden">Thao tác</span>
            </th>
          </tr>
        </thead>
        <tbody>
          {rows.map((t) => (
            <tr key={t.task_id} className={t.active ? "" : "off"}>
              <td className="bank-text" title={t.prompt_text}>
                {t.prompt_text}
              </td>
              <td className="num">{(t.topic_keywords ?? []).length}</td>
              <td>
                <div className="bank-actions">
                  <button type="button" className="secondary small" data-edit={t.task_id} onClick={() => onEdit(t)}>
                    Sửa
                  </button>
                  <button type="button" className="secondary small" data-toggle={t.task_id} disabled={toggle.isPending} onClick={() => handleToggle(t)}>
                    {t.active ? "Tắt" : "Bật"}
                  </button>
                </div>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </TableScroll>
  );
}

function TaskDialog({ editing, band, onClose, onSaved }: { editing: Editing; band: string; onClose: () => void; onSaved: (band: string) => void }) {
  const task = editing?.task ?? null;
  return (
    <Dialog id="task-dialog" open={editing !== null} onClose={onClose} titleId="task-dialog-h" form>
      <TaskForm task={task} band={band} onClose={onClose} onSaved={onSaved} />
    </Dialog>
  );
}

/** Mounted only while the sheet is open, so every opening starts from the task being edited. */
function TaskForm({ task, band, onClose, onSaved }: { task: TaskRow | null; band: string; onClose: () => void; onSaved: (band: string) => void }) {
  const { save } = useTaskMutations();
  const [chosen, setChosen] = useState<string>(task?.band ?? band);
  const [text, setText] = useState(task?.prompt_text ?? "");
  const [keywords, setKeywords] = useState((task?.topic_keywords ?? []).join(", "));

  async function handleSave(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const body = {
      band: asBand(chosen) ?? BANDS[0],
      prompt_text: text,
      topic_keywords: keywords,
    };
    if (body.prompt_text.trim().length < 10) return notify("Đề bài cần ít nhất 10 ký tự.", "error");
    try {
      await save.mutateAsync({ taskId: task?.task_id ?? null, body });
      onSaved(body.band);
      onClose();
      notify(task ? "Đã lưu đề." : "Đã thêm đề.", "ok");
    } catch (error) {
      say(error, true);
    }
  }

  const words = keywords.split(",").filter((w) => w.trim()).length;
  return (
    <form id="task-form" className="sheet-form" onSubmit={handleSave} noValidate>
      <div className="sheet-top">
        <div>
          <h2 id="task-dialog-h">{task ? "Sửa đề" : "Thêm đề"}</h2>
          <p>Học viên nói tiếng Anh 40–60 giây.</p>
        </div>
        <button type="button" className="icon-only sheet-close" id="task-cancel-x" aria-label="Đóng" onClick={onClose}>
          <Icon name="x" />
        </button>
      </div>
      <div className="sheet-body">
        <fieldset className="f">
          <legend>Band</legend>
          <div className="seg" id="task-band">
            {BANDS.map((b) => (
              <label key={b}>
                <input type="radio" name="band" value={b} checked={chosen === b} onChange={() => setChosen(b)} />
                <span>{b}</span>
              </label>
            ))}
          </div>
        </fieldset>
        <div className="f">
          <label htmlFor="task-text">Đề bài</label>
          <textarea
            id="task-text"
            name="prompt_text"
            rows={4}
            maxLength={600}
            required
            data-autofocus
            value={text}
            onChange={(e) => setText(e.target.value)}
            placeholder="Ví dụ: Bạn thích sống ở thành phố hay nông thôn? Vì sao?"
          />
          <div className="f-foot">
            <p className="f-hint">Viết bằng tiếng Việt: nêu quan điểm hoặc kể một quá trình.</p>
            <span className="f-count" id="task-text-count" aria-hidden="true">
              {text.length}/600
            </span>
          </div>
        </div>
        <div className="f">
          <label htmlFor="task-keywords">Từ khóa tiếng Anh</label>
          <input
            id="task-keywords"
            name="topic_keywords"
            maxLength={600}
            lang="en"
            autoComplete="off"
            value={keywords}
            onChange={(e) => setKeywords(e.target.value)}
            placeholder="city, countryside, village, quiet, traffic, nature"
          />
          <div className="f-foot">
            <p className="f-hint">Cách nhau bằng dấu phẩy. Bài nói không chạm từ nào sẽ bị gắn cờ lạc đề.</p>
            <span className="f-count" id="task-keywords-count" aria-hidden="true">
              {words} từ
            </span>
          </div>
        </div>
      </div>
      <div className="sheet-foot">
        {/* Shown while editing: a new wording is a new version. */}
        {task && (
          <p className="sheet-foot-note" id="task-version-note">
            Đổi lời đề sẽ tạo phiên bản mới.
          </p>
        )}
        <button type="button" className="secondary" id="task-cancel" onClick={onClose}>
          Huỷ
        </button>
        <button type="submit" id="task-save" disabled={save.isPending}>
          Lưu đề
        </button>
      </div>
    </form>
  );
}
