// "Chọn đề bài" (D076, D093): the prompts of one band, five at a time, drawn at
// random; "Đổi bộ đề" draws a new set. The first prompt shown is the one chosen, so the
// page always has a task to record. A radio group: the arrow keys move and a screen reader
// says which prompt is selected.
import { useEffect, useRef, useState } from "react";
import { Icon } from "../../ui/Icon";
import { pickShown, SHOWN, type Task, windowOf } from "./model";

export function TaskPicker({
  band,
  bands,
  pool,
  pinned,
  chosenId,
  hidden,
  onBand,
  onChoose,
  onGo,
}: {
  band: string;
  bands: string[];
  pool: Task[];
  pinned: Task | undefined;
  chosenId: string | null;
  hidden: boolean;
  onBand: (band: string) => void;
  onChoose: (task: Task) => void;
  onGo: () => void;
}) {
  // Drawn once per band (the parent gives each band its own picker); "Đổi bộ đề" redraws.
  const [shown, setShown] = useState<Task[]>(() => pickShown(pool, pinned));
  const first = shown[0];
  const differentDurations = new Set(shown.map(windowOf)).size > 1;

  // The latest chooser, read when a new set is drawn. Kept out of the effect's dependencies
  // so that choosing a prompt never makes the first one of the set chosen again.
  const chooseRef = useRef(onChoose);
  useEffect(() => {
    chooseRef.current = onChoose;
  });

  // A new set puts its first prompt in front, as the page always has: it is the one chosen.
  useEffect(() => {
    if (first) chooseRef.current(first);
  }, [first]);

  return (
    <section className="st-card sb-choose" id="sb-choose" aria-labelledby="task-h" hidden={hidden}>
      <div className="st-card-top">
        <h2 id="task-h">Chọn đề bài</h2>
        <button
          type="button"
          className="st-link-button"
          id="task-shuffle"
          disabled={pool.length <= SHOWN}
          aria-label="Đổi bộ đề cùng cấp độ"
          onClick={() => setShown(pickShown(pool, undefined))}
        >
          <Icon name="refresh" /> Đổi bộ đề
        </button>
      </div>
      <div id="task-list" aria-live="polite">
        <div className="task-band-bar">
          <div className="task-bands" role="radiogroup" aria-label="Cấp độ đề bài">
            {bands.map((b) => (
              <label key={b} className={`task-band-chip${b === band ? " on" : ""}`}>
                <input type="radio" name="task-band" value={b} checked={b === band} onChange={() => onBand(b)} />
                {b}
              </label>
            ))}
          </div>
        </div>
        <div className="task-grid" role="radiogroup" aria-label="Danh sách đề bài">
          {shown.slice(0, SHOWN).map((t) => (
            <label key={t.task_id} className={`task${chosenId === t.task_id ? " chosen" : ""}`}>
              <input type="radio" name="task-choice" value={t.task_id} checked={chosenId === t.task_id} onChange={() => onChoose(t)} />
              <div className="task-card-main">
                {differentDurations && <span className="task-meta">{windowOf(t)}</span>}
                <p className="task-prompt">{t.prompt_text}</p>
              </div>
              <div className="task-card-indicator" aria-hidden="true">
                <span className="task-check-icon">
                  <svg viewBox="0 0 16 16" width="11" height="11" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round">
                    <polyline points="3.5 8.5 6.5 11.5 12.5 4.5" />
                  </svg>
                </span>
                <span className="radio-indicator" />
              </div>
            </label>
          ))}
        </div>
      </div>
      <div className="sb-go-row">
        <button type="button" className="sb-go" id="sb-go" disabled={!chosenId} onClick={onGo}>
          Nói về đề này <Icon name="arrow-right" />
        </button>
      </div>
    </section>
  );
}
