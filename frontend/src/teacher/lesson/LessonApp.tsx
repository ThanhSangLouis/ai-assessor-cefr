// The lesson builder (D025, M17), moved from static/teach_lesson.js (SCRUM-202).
//
// The working draft is saved as the teacher types (a draft reaches no student), and
// each save returns the linter's warnings, so the list on the left is always about
// the text on screen. Students keep the last published version until "Xuất bản".
// Media (model audio, a picture) is uploaded per step; the draft is saved first so
// the server checks the audio against the text the teacher is looking at. The ids and
// classes are those of the old Jinja page, which the stylesheet and the E2E tests read.
import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { localTime } from "../../lib/format";
import { notify } from "../../lib/shell";
import type { RecorderControl } from "../../student/legacy";
import { Recorder } from "../../student/Recorder";
import { ConfirmProvider, useConfirm } from "../../ui/Confirm";
import { Icon } from "../../ui/Icon";
import {
  DEFAULT_INSTRUCTION,
  FIELDS,
  KIND_GROUPS,
  KIND_ICON,
  KIND_NAMES,
  MAX_STEPS,
  NUMBERS,
  controlOf,
  fieldValue,
  insertAt,
  isEnglish,
  issuesOf,
  labelOf,
  moved,
  newStep,
  stageName,
  takesAudio,
  whereOf,
  withField,
  type Draft,
  type DraftStep,
  type Kind,
  type LessonMeta,
  type LintItem,
  type Loaded,
} from "./steps";
import { LessonError, useLessonChanges, useLessonDraft, type LessonChanges, type Uploaded } from "./useLesson";

/** Waits this long after the last keystroke before saving. */
const SAVE_AFTER_MS = 1200;

type SaveState = { text: string; kind: "" | "pending" | "ok" | "error" };

const savedAt = () =>
  `Đã lưu nháp lúc ${new Date().toLocaleTimeString("vi-VN", { hour: "2-digit", minute: "2-digit" })}`;

/** A failed call says why; a 401 has already sent the browser to the login page. */
function sayError(e: unknown): void {
  if (e instanceof LessonError && e.status === 401) return;
  notify(e instanceof Error ? e.message : "Không lưu được.", "error");
}

export interface LessonAppProps {
  lessonId: string;
  maxSizeMib: string;
}

export function LessonApp(props: LessonAppProps) {
  return (
    <ConfirmProvider>
      <LessonLoader {...props} />
    </ConfirmProvider>
  );
}

function LessonLoader({ lessonId, maxSizeMib }: LessonAppProps) {
  const loaded = useLessonDraft(lessonId);
  if (loaded.isSuccess) return <Builder lessonId={lessonId} maxSizeMib={maxSizeMib} loaded={loaded.data} />;
  if (loaded.isPending) {
    return (
      <Frame lessonId={lessonId} busy head={<Skeleton />}>
        <Tools saveState={{ text: "", kind: "" }} disabled />
      </Frame>
    );
  }
  const forbidden = loaded.error instanceof LessonError && loaded.error.status === 403;
  return (
    <Frame
      lessonId={lessonId}
      head={
        forbidden ? (
          <p className="error">
            Tài khoản này không có quyền soạn bài. <a href="/">Về trang của bạn</a>.
          </p>
        ) : (
          <div className="empty-state">
            <div className="empty-mark" aria-hidden="true">
              ◇
            </div>
            <h2>Không mở được bài học này</h2>
            <p>
              <a href="/teach">Quay lại danh sách lộ trình</a>.
            </p>
          </div>
        )
      }
    />
  );
}

interface FrameProps {
  lessonId: string;
  head: ReactNode;
  busy?: boolean;
  /** The bar's tools; none when the lesson cannot be opened. */
  children?: ReactNode;
}

/** The builder's bar: where the lesson is, and its tools. The layout below it comes with the lesson. */
function Frame({ lessonId, head, busy, children }: FrameProps) {
  return (
    <div id="builder" className="builder" data-lesson-id={lessonId} aria-busy={busy || undefined}>
      <div className="builder-bar" id="builder-bar">
        <header className="builder-head" id="builder-head">
          {head}
        </header>
        {children ?? <div className="builder-tools" id="builder-tools" hidden />}
      </div>
    </div>
  );
}

function Skeleton() {
  return (
    <>
      <div className="skeleton skeleton-title" />
      <div className="skeleton skeleton-line" />
    </>
  );
}

interface ToolsProps {
  saveState: SaveState;
  disabled?: boolean;
  onPreview?: () => void;
  onPublish?: () => void;
}

function Tools({ saveState, disabled, onPreview, onPublish }: ToolsProps) {
  return (
    <div className="builder-tools" id="builder-tools">
      <span className={`save-state ${saveState.kind}`} id="save-state" role="status" aria-live="polite">
        {saveState.text}
      </span>
      <button type="button" className="secondary" id="preview" disabled={disabled} onClick={onPreview}>
        <Icon name="eye" />
        <span>Xem như sinh viên</span>
      </button>
      <button type="button" id="publish" disabled={disabled} onClick={onPublish}>
        <Icon name="upload" />
        <span>Xuất bản</span>
      </button>
    </div>
  );
}

interface BuilderProps {
  lessonId: string;
  maxSizeMib: string;
  loaded: Loaded;
}

function Builder({ lessonId, maxSizeMib, loaded }: BuilderProps) {
  const confirm = useConfirm();
  const changes = useLessonChanges(lessonId);
  const [lesson, setLesson] = useState<Draft>(loaded.lesson);
  const [meta, setMeta] = useState<LessonMeta>(loaded.meta ?? {});
  const [lint, setLint] = useState<LintItem[]>(loaded.lint ?? []);
  const [selected, setSelected] = useState(0);
  const [saveState, setSaveState] = useState<SaveState>({
    text: loaded.meta?.updated_at ? `Lưu lần cuối: ${localTime(loaded.meta.updated_at)}` : "",
    kind: "",
  });

  // The draft as last edited, and the save machinery: one save at a time; a change
  // made during a save triggers one more after it.
  const draft = useRef<Draft>(loaded.lesson);
  const dirty = useRef(false);
  const saving = useRef<Promise<void> | null>(null);
  const again = useRef(false);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);

  useEffect(() => {
    document.title = `${lesson.title} · Soạn bài`;
  }, [lesson.title]);

  async function save(): Promise<void> {
    clearTimeout(timer.current);
    if (saving.current) {
      again.current = true;
      return saving.current;
    }
    if (!dirty.current) return;
    dirty.current = false;
    setSaveState({ text: "Đang lưu…", kind: "pending" });
    const run = (async () => {
      try {
        const answer = await changes.save.mutateAsync(draft.current);
        setLint(answer.lint ?? []);
        setMeta((m) => (m.published_version ? { ...m, draft_changed: true } : m));
        setSaveState({ text: savedAt(), kind: "ok" });
      } catch (e) {
        dirty.current = true;
        setSaveState({ text: "Chưa lưu được", kind: "error" });
        sayError(e);
        throw e;
      }
    })();
    saving.current = run;
    try {
      await run;
    } finally {
      saving.current = null;
      if (again.current) {
        again.current = false;
        if (dirty.current) save().catch(() => {});
      }
    }
  }

  /** Before anything that reads the draft on the server: media, preview, publish. */
  async function flush(): Promise<void> {
    if (saving.current) await saving.current.catch(() => {});
    if (dirty.current) await save();
  }

  /** A change to the draft: drawn now, saved a moment after the last keystroke. */
  function edit(change: (d: Draft) => Draft): void {
    draft.current = change(draft.current);
    setLesson(draft.current);
    dirty.current = true;
    setSaveState({ text: "Có thay đổi chưa lưu", kind: "pending" });
    clearTimeout(timer.current);
    timer.current = setTimeout(() => save().catch(() => {}), SAVE_AFTER_MS);
  }

  /** A change the server already holds (an uploaded medium): drawn, not saved again. */
  function keep(change: (d: Draft) => Draft): void {
    draft.current = change(draft.current);
    setLesson(draft.current);
  }

  // The shortcut below outlives a render; it calls the save of the latest one.
  const saveNow = useRef(save);
  useEffect(() => {
    saveNow.current = save;
  });

  // Ctrl/Cmd+S saves, as in any editor; leaving with unsaved text asks first. The
  // timer of a pending save goes with the page.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "s") {
        e.preventDefault();
        dirty.current = true;
        saveNow.current().catch(() => {});
      }
    };
    const onLeave = (e: BeforeUnloadEvent) => {
      if (dirty.current || saving.current) {
        e.preventDefault();
        e.returnValue = "";
      }
    };
    document.addEventListener("keydown", onKey);
    window.addEventListener("beforeunload", onLeave);
    return () => {
      document.removeEventListener("keydown", onKey);
      window.removeEventListener("beforeunload", onLeave);
      clearTimeout(timer.current);
    };
  }, []);

  const steps = lesson.steps;
  const at = Math.max(0, Math.min(selected, steps.length - 1));
  const step = steps[at] ?? null;

  const updateStep = (i: number, change: (s: DraftStep) => DraftStep, saveIt = true) =>
    (saveIt ? edit : keep)((d) => ({ ...d, steps: d.steps.map((s, j) => (j === i ? change(s) : s)) }));

  /** A medium the server stored for a step, wherever that step is now. */
  const handleUploaded = (stepId: string, change: (s: DraftStep) => DraftStep) => {
    const i = draft.current.steps.findIndex((s) => s.step_id === stepId);
    if (i >= 0) updateStep(i, change, false);
  };

  async function handlePreview() {
    try {
      await flush();
    } catch {
      return;
    }
    window.location.href = `/practice/lessons/${encodeURIComponent(lessonId)}?preview=1`;
  }

  async function handlePublish() {
    try {
      await flush();
    } catch {
      return;
    }
    const warnings = lint.filter((i) => i.level === "warn").length;
    const sure = await confirm({
      title: "Xuất bản bài học?",
      message:
        (warnings ? `Còn ${warnings} cảnh báo soát lỗi. ` : "") + "Sinh viên sẽ thấy bản này ngay; các lượt luyện cũ vẫn giữ nguyên.",
      ok: "Xuất bản",
      icon: "upload",
    });
    if (!sure) return;
    try {
      const { version } = await changes.publish.mutateAsync();
      setMeta((m) => ({ ...m, published_version: version, draft_changed: false }));
      notify(`Đã xuất bản phiên bản ${version}.`, "ok");
    } catch (e) {
      sayError(e);
    }
  }

  function handleAdd(kind: Kind) {
    if (steps.length >= MAX_STEPS) {
      notify("Một bài học có tối đa 12 bước. Tách thành hai bài nếu cần thêm.", "warn");
      return;
    }
    const i = insertAt(steps, kind);
    edit((d) => ({ ...d, steps: [...d.steps.slice(0, i), newStep(kind), ...d.steps.slice(i)] }));
    setSelected(i);
    focusSoon(() => document.querySelector<HTMLElement>("#editor-fields [data-field]"));
  }

  function handleGoToWarning(item: LintItem) {
    const { at: i } = whereOf(steps, item);
    if (i < 0) {
      document.getElementById("f-title")?.focus();
      return;
    }
    setSelected(i);
    focusSoon(() => {
      const field = item.field
        ? document.querySelector<HTMLElement>(`#editor-fields [data-field="${CSS.escape(item.field)}"]`)
        : null;
      const details = field?.closest("details");
      if (details) details.open = true;
      return field ?? document.getElementById("editor-h");
    });
  }

  function handleMove(by: number) {
    const to = at + by;
    if (to < 0 || to >= steps.length) return;
    edit((d) => ({ ...d, steps: moved(d.steps, at, to) }));
    setSelected(to);
  }

  async function handleRemove() {
    if (!step) return;
    const name = step.title || KIND_NAMES[step.kind];
    const sure = await confirm({
      title: `Xoá bước ${at + 1} (${name})?`,
      message: "Lượt luyện đã có của bước này vẫn được giữ.",
      ok: "Xoá bước",
      danger: true,
      icon: "trash",
    });
    if (!sure || draft.current.steps[at]?.step_id !== step.step_id) return;
    edit((d) => ({ ...d, steps: d.steps.filter((_, j) => j !== at) }));
    setSelected(Math.min(at, steps.length - 2));
  }

  return (
    <div id="builder" className="builder" data-lesson-id={lessonId}>
      <div className="builder-bar" id="builder-bar">
        <header className="builder-head" id="builder-head">
          <Head lesson={lesson} meta={meta} unit={loaded.unit.title} path={loaded.path.title} />
        </header>
        <Tools saveState={saveState} onPreview={() => void handlePreview()} onPublish={() => void handlePublish()} />
      </div>

      <div className="builder-layout" id="builder-layout">
        <aside className="builder-side">
          <Rail steps={steps} at={at} lint={lint} onSelect={setSelected} onAdd={handleAdd} />
          <Lint steps={steps} lint={lint} onGo={handleGoToWarning} />
        </aside>

        <div className="builder-main">
          <section className="card builder-meta" aria-labelledby="meta-h">
            <h2 id="meta-h" className="visually-hidden">
              Thông tin bài học
            </h2>
            {/* The lesson's own two fields. Its criterion, pass mark, passage and key words
                are not edited here (SCRUM-172): the draft keeps the values it has. */}
            <div className="f-row meta-row">
              <div className="f">
                <label htmlFor="f-title">Tên bài học</label>
                <input
                  id="f-title"
                  data-lesson-field="title"
                  maxLength={160}
                  autoComplete="off"
                  defaultValue={loaded.lesson.title}
                  onInput={(e) => {
                    const title = e.currentTarget.value;
                    edit((d) => ({ ...d, title }));
                  }}
                />
              </div>
              <div className="f">
                <label htmlFor="f-summary">Tóm tắt cho sinh viên</label>
                <input
                  id="f-summary"
                  data-lesson-field="summary"
                  maxLength={600}
                  autoComplete="off"
                  placeholder="Một câu: bài này luyện nói về điều gì."
                  defaultValue={loaded.lesson.summary ?? ""}
                  onInput={(e) => {
                    const summary = e.currentTarget.value;
                    edit((d) => ({ ...d, summary }));
                  }}
                />
              </div>
            </div>
          </section>

          <section className="card step-editor" id="step-editor" aria-labelledby="editor-h">
            <Editor
              step={step}
              at={at}
              count={steps.length}
              onField={(f, raw) => updateStep(at, (s) => withField(s, f, raw))}
              onMove={handleMove}
              onRemove={() => void handleRemove()}
            />
            <AudioPanel
              step={step}
              maxSizeMib={maxSizeMib}
              flush={flush}
              upload={changes.uploadAudio}
              onRemove={() => updateStep(at, (s) => ({ ...s, model_audio: null, model_audio_url: null }))}
              onUploaded={(stepId, d) => {
                handleUploaded(stepId, (s) => ({ ...s, model_audio: d.media_key, model_audio_url: d.url }));
                setMeta((m) => (m.published_version ? { ...m, draft_changed: true } : m));
              }}
            />
            <ImagePanel
              step={step}
              flush={flush}
              upload={changes.uploadImage}
              onRemove={() => updateStep(at, (s) => ({ ...s, image: null, image_url: null }))}
              onUploaded={(stepId, d) => handleUploaded(stepId, (s) => ({ ...s, image: d.media_key, image_url: d.url }))}
            />
          </section>
        </div>
      </div>
    </div>
  );
}

/** Focus what `find` returns once React has drawn the change that made it. */
function focusSoon(find: () => HTMLElement | null) {
  setTimeout(() => find()?.focus(), 0);
}

/** Where the lesson is, its name and its state. */
interface HeadProps {
  lesson: Draft;
  meta: LessonMeta;
  unit: string;
  path: string;
}

function Head({ lesson, meta, unit, path }: HeadProps) {
  const v = Number(meta.published_version);
  return (
    <>
      <p className="crumb">
        <a href="/teach">Lộ trình luyện</a>
        <span aria-hidden="true">/</span>
        <span>{path}</span>
        <span aria-hidden="true">/</span>
        <span>{unit}</span>
      </p>
      <div className="builder-name">
        <h1>{lesson.title || "Bài học chưa đặt tên"}</h1>
        <span className="band-chip" data-band={lesson.band}>
          {lesson.band}
        </span>
        {!meta.published_version ? (
          <span className="badge state-off">Nháp</span>
        ) : (
          <>
            <span className="badge state-on">Đã xuất bản v{v}</span>
            {meta.draft_changed && <span className="badge state-warn">Có sửa đổi chưa xuất bản</span>}
          </>
        )}
      </div>
    </>
  );
}

interface RailProps {
  steps: DraftStep[];
  at: number;
  lint: LintItem[];
  onSelect: (i: number) => void;
  onAdd: (kind: Kind) => void;
}

function Rail({ steps, at, lint, onSelect, onAdd }: RailProps) {
  const [kind, setKind] = useState<Kind>("read_aloud");
  return (
    <nav className="card builder-steps" aria-labelledby="steps-h">
      <h2 id="steps-h">Các bước</h2>
      <ol className="builder-rail" id="step-list">
        {steps.map((s, i) => {
          const n = issuesOf(lint, s.step_id);
          const now = i === at;
          return (
            <li
              key={s.step_id}
              className={`${now ? "now" : ""}${s.kind === "free" ? " free" : ""}`}
              aria-current={now ? "step" : undefined}
            >
              <button type="button" className="rail-step" data-index={i} onClick={() => onSelect(i)}>
                <span className="rail-mark" aria-hidden="true">
                  <Icon name={KIND_ICON[s.kind]} className="icon rail-icon" />
                </span>
                <span className="rail-text">
                  <span className="rail-title">
                    {i + 1}. {s.title || KIND_NAMES[s.kind]}
                  </span>
                  <span className="rail-stage">{stageName(s.kind)}</span>
                </span>
                {!!n && (
                  <span className="lint-dot" title={`${n} cảnh báo`}>
                    {n}
                  </span>
                )}
              </button>
            </li>
          );
        })}
      </ol>
      <div className="add-step">
        <label className="visually-hidden" htmlFor="add-kind">
          Loại bước cần thêm
        </label>
        <select id="add-kind" value={kind} onChange={(e) => setKind(e.target.value as Kind)}>
          {KIND_GROUPS.map(([label, kinds]) => (
            <optgroup key={label} label={label}>
              {kinds.map((k) => (
                <option key={k} value={k}>
                  {KIND_NAMES[k]}
                </option>
              ))}
            </optgroup>
          ))}
        </select>
        <button type="button" className="secondary" id="add-step" onClick={() => onAdd(kind)}>
          <Icon name="plus" />
          <span>Thêm bước</span>
        </button>
      </div>
    </nav>
  );
}

interface LintProps {
  steps: DraftStep[];
  lint: LintItem[];
  onGo: (item: LintItem) => void;
}

function Lint({ steps, lint, onGo }: LintProps) {
  return (
    <section className="card lint-panel" aria-labelledby="lint-h">
      <h2 id="lint-h">{lint.length ? `Soát lỗi (${lint.length})` : "Soát lỗi"}</h2>
      <ul className="lint-list" id="lint-list">
        {lint.length ? (
          lint.map((item, i) => (
            <li key={i} className={`lint-${item.level}`}>
              <button
                type="button"
                className="lint-item"
                data-step={item.step_id ?? ""}
                data-field={item.field ?? ""}
                onClick={() => onGo(item)}
              >
                <span className="lint-where">{whereOf(steps, item).label}</span> {item.message}
              </button>
            </li>
          ))
        ) : (
          <li className="lint-clear">Không có cảnh báo nào.</li>
        )}
      </ul>
    </section>
  );
}

/**
 * The fields of the step being edited. They are drawn afresh for each step (the key)
 * and keep what the teacher types: the draft takes the parsed value.
 */
interface EditorProps {
  step: DraftStep | null;
  at: number;
  count: number;
  onField: (field: string, raw: string) => void;
  onMove: (by: number) => void;
  onRemove: () => void;
}

function Editor({ step, at, count, onField, onMove, onRemove }: EditorProps) {
  if (!step) {
    return (
      <>
        <div className="editor-top" id="editor-top">
          <h2 id="editor-h">Chưa có bước nào</h2>
        </div>
        <div id="editor-fields">
          <p className="muted">Thêm bước đầu tiên ở cột bên trái.</p>
        </div>
      </>
    );
  }
  const kind = step.kind;
  const numbers = FIELDS[kind].filter((f) => NUMBERS.has(f));
  const others = FIELDS[kind].filter((f) => !NUMBERS.has(f));
  const field = (f: string) => <Field key={`${step.step_id}-${f}`} step={step} field={f} onField={onField} />;
  return (
    <>
      <div className="editor-top" id="editor-top">
        <div className="editor-title">
          <h2 id="editor-h" tabIndex={-1}>
            <span className="editor-kind">
              <Icon name={KIND_ICON[kind]} />
            </span>
            {KIND_NAMES[kind]}
          </h2>
          <p className="muted editor-where">
            <span className="facts">
              <span>
                Bước {at + 1}/{count}
              </span>
              <span>{stageName(kind)}</span>
            </span>
          </p>
        </div>
        <div className="t-actions">
          <button
            type="button"
            className="small secondary icon-only"
            data-move="-1"
            disabled={at === 0}
            aria-label="Đưa bước lên trên"
            onClick={() => onMove(-1)}
          >
            <Icon name="arrow-up" />
          </button>
          <button
            type="button"
            className="small secondary icon-only"
            data-move="1"
            disabled={at === count - 1}
            aria-label="Đưa bước xuống dưới"
            onClick={() => onMove(1)}
          >
            <Icon name="arrow-down" />
          </button>
          <button type="button" className="small secondary" data-remove="1" onClick={onRemove}>
            <Icon name="trash" />
            <span>Xoá bước</span>
          </button>
        </div>
      </div>
      <div id="editor-fields" key={step.step_id}>
        {others.map(field)}
        {!!numbers.length && <div className="field-row numbers">{numbers.map(field)}</div>}
        {/* The two fields every kind shares, folded away: most steps keep the defaults. */}
        <details className="editor-more">
          <summary>Tên bước và hướng dẫn</summary>
          <div className="editor-field">
            <label htmlFor="e-title">Tên bước (để trống thì dùng «{KIND_NAMES[kind]}»)</label>
            <input
              id="e-title"
              data-field="title"
              maxLength={120}
              autoComplete="off"
              defaultValue={step.title}
              onInput={(e) => onField("title", e.currentTarget.value)}
            />
          </div>
          <div className="editor-field">
            <label htmlFor="e-instruction">Hướng dẫn cho sinh viên</label>
            <textarea
              id="e-instruction"
              data-field="instruction"
              rows={2}
              maxLength={600}
              placeholder={DEFAULT_INSTRUCTION[kind]}
              defaultValue={step.instruction}
              onInput={(e) => onField("instruction", e.currentTarget.value)}
            />
          </div>
        </details>
      </div>
    </>
  );
}

interface FieldProps {
  step: DraftStep;
  field: string;
  onField: (field: string, raw: string) => void;
}

function Field({ step, field, onField }: FieldProps) {
  const id = `e-${field}`;
  const control = controlOf(step.kind, field);
  const lang = isEnglish(step.kind, field) ? "en" : undefined;
  const value = fieldValue(step, field);
  const onInput = (e: { currentTarget: { value: string } }) => onField(field, e.currentTarget.value);
  return (
    <div className={`editor-field f-${field}`}>
      <label htmlFor={id}>{labelOf(step.kind, field)}</label>
      {control.as === "textarea" ? (
        <textarea id={id} data-field={field} rows={control.rows} lang={lang} defaultValue={value} onInput={onInput} />
      ) : control.as === "number" ? (
        <input
          id={id}
          data-field={field}
          type="number"
          min={0}
          max={300}
          inputMode="numeric"
          defaultValue={value}
          onInput={onInput}
        />
      ) : (
        <input id={id} data-field={field} autoComplete="off" lang={lang} defaultValue={value} onInput={onInput} />
      )}
    </div>
  );
}

/** The server's check of a model audio against the step's text, for the audio it was made on. */
type Check = (NonNullable<Uploaded["check"]> & { audio: string }) | null;

interface AudioPanelProps {
  step: DraftStep | null;
  maxSizeMib: string;
  flush: () => Promise<void>;
  upload: LessonChanges["uploadAudio"];
  onRemove: () => void;
  onUploaded: (stepId: string, d: Uploaded) => void;
}

/**
 * The model audio of a step the student hears first. One recorder on the page: it
 * stays in place (hidden for other kinds) and starts over for each step.
 */
function AudioPanel({ step, maxSizeMib, flush, upload, onRemove, onUploaded }: AudioPanelProps) {
  const control = useRef<RecorderControl | null>(null);
  const [enabled, setEnabled] = useState<boolean | undefined>(undefined);
  const [check, setCheck] = useState<Check>(null);
  const show = !!step && takesAudio(step.kind);
  const stepId = step?.step_id ?? "";
  const audio = step?.model_audio ?? null;
  // Shown only beside the audio it was made on: another step, or the audio removed, hides it.
  const shown = check && audio && check.audio === audio ? check : null;

  // Whether the server can take a recording at all (it transcodes with ffmpeg).
  useEffect(() => {
    let live = true;
    fetch("/api/v1/health")
      .then((r) => (r.ok ? r.json() : null))
      .then((h: { recording_enabled?: boolean } | null) => live && setEnabled(!!h?.recording_enabled))
      .catch(() => live && setEnabled(false));
    return () => {
      live = false;
    };
  }, []);

  // Another step, or its audio changed: the recorder starts over.
  useEffect(() => {
    control.current?.reset();
    control.current?.repaint();
  }, [stepId, audio]);

  const { mutateAsync } = upload;
  const handleRecorded = useCallback(
    async (blob: Blob, name: string) => {
      if (!stepId) return;
      try {
        await flush();
      } catch {
        return;
      }
      try {
        const d = await mutateAsync({ stepId, audio: blob, name });
        onUploaded(stepId, d);
        setCheck(d.check ? { ...d.check, audio: d.media_key } : null);
        notify("Đã lưu giọng mẫu.", "ok");
      } catch (e) {
        sayError(e);
      }
    },
    [stepId, flush, mutateAsync, onUploaded],
  );

  return (
    <div className="media-panel" id="audio-panel" hidden={!show}>
      <h3>
        <Icon name="volume" />
        Giọng mẫu
      </h3>
      <p className="muted">Ghi giọng bạn đọc đúng văn bản của bước này; sinh viên nghe trước khi đọc.</p>
      <div id="audio-current">
        {step?.model_audio ? (
          <div className="media-current">
            <span className="muted small">Giọng mẫu hiện tại</span>
            <audio controls preload="none" src={step.model_audio_url ?? ""} />
            <button type="button" className="small secondary" id="audio-remove" onClick={onRemove}>
              <Icon name="trash" />
              <span>Bỏ giọng mẫu</span>
            </button>
          </div>
        ) : (
          <p className="muted">Bước này chưa có giọng mẫu.</p>
        )}
      </div>
      <p className={shown?.warning ? "notice notice-warn" : "notice notice-ok"} id="audio-check" hidden={!shown}>
        {shown && (shown.warning || `Máy chép giọng mẫu khớp ${shown.heard}/${shown.total} từ của văn bản.`)}
      </p>
      <form id="model-form" className="model-recorder">
        <Recorder
          submitLabel="Lưu giọng mẫu"
          hint={`Định dạng wav, flac, mp3, m4a hoặc webm, tối đa ${maxSizeMib || 25} MiB.`}
          maxSeconds={Math.max(20, step?.max_seconds ?? 60)}
          enabled={enabled}
          onSubmit={handleRecorded}
          controlRef={control}
          floorSeconds={1}
        />
      </form>
    </div>
  );
}

interface ImagePanelProps {
  step: DraftStep | null;
  flush: () => Promise<void>;
  upload: LessonChanges["uploadImage"];
  onRemove: () => void;
  onUploaded: (stepId: string, d: Uploaded) => void;
}

/** The picture a "describe the picture" step shows. */
function ImagePanel({ step, flush, upload, onRemove, onUploaded }: ImagePanelProps) {
  const file = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const show = step?.kind === "picture";

  async function handleUpload() {
    const chosen = file.current?.files?.[0];
    if (!step) return;
    if (!chosen) {
      notify("Chọn một ảnh trước.", "warn");
      return;
    }
    const stepId = step.step_id;
    setBusy(true);
    try {
      await flush();
    } catch {
      setBusy(false);
      return; // a failed save of the draft is already on screen
    }
    try {
      const d = await upload.mutateAsync({ stepId, file: chosen });
      onUploaded(stepId, d);
      if (file.current) file.current.value = "";
      notify("Đã tải ảnh lên.", "ok");
    } catch (e) {
      sayError(e);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="media-panel" id="image-panel" hidden={!show}>
      <h3>
        <Icon name="image" />
        Ảnh
      </h3>
      <div id="image-current">
        {step?.image ? (
          <>
            <img className="step-image" src={step.image_url ?? ""} alt={step.image_alt || "Ảnh của bước"} />
            <button type="button" className="small secondary" id="image-remove" onClick={onRemove}>
              <Icon name="trash" />
              <span>Bỏ ảnh</span>
            </button>
          </>
        ) : (
          <p className="muted">Bước này chưa có ảnh.</p>
        )}
      </div>
      <label htmlFor="image-file">Ảnh png, jpg hoặc webp, tối đa 3 MiB</label>
      <div className="inline-field">
        <input type="file" id="image-file" ref={file} accept="image/png,image/jpeg,image/webp" />
        <button type="button" className="secondary" id="image-upload" disabled={busy} onClick={() => void handleUpload()}>
          <Icon name="upload" />
          <span>Tải ảnh lên</span>
        </button>
      </div>
    </div>
  );
}
