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
          <Rows rows={shown} onEdit={(task) => setEditing({ task })} />
        ) : (
          <p className="muted bank-empty">Không có đề nào {search ? "khớp tìm kiếm" : `ở band ${band}`}.</p>
        )}
      </div>
      <TaskDialog editing={editing} band={band} onClose={() => setEditing(null)} onSaved={(saved) => pick(saved)} />
    </section>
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
            <th scope="col">Bản</th>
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
              <td className="num">{t.prompt_version}</td>
              <td className="bank-actions">
                <button type="button" className="icon-only" data-edit={t.task_id} aria-label="Sửa đề" title="Sửa" onClick={() => onEdit(t)}>
                  <Icon name="pencil" />
                </button>
                <button type="button" className="secondary small" data-toggle={t.task_id} disabled={toggle.isPending} onClick={() => handleToggle(t)}>
                  {t.active ? "Tắt" : "Bật"}
                </button>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </TableScroll>
  );
}

function TaskDialog({ editing, band, onClose, onSaved }: { editing: Editing; band: string; onClose: () => void; onSaved: (band: string) => void }) {
  const { save } = useTaskMutations();
  const task = editing?.task ?? null;

  async function handleSave(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const data = new FormData(e.currentTarget);
    const body = {
      band: asBand(data.get("band")) ?? BANDS[0],
      prompt_text: String(data.get("prompt_text")),
      topic_keywords: String(data.get("topic_keywords")),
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

  return (
    <Dialog id="task-dialog" open={editing !== null} onClose={onClose} titleId="task-dialog-h" wide>
      <form id="task-form" className="stack" onSubmit={handleSave} noValidate>
        <h2 id="task-dialog-h">{task ? "Sửa đề" : "Thêm đề"}</h2>
        <label htmlFor="task-band">Band</label>
        <select id="task-band" name="band" defaultValue={task?.band ?? band}>
          {BANDS.map((b) => (
            <option key={b} value={b}>
              {b}
            </option>
          ))}
        </select>
        <label htmlFor="task-text">
          Đề bài <span className="muted">(tiếng Việt; học viên nói tiếng Anh 40–60 giây, nêu quan điểm hoặc kể một quá trình)</span>
        </label>
        <textarea
          id="task-text"
          name="prompt_text"
          rows={3}
          maxLength={600}
          required
          data-autofocus
          defaultValue={task?.prompt_text ?? ""}
          placeholder="Ví dụ: Bạn thích sống ở thành phố hay nông thôn? Vì sao?"
        />
        <label htmlFor="task-keywords">
          Từ khóa tiếng Anh <span className="muted">(cách nhau bằng dấu phẩy)</span>
        </label>
        <input
          id="task-keywords"
          name="topic_keywords"
          maxLength={600}
          lang="en"
          autoComplete="off"
          defaultValue={(task?.topic_keywords ?? []).join(", ")}
          placeholder="city, countryside, village, quiet, traffic, nature"
        />
        <p className="field-hint">Bài nói không chạm từ nào sẽ bị gắn cờ lạc đề. Đổi lời đề sẽ tạo phiên bản mới; báo cáo cũ giữ lời đề cũ.</p>
        <div className="button-row">
          <button type="submit" id="task-save" disabled={save.isPending}>
            Lưu
          </button>
          <button type="button" className="secondary" id="task-cancel" onClick={onClose}>
            Huỷ
          </button>
        </div>
      </form>
    </Dialog>
  );
}
