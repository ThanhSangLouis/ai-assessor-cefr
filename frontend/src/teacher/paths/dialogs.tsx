// The three forms of the path screen: a path, a unit (a "chặng") and a lesson.
import { useState, type FormEvent, type ReactNode } from "react";
import { notify } from "../../lib/shell";
import { Icon } from "../../ui/Icon";
import { BANDS, TOPICS, asBand } from "../catalog";
import { Dialog } from "../Dialog";
import { say } from "../support";
import type { PathRow, UnitRow } from "../types";
import { useAddLesson, useDraftOffer, usePathChanges, useWriteDraft } from "./usePathMutations";

const bandOptions = (disabled?: (band: string) => boolean) =>
  BANDS.map((b) => (
    <option key={b} value={b} disabled={disabled?.(b)} hidden={disabled?.(b)}>
      {b}
    </option>
  ));

// ---------------------------------------------------------------- the sheet's frame

/** The head, body and foot every form sheet shares (SCRUM-182): a title, a close button, and Huỷ beside the action. */
function Sheet({
  titleId,
  title,
  sub,
  onClose,
  action,
  busy,
  children,
}: {
  titleId: string;
  title: string;
  sub?: ReactNode;
  onClose: () => void;
  action: ReactNode;
  busy?: boolean;
  children: ReactNode;
}) {
  return (
    <>
      <div className="sheet-top">
        {sub ? (
          <div>
            <h2 id={titleId}>{title}</h2>
            {sub}
          </div>
        ) : (
          <h2 id={titleId}>{title}</h2>
        )}
        <button type="button" className="icon-only sheet-close" aria-label="Đóng" onClick={onClose}>
          <Icon name="x" />
        </button>
      </div>
      <div className="sheet-body">{children}</div>
      <div className="sheet-foot">
        <button type="button" className="secondary" onClick={onClose}>
          Huỷ
        </button>
        <button type="submit" disabled={busy}>
          {action}
        </button>
      </div>
    </>
  );
}

export interface Made {
  path_id?: string;
  unit_id?: string;
}

// ---------------------------------------------------------------- a path

/** `path` is the one being edited, or null for a new one; `open` says whether the sheet shows. */
export function PathDialog({ open, path, onClose, onMade }: { open: boolean; path: PathRow | null; onClose: () => void; onMade: (made: Made) => void }) {
  const { createPath, editPath } = usePathChanges();

  async function handleSave(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const data = new FormData(e.currentTarget);
    const body = {
      title: String(data.get("title")).trim(),
      description: String(data.get("description")).trim(),
      band_from: asBand(data.get("band_from")) ?? "A1",
      band_to: asBand(data.get("band_to")) ?? "C2",
    };
    try {
      if (path) await editPath.mutateAsync({ pathId: path.path_id, body });
      else onMade((await createPath.mutateAsync(body)) as Made);
      onClose();
      notify(path ? "Đã lưu lộ trình." : "Đã tạo lộ trình. Thêm chặng đầu tiên cho nó.", "ok");
    } catch (error) {
      say(error);
    }
  }

  return (
    <Dialog id="path-dialog" open={open} onClose={onClose} titleId="path-dialog-h" form>
      <form id="path-form" className="sheet-form" onSubmit={handleSave}>
        <Sheet titleId="path-dialog-h" title={path ? "Sửa thông tin lộ trình" : "Lộ trình mới"} onClose={onClose} action="Lưu" busy={createPath.isPending || editPath.isPending}>
          <div className="f">
            <label htmlFor="path-title">Tên lộ trình</label>
            <input id="path-title" name="title" required maxLength={160} autoComplete="off" defaultValue={path?.title ?? ""} placeholder="Ví dụ: Nói tiếng Anh cho lớp K22" data-autofocus />
          </div>
          <div className="f">
            <label htmlFor="path-description">
              Mô tả cho sinh viên <span className="f-opt">(không bắt buộc)</span>
            </label>
            <textarea id="path-description" name="description" maxLength={1000} rows={3} defaultValue={path?.description ?? ""} placeholder="Lộ trình này dành cho ai, đi từ đâu tới đâu." />
          </div>
          <div className="f-row">
            <div className="f">
              <label htmlFor="path-band-from">Từ band</label>
              <select id="path-band-from" name="band_from" defaultValue={path?.band_from || "A1"}>
                {bandOptions()}
              </select>
            </div>
            <div className="f">
              <label htmlFor="path-band-to">Đến band</label>
              <select id="path-band-to" name="band_to" defaultValue={path?.band_to || "C2"}>
                {bandOptions()}
              </select>
            </div>
          </div>
        </Sheet>
      </form>
    </Dialog>
  );
}

// ---------------------------------------------------------------- a unit

/**
 * A unit's band stays inside its path's bands (D074 composes a learner's path from
 * them); a new unit starts at the band of the path's last unit. `unit` is the one being
 * edited, else `path` is the one a new unit is added to.
 */
export function UnitDialog({
  open,
  path,
  unit,
  onClose,
  onMade,
}: {
  open: boolean;
  path: PathRow | null;
  unit: UnitRow | null;
  onClose: () => void;
  onMade: (made: Made) => void;
}) {
  const { addUnit, editUnit } = usePathChanges();
  const rank = (band: string) => (BANDS as readonly string[]).indexOf(band);
  const lo = Math.max(0, rank(path?.band_from ?? "A1"));
  const hi = rank(path?.band_to ?? "C2") < 0 ? BANDS.length - 1 : rank(path?.band_to ?? "C2");
  const last = path?.units.at(-1)?.band ?? null;

  async function handleSave(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const data = new FormData(e.currentTarget);
    const body = {
      title: String(data.get("title")).trim(),
      communicative_function: String(data.get("communicative_function")).trim(),
      band: asBand(data.get("band")) ?? "A1",
      topic: String(data.get("topic")) || null,
    };
    try {
      if (unit) await editUnit.mutateAsync({ unitId: unit.unit_id, body });
      else if (path) {
        const made = (await addUnit.mutateAsync({ pathId: path.path_id, body })) as { unit_id?: string };
        onMade({ path_id: path.path_id, unit_id: made?.unit_id });
      }
      onClose();
      notify("Đã lưu chặng.", "ok");
    } catch (error) {
      say(error);
    }
  }

  return (
    <Dialog id="unit-dialog" open={open} onClose={onClose} titleId="unit-dialog-h" form>
      <form id="unit-form" className="sheet-form" onSubmit={handleSave}>
        <Sheet titleId="unit-dialog-h" title={unit ? "Sửa chặng" : "Chặng mới"} onClose={onClose} action="Lưu" busy={addUnit.isPending || editUnit.isPending}>
          <div className="f">
            <label htmlFor="unit-title">Tên chặng</label>
            <input id="unit-title" name="title" required maxLength={160} autoComplete="off" defaultValue={unit?.title ?? ""} placeholder="Ví dụ: Kể chuyện và nêu ý kiến" data-autofocus />
          </div>
          <div className="f">
            <label htmlFor="unit-function">
              Sinh viên làm được gì sau chặng này <span className="f-opt">(không bắt buộc)</span>
            </label>
            <input
              id="unit-function"
              name="communicative_function"
              maxLength={300}
              autoComplete="off"
              defaultValue={unit?.communicative_function ?? ""}
              placeholder="Ví dụ: Kể một trải nghiệm theo trình tự, có cảm xúc"
            />
          </div>
          <div className="f-row">
            <div className="f">
              <label htmlFor="unit-band">Band</label>
              <select id="unit-band" name="band" defaultValue={unit?.band || last || (BANDS[lo] ?? "A1")}>
                {bandOptions((b) => rank(b) < lo || rank(b) > hi)}
              </select>
            </div>
            <div className="f">
              <label htmlFor="unit-topic">Chủ đề</label>
              <select id="unit-topic" name="topic" defaultValue={unit?.topic ?? ""}>
                <option value="">Không gắn chủ đề</option>
                {Object.entries(TOPICS).map(([value, [name]]) => (
                  <option key={value} value={value}>
                    {name}
                  </option>
                ))}
              </select>
            </div>
          </div>
        </Sheet>
      </form>
    </Dialog>
  );
}

// ---------------------------------------------------------------- a lesson

interface LessonFields {
  title: string;
  summary: string;
  text: string;
  keywords: string;
  prompt: string;
}

const EMPTY: LessonFields = { title: "", summary: "", text: "", keywords: "", prompt: "" };

export interface UnitChoice {
  unit: UnitRow;
  path: PathRow;
}

/**
 * A new lesson. From a unit's "Thêm bài học" the unit is known (`unit`); from "Soạn bài bằng
 * AI" in the page head the teacher picks it (`unit` null, `choices` listed), and the caret
 * starts in the AI box. Its band is the unit's.
 */
export function LessonDialog({
  open,
  unit,
  choices,
  keptUnit,
  onClose,
}: {
  open: boolean;
  unit: UnitRow | null;
  choices: UnitChoice[];
  /** The unit the teacher was last working in, offered first when they have to choose. */
  keptUnit: string | undefined;
  onClose: () => void;
}) {
  return (
    <Dialog id="lesson-dialog" open={open} onClose={onClose} titleId="lesson-dialog-h" wide form>
      {open && <LessonForm key={unit?.unit_id ?? "choose"} unit={unit} choices={choices} keptUnit={keptUnit} onClose={onClose} />}
    </Dialog>
  );
}

function LessonForm({ unit: given, choices, keptUnit, onClose }: { unit: UnitRow | null; choices: UnitChoice[]; keptUnit: string | undefined; onClose: () => void }) {
  const [f, setF] = useState<LessonFields>(EMPTY);
  const [topic, setTopic] = useState("");
  const [chosen, setChosen] = useState(() => (choices.some((c) => c.unit.unit_id === keptUnit) ? (keptUnit ?? "") : (choices[0]?.unit.unit_id ?? "")));
  const offer = useDraftOffer(true);
  const add = useAddLesson();
  const write = useWriteDraft();
  const unit = given ?? choices.find((c) => c.unit.unit_id === chosen)?.unit ?? null;
  const band = unit?.band || "A1";
  const set = (key: keyof LessonFields) => (e: { target: { value: string } }) => setF((prev) => ({ ...prev, [key]: e.target.value }));
  const available = offer.data?.available === true;

  // D075: the language model writes the fields from a few words; the teacher reads and
  // corrects them before creating the lesson. Free for the teacher, a few a day (D107).
  async function handleDraft() {
    if (topic.trim().length < 3) {
      notify("Hãy viết vài chữ về chủ đề của bài.", "error");
      document.getElementById("ai-draft-topic")?.focus();
      return;
    }
    try {
      const d = await write.mutateAsync({ band, criterion: null, topic: topic.trim() });
      setF((prev) => ({ ...prev, title: d.title, summary: d.summary, text: d.model_text, keywords: d.keywords.join(", "), prompt: d.free_prompt }));
      notify("AI đã viết nháp. Đọc lại và sửa trước khi tạo bài.", "ok");
    } catch (error) {
      say(error);
    }
  }

  async function handleCreate(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!unit) return notify("Tạo một lộ trình và một chặng trước khi soạn bài.", "error");
    const body = {
      title: f.title.trim(),
      band: asBand(band) ?? "A1",
      criterion: null,
      summary: f.summary.trim(),
      model_text: f.text.trim(),
      keywords: f.keywords
        .split(",")
        .map((w) => w.trim())
        .filter(Boolean),
      free_prompt: f.prompt.trim(),
    };
    try {
      const d = await add.mutateAsync({ unitId: unit.unit_id, body });
      window.location.href = `/teach/lessons/${encodeURIComponent(d.lesson_id)}`;
    } catch (error) {
      say(error);
    }
  }

  const where = unit ? (
    <p id="lesson-where">
      <span>Chặng {unit.title}</span>{" "}
      {unit.band && (
        <span className="band-chip" data-band={unit.band}>
          {unit.band}
        </span>
      )}
    </p>
  ) : (
    <p id="lesson-where" />
  );

  return (
    <form id="lesson-form" className="sheet-form" onSubmit={handleCreate}>
      <Sheet titleId="lesson-dialog-h" title="Bài học mới" sub={where} onClose={onClose} action="Tạo và mở trình soạn" busy={add.isPending}>
        {/* Opened from the page head: the unit is chosen here. */}
        {!given && (
          <div className="f" id="lesson-unit-field">
            <label htmlFor="lesson-unit">Thêm vào chặng</label>
            <select id="lesson-unit" value={chosen} onChange={(e) => setChosen(e.target.value)}>
              {Array.from(new Set(choices.map((c) => c.path.path_id))).map((pid) => {
                const group = choices.filter((c) => c.path.path_id === pid);
                return (
                  <optgroup key={pid} label={group[0]?.path.title}>
                    {group.map(({ unit: u }) => (
                      <option key={u.unit_id} value={u.unit_id}>
                        {u.title}
                        {u.band ? ` (${u.band})` : ""}
                      </option>
                    ))}
                  </optgroup>
                );
              })}
            </select>
          </div>
        )}
        {available && (
          <div className="ai-draft" id="ai-draft">
            <label htmlFor="ai-draft-topic">
              <Icon name="sparkle" />
              <span>Soạn bằng AI: bài nói về gì?</span>
            </label>
            <div className="ai-draft-row">
              <input
                id="ai-draft-topic"
                maxLength={300}
                autoComplete="off"
                value={topic}
                onChange={(e) => setTopic(e.target.value)}
                placeholder="Ví dụ: kể về món ăn quê nhà, dùng thì quá khứ"
                data-autofocus={!given || undefined}
              />
              <button type="button" id="ai-draft-go" disabled={write.isPending} aria-busy={write.isPending || undefined} onClick={handleDraft}>
                <Icon name="sparkle" />
                <span>AI soạn nháp</span>
              </button>
            </div>
            <p className="f-hint" id="ai-draft-hint">
              {offer.data?.daily
                ? `Miễn phí, hôm nay còn ${offer.data.daily_left}/${offer.data.daily} bản nháp. Bạn đọc lại và sửa trước khi tạo.`
                : "AI điền các ô bên dưới theo band của chặng. Bạn đọc lại và sửa trước khi tạo."}
            </p>
          </div>
        )}
        <div className="f">
          <label htmlFor="lesson-title">Tên bài học</label>
          <input id="lesson-title" name="title" required maxLength={160} autoComplete="off" value={f.title} onChange={set("title")} data-autofocus={(given && !available) || undefined} />
        </div>
        <div className="f">
          <label htmlFor="lesson-summary">
            Tóm tắt cho sinh viên <span className="f-opt">(không bắt buộc)</span>
          </label>
          <input id="lesson-summary" name="summary" maxLength={600} autoComplete="off" value={f.summary} onChange={set("summary")} placeholder="Một câu: bài này luyện nói về điều gì." />
        </div>
        <div className="f">
          <label htmlFor="lesson-text">Đoạn văn mẫu tiếng Anh</label>
          <textarea id="lesson-text" name="model_text" maxLength={3000} lang="en" rows={5} value={f.text} onChange={set("text")} placeholder="I live in a small apartment near the city center..." />
          <p className="f-hint">Các bước đọc to, nhắc lại, điền chỗ trống được dựng từ đoạn này. Viết số bằng chữ (twenty).</p>
        </div>
        <div className="f">
          <label htmlFor="lesson-keywords">Từ khóa</label>
          <input id="lesson-keywords" name="keywords" maxLength={600} lang="en" autoComplete="off" value={f.keywords} onChange={set("keywords")} placeholder="apartment, quiet, nearby, friendly" />
          <p className="f-hint">Cách nhau bằng dấu phẩy.</p>
        </div>
        <div className="f">
          <label htmlFor="lesson-prompt">Đề nói tự do ở bước cuối</label>
          <textarea id="lesson-prompt" name="free_prompt" maxLength={600} rows={2} value={f.prompt} onChange={set("prompt")} placeholder="Tả một nơi bạn hay đến. Nó ở đâu, có gì, vì sao bạn thích?" />
        </div>
        {/* The band is the unit's; kept as a field the scripts read. */}
        <select id="lesson-band" name="band" className="no-enhance" hidden disabled value={band}>
          {bandOptions()}
        </select>
      </Sheet>
    </form>
  );
}
