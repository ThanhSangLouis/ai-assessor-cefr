// D138: what a teacher asks of a class and tells it, on the class's own page: the prompts
// to answer by a day, with who has and who has not, and one short notice. The students read both on
// /my-classes/{class_id}.
import { useState, type FormEvent } from "react";
import { dayMonth, vnShort } from "../../lib/format";
import { notify } from "../../lib/shell";
import { useConfirm } from "../../ui/Confirm";
import { today } from "../../ui/range";
import { Hint } from "../Hint";
import { say } from "../support";
import { useTasks } from "../tasks/useTaskMutations";
import type { ClassAssignment, ClassDetail, Member } from "../types";
import type { useClassChanges } from "./useClassMutations";

type Changes = ReturnType<typeof useClassChanges>;

const NOTICE_MAX = 200;

export function AssignedCard({ c, changes }: { c: ClassDetail; changes: Changes }) {
  const tasks = useTasks();
  const confirm = useConfirm();
  const [band, setBand] = useState("");
  const [taskId, setTaskId] = useState("");
  const [dueOn, setDueOn] = useState("");
  const set = new Set(c.assignments.map((a) => a.task_id));
  const bank = (tasks.data ?? []).filter((t) => t.active && !set.has(t.task_id));
  const bands = [...new Set(bank.map((t) => t.band))];

  async function handleAssign(e: FormEvent) {
    e.preventDefault();
    try {
      await changes.assignTask.mutateAsync({ task_id: taskId, due_on: dueOn });
      setTaskId("");
      notify("Đã giao đề cho lớp.", "ok");
    } catch (error) {
      say(error, true);
    }
  }

  async function handleRemove(assignmentId: string) {
    const ok = await confirm({ title: "Gỡ đề này khỏi lớp?", message: "Bài sinh viên đã nộp vẫn giữ nguyên.", ok: "Gỡ đề", icon: "trash" });
    if (!ok) return;
    try {
      await changes.unassignTask.mutateAsync(assignmentId);
      notify("Đã gỡ đề.", "ok");
    } catch (error) {
      say(error, true);
    }
  }

  async function handleMoveDue(assignmentId: string, day: string): Promise<boolean> {
    try {
      await changes.moveDue.mutateAsync({ assignmentId, dueOn: day });
      notify("Đã đổi hạn nộp.", "ok");
      return true;
    } catch (error) {
      say(error, true);
      return false;
    }
  }

  return (
    <section className="card" aria-labelledby="assigned-h">
      <div className="card-head">
        <h2 id="assigned-h">Bài giao cho lớp ({c.assignments.length})</h2>
        <Hint text="Sinh viên thấy đề và hạn nộp ở trang của lớp. Chỉ bài nộp sau khi giao mới được tính." />
      </div>
      <form id="assign-form" className="inline-form" onSubmit={handleAssign}>
        <label className="field assign-band">
          <span>Cấp độ</span>
          <select
            value={band}
            required
            disabled={!tasks.data}
            onChange={(e) => {
              setBand(e.target.value);
              setTaskId("");
            }}
          >
            <option value="">{tasks.isError ? "Không tải được đề" : "Chọn…"}</option>
            {bands.map((b) => (
              <option key={b}>{b}</option>
            ))}
          </select>
        </label>
        <label className="field assign-task">
          <span>Đề nói</span>
          <select value={taskId} required disabled={!band} onChange={(e) => setTaskId(e.target.value)}>
            <option value="">{band ? "Chọn đề…" : "Chọn cấp độ trước"}</option>
            {bank
              .filter((t) => t.band === band)
              .map((t) => (
                <option key={t.task_id} value={t.task_id}>
                  {t.prompt_text}
                </option>
              ))}
          </select>
        </label>
        <label className="field assign-due">
          <span>Hạn nộp</span>
          <input type="date" required min={today()} value={dueOn} onChange={(e) => setDueOn(e.target.value)} />
        </label>
        <button className="button" type="submit" disabled={changes.assignTask.isPending}>
          Giao đề
        </button>
      </form>
      {c.assignments.length > 0 && (
        <ul className="plain-list" id="assigned">
          {c.assignments.map((a) => (
            <AssignedRow
              key={a.assignment_id}
              a={a}
              members={c.members}
              classId={c.class_id}
              busy={changes.unassignTask.isPending || changes.moveDue.isPending}
              onMoveDue={(day) => handleMoveDue(a.assignment_id, day)}
              onRemove={() => void handleRemove(a.assignment_id)}
            />
          ))}
        </ul>
      )}
    </section>
  );
}

/** One prompt set to the class: its day, which the teacher can move, and each student under it,
 * those who have not answered first. An answer opens on the review screen. */
export function AssignedRow({
  a,
  members,
  classId,
  busy,
  onMoveDue,
  onRemove,
}: {
  a: ClassAssignment;
  members: Member[];
  classId: string;
  busy: boolean;
  onMoveDue: (day: string) => Promise<boolean>;
  onRemove: () => void;
}) {
  const [day, setDay] = useState<string | null>(null);
  const answers = new Map(a.answers.map((x) => [x.account_id, x]));
  const missing = members.filter((m) => !answers.has(m.account_id));
  const answered = members.filter((m) => answers.has(m.account_id));

  async function handleMove(e: FormEvent) {
    e.preventDefault();
    if (day && (await onMoveDue(day))) setDay(null);
  }

  return (
    <li>
      <div className="assign-row">
        <span>
          {a.band && (
            <span className="band-chip" data-band={a.band}>
              {a.band}
            </span>
          )}{" "}
          {a.prompt_text}
          <span className="cell-sub">
            Hạn {dayMonth(a.due_on)}
            {a.overdue && " (đã qua)"} · {a.submitted}/{members.length} đã nộp · {a.reviewed} đã duyệt
            {!a.open && " · đề đã ngừng dùng"}
          </span>
        </span>
        <span className="assign-acts">
          <button className="button secondary small" type="button" data-due={a.assignment_id} aria-expanded={day !== null} disabled={busy} onClick={() => setDay(day === null ? a.due_on : null)}>
            Đổi hạn
          </button>
          <button className="button secondary small" type="button" data-unassign={a.assignment_id} disabled={busy} onClick={onRemove}>
            Gỡ
          </button>
        </span>
      </div>
      {day !== null && (
        <form className="inline-form due-form" onSubmit={handleMove}>
          <label className="field">
            <span>Hạn mới</span>
            <input type="date" required min={today()} value={day} onChange={(e) => setDay(e.target.value)} />
          </label>
          <button className="button secondary" type="submit" disabled={busy}>
            Lưu
          </button>
        </form>
      )}
      {members.length > 0 && (
        <details className="assign-who">
          <summary>Xem từng sinh viên</summary>
          <ul className="plain-list">
            {missing.map((m) => (
              <li className="level-response" key={m.account_id}>
                <span>{m.name}</span>
                <span className="badge">Chưa nộp</span>
              </li>
            ))}
            {answered.map((m) => {
              const x = answers.get(m.account_id)!;
              return (
                <li className="level-response" key={m.account_id}>
                  <a href={`/teach/review/${encodeURIComponent(x.response_id)}?roster=${encodeURIComponent(classId)}`}>{m.name}</a>
                  <span className="muted small">{vnShort(x.created_at)}</span>
                  <span className={x.reviewed ? "badge ok" : "badge is-near"}>{x.reviewed ? "Đã duyệt" : "Đã nộp"}</span>
                </li>
              );
            })}
          </ul>
        </details>
      )}
    </li>
  );
}

export function NoticeCard({ c, changes }: { c: ClassDetail; changes: Changes }) {
  const [text, setText] = useState("");
  const busy = changes.postNotice.isPending || changes.dropNotice.isPending;

  async function run(change: Promise<unknown>, done: string) {
    try {
      await change;
      setText("");
      notify(done, "ok");
    } catch (error) {
      say(error, true);
    }
  }

  return (
    <section className="card" aria-labelledby="notice-h">
      <div className="card-head">
        <h2 id="notice-h">Thông báo của lớp</h2>
        <Hint text="Một tin ngắn ghim ở đầu trang của lớp, sinh viên chỉ đọc. Ghim tin mới sẽ thay tin cũ." />
      </div>
      {c.notice && (
        <div className="assign-row" id="notice-now">
          <span>
            {c.notice.text}
            <span className="cell-sub">
              {c.notice.by} · {vnShort(c.notice.posted_at)}
            </span>
          </span>
          <button className="button secondary small" type="button" id="notice-off" disabled={busy} onClick={() => void run(changes.dropNotice.mutateAsync(), "Đã gỡ thông báo.")}>
            Gỡ
          </button>
        </div>
      )}
      <form
        id="notice-form"
        className="inline-form"
        onSubmit={(e) => {
          e.preventDefault();
          void run(changes.postNotice.mutateAsync(text), "Đã ghim thông báo.");
        }}
      >
        <label className="field notice-field">
          <span>{c.notice ? "Tin mới" : "Nội dung"}</span>
          <input value={text} required maxLength={NOTICE_MAX} placeholder="Ví dụ: Thứ 6 kiểm tra nói" onChange={(e) => setText(e.target.value)} />
        </label>
        <button className="button secondary" type="submit" disabled={busy || !text.trim()}>
          Ghim
        </button>
      </form>
    </section>
  );
}
