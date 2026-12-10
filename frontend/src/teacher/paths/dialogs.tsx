// The three forms of the path screen: a path, a unit (a "chặng") and a lesson.
import { useState, type FormEvent } from "react";
import { notify } from "../../lib/shell";
import { Icon } from "../../ui/Icon";
import { BANDS, CRITERIA, TOPICS, asBand } from "../catalog";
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

// ---------------------------------------------------------------- a path

/** `path` is the one being edited, or null for a new one; `open` says whether the sheet shows. */
export function PathDialog({ open, path, onClose }: { open: boolean; path: PathRow | null; onClose: () => void }) {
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
      else await createPath.mutateAsync(body);
      onClose();
      notify(path ? "Đã lưu lộ trình." : "Đã tạo lộ trình. Thêm chặng đầu tiên cho nó.", "ok");
    } catch (error) {
      say(error);
    }
  }

  return (
    <Dialog id="path-dialog" open={open} onClose={onClose} titleId="path-dialog-h">
      <form id="path-form" onSubmit={handleSave}>
        <h2 id="path-dialog-h">{path ? "Sửa thông tin lộ trình" : "Lộ trình mới"}</h2>
        <label htmlFor="path-title">Tên lộ trình</label>
        <input id="path-title" name="title" required maxLength={160} autoComplete="off" defaultValue={path?.title ?? ""} data-autofocus />
        <label htmlFor="path-description">Mô tả cho sinh viên</label>
        <textarea
          id="path-description"
          name="description"
          maxLength={1000}
          defaultValue={path?.description ?? ""}
          placeholder="Lộ trình này dành cho ai, đi từ đâu tới đâu."
        />
        <div className="field-row">
          <div>
            <label htmlFor="path-band-from">Từ band</label>
            <select id="path-band-from" name="band_from" defaultValue={path?.band_from || "A1"}>
              {bandOptions()}
            </select>
          </div>
          <div>
            <label htmlFor="path-band-to">Đến band</label>
            <select id="path-band-to" name="band_to" defaultValue={path?.band_to || "C2"}>
              {bandOptions()}
            </select>
          </div>
        </div>
        <div className="button-row">
          <button type="submit" disabled={createPath.isPending || editPath.isPending}>
            Lưu
          </button>
          <button type="button" className="secondary" onClick={onClose}>
            Huỷ
          </button>
        </div>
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
export function UnitDialog({ open, path, unit, onClose }: { open: boolean; path: PathRow | null; unit: UnitRow | null; onClose: () => void }) {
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
      function: String(data.get("function")).trim(),
      band: asBand(data.get("band")) ?? "A1",
      topic: String(data.get("topic")) || null,
      criterion: String(data.get("criterion")) || null,
    };
    try {
      if (unit) await editUnit.mutateAsync({ unitId: unit.unit_id, body });
      else if (path) await addUnit.mutateAsync({ pathId: path.path_id, body });
      onClose();
      notify("Đã lưu chặng.", "ok");
    } catch (error) {
      say(error);
    }
  }

  return (
    <Dialog id="unit-dialog" open={open} onClose={onClose} titleId="unit-dialog-h">
      <form id="unit-form" onSubmit={handleSave}>
        <h2 id="unit-dialog-h">{unit ? "Sửa chặng" : "Chặng mới"}</h2>
        <label htmlFor="unit-title">Tên chặng</label>
        <input
          id="unit-title"
          name="title"
          required
          maxLength={160}
          autoComplete="off"
          defaultValue={unit?.title ?? ""}
          placeholder="Ví dụ: Kể chuyện và nêu ý kiến"
          data-autofocus
        />
        <label htmlFor="unit-function">Chức năng giao tiếp</label>
        <input
          id="unit-function"
          name="function"
          maxLength={300}
          autoComplete="off"
          defaultValue={unit?.function ?? ""}
          placeholder="Ví dụ: Kể một trải nghiệm theo trình tự, có cảm xúc"
        />
        <div className="field-row">
          <div>
            <label htmlFor="unit-band">Band</label>
            <select id="unit-band" name="band" defaultValue={unit?.band || last || (BANDS[lo] ?? "A1")}>
              {bandOptions((b) => rank(b) < lo || rank(b) > hi)}
            </select>
          </div>
          <div>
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
        <div className="field-row">
          <div>
            <label htmlFor="unit-criterion">Tiêu chí luyện (không bắt buộc)</label>
            <select id="unit-criterion" name="criterion" defaultValue={unit?.criterion ?? ""}>
              <option value="">Không gắn tiêu chí</option>
              {CRITERIA.map(([value, name]) => (
                <option key={value} value={value}>
                  {name}
                </option>
              ))}
            </select>
          </div>
        </div>
        <p className="field-hint">Chặng gắn tiêu chí được gợi ý cho sinh viên có tiêu chí đó yếu nhất trong bài đánh giá gần nhất, ở đúng band.</p>
        <div className="button-row">
          <button type="submit" disabled={addUnit.isPending || editUnit.isPending}>
            Lưu
          </button>
          <button type="button" className="secondary" onClick={onClose}>
            Huỷ
          </button>
        </div>
      </form>
    </Dialog>
  );
}

// ---------------------------------------------------------------- a lesson

interface LessonFields {
  title: string;
  criterion: string;
  summary: string;
  text: string;
  keywords: string;
  prompt: string;
}

const EMPTY: LessonFields = { title: "", criterion: "", summary: "", text: "", keywords: "", prompt: "" };

/** A new lesson in `unit` (its band is the unit's: the select is fixed). */
export function LessonDialog({ open, unit, onClose }: { open: boolean; unit: UnitRow | null; onClose: () => void }) {
  return (
    <Dialog id="lesson-dialog" open={open} onClose={onClose} titleId="lesson-dialog-h" wide>
      {unit && <LessonForm key={unit.unit_id} unit={unit} onClose={onClose} />}
    </Dialog>
  );
}

function LessonForm({ unit, onClose }: { unit: UnitRow; onClose: () => void }) {
  const [f, setF] = useState<LessonFields>(EMPTY);
  const [topic, setTopic] = useState("");
  const offer = useDraftOffer(true);
  const add = useAddLesson();
  const write = useWriteDraft();
  const band = unit.band || "A1";
  const set = (key: keyof LessonFields) => (e: { target: { value: string } }) => setF((prev) => ({ ...prev, [key]: e.target.value }));

  // D075: the language model writes the fields from a few words; the teacher reads and
  // corrects them before creating the lesson. Free for the teacher, a few a day (D107).
  async function handleDraft() {
    if (topic.trim().length < 3) {
      notify("Hãy viết vài chữ về chủ đề của bài.", "error");
      document.getElementById("ai-draft-topic")?.focus();
      return;
    }
    try {
      const d = await write.mutateAsync({ band, criterion: f.criterion || null, topic: topic.trim() });
      setF((prev) => ({ ...prev, title: d.title, summary: d.summary, text: d.model_text, keywords: d.keywords.join(", "), prompt: d.free_prompt }));
      notify("AI đã viết nháp. Đọc lại và sửa trước khi tạo bài.", "ok");
    } catch (error) {
      say(error);
    }
  }

  async function handleCreate(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const body = {
      title: f.title.trim(),
      band: asBand(band) ?? "A1",
      criterion: f.criterion || null,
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

  const available = offer.data?.available === true;
  return (
    <form id="lesson-form" onSubmit={handleCreate}>
      <h2 id="lesson-dialog-h">Bài học mới</h2>
      <p className="muted">
        Viết một đoạn văn mẫu và chọn vài từ khóa: hệ thống dựng sẵn các bước theo luật cố định (đọc to, nhắc lại, chỗ trống, đọc rồi nói lại, từ
        khóa, dàn ý, nói tự do). Bạn sửa từng bước trước khi xuất bản. Để trống đoạn văn thì bài chỉ có bước từ khóa và nói tự do.
      </p>
      {available && (
        <div className="ai-draft" id="ai-draft">
          <label htmlFor="ai-draft-topic">
            <Icon name="sparkle" /> Nhờ AI viết nháp: bài nói về gì?
          </label>
          <div className="ai-draft-row">
            <input
              id="ai-draft-topic"
              maxLength={300}
              autoComplete="off"
              value={topic}
              onChange={(e) => setTopic(e.target.value)}
              placeholder="Ví dụ: kể về món ăn quê nhà, dùng thì quá khứ"
            />
            <button
              type="button"
              className="secondary"
              id="ai-draft-go"
              disabled={write.isPending}
              aria-busy={write.isPending || undefined}
              onClick={handleDraft}
            >
              <Icon name="sparkle" />
              <span>AI viết nháp</span>
            </button>
          </div>
          <p className="field-hint" id="ai-draft-hint">
            {offer.data?.daily
              ? `Miễn phí, hôm nay còn ${offer.data.daily_left}/${offer.data.daily} bản nháp. Bạn đọc lại và sửa trước khi tạo.`
              : "AI điền các ô bên dưới theo band và tiêu chí đã chọn; bạn đọc lại và sửa trước khi tạo."}
          </p>
        </div>
      )}
      <label htmlFor="lesson-title">Tên bài học</label>
      <input id="lesson-title" name="title" required maxLength={160} autoComplete="off" value={f.title} onChange={set("title")} data-autofocus />
      <div className="field-row">
        <div>
          <label htmlFor="lesson-band">
            Band <span className="muted">(theo chặng)</span>
          </label>
          <select id="lesson-band" name="band" disabled value={band}>
            {bandOptions()}
          </select>
        </div>
        <div>
          <label htmlFor="lesson-criterion">Tiêu chí luyện (không bắt buộc)</label>
          <select id="lesson-criterion" name="criterion" value={f.criterion} onChange={set("criterion")}>
            <option value="">Theo chặng</option>
            {CRITERIA.map(([value, name]) => (
              <option key={value} value={value}>
                {name}
              </option>
            ))}
          </select>
        </div>
      </div>
      <label htmlFor="lesson-summary">Tóm tắt cho sinh viên</label>
      <input
        id="lesson-summary"
        name="summary"
        maxLength={600}
        autoComplete="off"
        value={f.summary}
        onChange={set("summary")}
        placeholder="Một câu: bài này luyện nói về điều gì."
      />
      <label htmlFor="lesson-text">Đoạn văn mẫu (tiếng Anh)</label>
      <textarea
        id="lesson-text"
        name="model_text"
        maxLength={3000}
        lang="en"
        rows={6}
        value={f.text}
        onChange={set("text")}
        placeholder="I live in a small apartment near the city center..."
      />
      <p className="field-hint">
        Viết số bằng chữ (twenty, không viết 20) và dùng cách viết Mỹ: máy nghe khớp tốt hơn. Bộ soát lỗi sẽ nhắc khi bạn mở bài.
      </p>
      <label htmlFor="lesson-keywords">Từ khóa, cách nhau bằng dấu phẩy</label>
      <input
        id="lesson-keywords"
        name="keywords"
        maxLength={600}
        lang="en"
        autoComplete="off"
        value={f.keywords}
        onChange={set("keywords")}
        placeholder="apartment, quiet, nearby, friendly"
      />
      <label htmlFor="lesson-prompt">Đề nói tự do (bước cuối)</label>
      <textarea
        id="lesson-prompt"
        name="free_prompt"
        maxLength={600}
        rows={2}
        value={f.prompt}
        onChange={set("prompt")}
        placeholder="Tả một nơi bạn hay đến. Nó ở đâu, có gì, vì sao bạn thích?"
      />
      <div className="button-row">
        <button type="submit" disabled={add.isPending}>
          Tạo và mở trình soạn
        </button>
        <button type="button" className="secondary" onClick={onClose}>
          Huỷ
        </button>
      </div>
    </form>
  );
}
