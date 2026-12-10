// One practice attempt, opened from the table of recent ones: listen, and correct what the
// machine said about a word or about the step. The learner then sees "giáo viên đã xem
// lại"; the change is audited and nothing is ever blocked or scored (D025, M18).
import { useState } from "react";
import { localTime } from "../../lib/format";
import { notify } from "../../lib/shell";
import { Icon } from "../../ui/Icon";
import { Dialog } from "../Dialog";
import { Loading } from "../PageHead";
import { loadError, say } from "../support";
import type { AttemptDetail, WordState } from "../types";
import { useAttempt, useOverride } from "./useInsights";

const STATUS_NAMES: Record<WordState, string> = { heard: "máy nghe ra", unsure: "chưa chắc", missed: "máy chưa nghe ra" };
const NEXT_STATUS: Record<WordState, WordState> = { heard: "unsure", unsure: "missed", missed: "heard" };

export function AttemptDialog({ id, onClose }: { id: string | null; onClose: () => void }) {
  const q = useAttempt(id);
  return (
    <Dialog id="attempt-dialog" open={id !== null} onClose={onClose} titleId="attempt-h" wide>
      {q.isPending ? <Loading /> : q.isError ? <p className="error">{loadError(q.error, "lượt luyện này")}</p> : <Body id={id ?? ""} d={q.data} onClose={onClose} />}
    </Dialog>
  );
}

function Body({ id, d, onClose }: { id: string; d: AttemptDetail; onClose: () => void }) {
  const save = useOverride(id);
  const ov = d.override ?? {};
  const machine: Record<string, WordState> = {};
  const start: Record<string, WordState> = {};
  d.result.words.forEach((w) => {
    machine[String(w.index)] = w.status;
    start[String(w.index)] = w.teacher ?? w.status;
  });
  const [words, setWords] = useState(start);
  const [verdict, setVerdict] = useState<"keep" | "pass" | "fail">("passed" in ov && ov.passed != null ? (ov.passed ? "pass" : "fail") : "keep");
  const [note, setNote] = useState(ov.note ?? "");
  const machineName = d.machine_passed ? "Đạt" : "Chưa đạt";
  const found = (d.result.found ?? []).map((f) => f.text).join(", ");
  const missing = (d.result.missing ?? []).join(", ");
  const signals = (d.result.signals ?? []).filter((s) => s.text);

  async function handleSave() {
    const changed: Record<string, WordState> = {};
    Object.keys(words).forEach((i) => {
      const w = words[i];
      if (w && w !== machine[i]) changed[i] = w;
    });
    try {
      await save.mutateAsync({ words: changed, note: note.trim(), passed: verdict === "keep" ? null : verdict === "pass" });
      notify("Đã lưu nhận định. Sinh viên sẽ thấy giáo viên đã xem lại lượt này.", "ok");
      onClose();
    } catch (e) {
      say(e);
    }
  }

  return (
    <>
      <div className="sheet-head">
        <div>
          <p className="eyebrow">
            {d.lesson.title}
            {d.step ? ` · ${d.step.display_title}` : ""}
            {d.round ? ` · lượt ${d.round}` : ""}
          </p>
          <h2 id="attempt-h">
            Lượt luyện của <code>{d.learner}</code>
          </h2>
          <p className="muted">
            {localTime(d.created_at)} · máy nhận định: {machineName}
            {d.overridden_by ? ` · đã sửa bởi ${d.overridden_by}` : ""}
          </p>
        </div>
        <button type="button" className="small secondary" onClick={onClose}>
          Đóng
        </button>
      </div>
      {d.audio_url ? <audio controls preload="metadata" src={d.audio_url} /> : <p className="muted">Bản ghi âm không còn.</p>}
      {d.result.words.length > 0 && (
        <>
          <p className="eyebrow">Từng từ của văn bản · bấm một từ để đổi nhận định</p>
          <p className="read-text marked override-words" lang="en" id="override-words">
            {d.result.words.map((w) => {
              const key = String(w.index);
              const st = words[key] ?? w.status;
              const changed = st !== machine[key];
              return (
                <button
                  key={key}
                  type="button"
                  className={`w ${st}${changed ? " teacher" : ""}`}
                  aria-label={`${w.text}: ${STATUS_NAMES[st]}${changed ? ", giáo viên đã sửa" : ""}`}
                  onClick={() => setWords((cur) => ({ ...cur, [key]: NEXT_STATUS[cur[key] ?? w.status] }))}
                >
                  {w.text}
                </button>
              );
            })}
          </p>
          <ul className="specimen-legend">
            <li>
              <span className="dot heard" aria-hidden="true" />
              Máy nghe ra
            </li>
            <li>
              <span className="dot unsure" aria-hidden="true" />
              Chưa chắc
            </li>
            <li>
              <span className="dot missed" aria-hidden="true" />
              Máy chưa nghe ra
            </li>
            <li>
              <span className="teacher-key" aria-hidden="true" />
              Giáo viên đã sửa
            </li>
          </ul>
        </>
      )}
      {found && (
        <p>
          <b>Máy nghe thấy:</b> <span lang="en">{found}</span>
        </p>
      )}
      {missing && (
        <p>
          <b>Máy chưa nghe thấy:</b> <span lang="en">{missing}</span>
        </p>
      )}
      {signals.length > 0 && (
        <ul className="signal-list plain">
          {signals.map((s, i) => (
            <li key={i}>
              {s.met === true ? "✓" : s.met === false ? "✗" : "·"} {s.text}
            </li>
          ))}
        </ul>
      )}
      {d.result.transcript && (
        <details className="raw-transcript">
          <summary>Máy chép được</summary>
          <p lang="en">{d.result.transcript}</p>
        </details>
      )}
      <fieldset className="verdict-pick">
        <legend>Kết luận của bước</legend>
        {(
          [
            ["keep", `Giữ như máy (${machineName})`],
            ["pass", "Đạt"],
            ["fail", "Chưa đạt"],
          ] as const
        ).map(([value, label]) => (
          <label key={value}>
            <input type="radio" name="verdict" value={value} checked={verdict === value} onChange={() => setVerdict(value)} /> {label}
          </label>
        ))}
      </fieldset>
      <label htmlFor="override-note">Ghi chú cho sinh viên (không bắt buộc)</label>
      <textarea id="override-note" maxLength={500} rows={2} value={note} onChange={(e) => setNote(e.target.value)} />
      <p className="field-hint">Sinh viên thấy «giáo viên đã xem lại» cùng ghi chú này. Mọi sửa đổi được ghi vào nhật ký kiểm toán.</p>
      <div className="button-row">
        <button type="button" disabled={save.isPending} onClick={() => void handleSave()}>
          Lưu nhận định
        </button>
        <button type="button" className="secondary" onClick={onClose}>
          Huỷ
        </button>
      </div>
    </>
  );
}

export const ListenLabel = () => (
  <>
    <Icon name="headphones" />
    <span>Nghe và xem lại</span>
  </>
);
