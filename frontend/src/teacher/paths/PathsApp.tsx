// Teachers author paths, units and lessons (D025, M16). A path is visible to students
// only once published, and a lesson only in its last published version; this screen
// says which is which on every row, so a teacher never wonders what the class is seeing.
// SCRUM-182: a path and a unit fold (the page remembers which are open), the rarer actions of
// a row sit in a small menu, and "Soạn bài bằng AI" opens a lesson from the page head.
import { useEffect, useState } from "react";
import { ApiError } from "../../api/client";
import { notify } from "../../lib/shell";
import { ConfirmProvider, useConfirm } from "../../ui/Confirm";
import { Icon } from "../../ui/Icon";
import { Facts } from "../../ui/Panel";
import { STEP_STAGES, TOPICS } from "../catalog";
import { Loading, PageHead } from "../PageHead";
import { say } from "../support";
import type { LessonRow, PathRow, UnitRow } from "../types";
import { ComposeDialog } from "./Compose";
import { LessonDialog, PathDialog, UnitDialog, type Made, type UnitChoice } from "./dialogs";
import { FOLD_KEY, foldUnits, parseFolds, setOpen, withFirstOpen, type Folds } from "./folds";
import { useDraftOffer, usePathChanges, usePaths } from "./usePathMutations";

/** D074: "Soạn mới" on a class opens the compose dialog with the group's bands. */
function composeAsked(): { open: boolean; from: string; to: string } {
  const asked = new URLSearchParams(window.location.search);
  const known = (v: string | null) => (v && /^(A1|A2|B1|B2|C1|C2)$/.test(v) ? v : "");
  return { open: asked.get("compose") === "1", from: known(asked.get("band_from")), to: known(asked.get("band_to")) };
}

/** The sheet that is open: a path (new or edited), a unit (new in a path, or edited), a lesson in a unit (or one to choose). */
type Sheet =
  | { kind: "path"; path: PathRow | null }
  | { kind: "unit"; path: PathRow | null; unit: UnitRow | null }
  | { kind: "lesson"; unit: UnitRow | null }
  | { kind: "compose" }
  | null;

function keptFolds(): Folds {
  try {
    return parseFolds(localStorage.getItem(FOLD_KEY));
  } catch {
    return parseFolds(null);
  }
}

export function PathsApp() {
  return (
    <ConfirmProvider>
      <Paths />
    </ConfirmProvider>
  );
}

function Paths() {
  const paths = usePaths();
  const offer = useDraftOffer(true);
  const [sheet, setSheet] = useState<Sheet>(() => (composeAsked().open ? { kind: "compose" } : null));
  const [asked] = useState(composeAsked);
  const [folds, setFolds] = useState<Folds>(keptFolds);
  const close = () => setSheet(null);
  const list = paths.data ?? [];
  const shown = withFirstOpen(folds, list[0]?.path_id);
  const ai = offer.data?.available === true;

  useEffect(() => {
    try {
      localStorage.setItem(FOLD_KEY, JSON.stringify(shown));
    } catch {
      /* kept for this page only */
    }
  }, [shown]);

  const fold = (kind: "path" | "unit", id: string) => {
    const open = kind === "path" ? (shown.paths ?? []).includes(id) : shown.units.includes(id);
    setFolds(setOpen(shown, kind, id, !open));
  };
  const made = (m: Made) => {
    let next = shown;
    if (m.path_id) next = setOpen(next, "path", m.path_id, true);
    if (m.unit_id) next = setOpen(next, "unit", m.unit_id, true);
    setFolds(next);
  };

  // The units a lesson can go to, for the dialog opened from the page head.
  const choices: UnitChoice[] = list.flatMap((path) => path.units.map((unit) => ({ unit, path })));
  const openLessonFromHead = () => {
    if (!choices.length) return notify("Tạo một lộ trình và một chặng trước khi soạn bài.", "error");
    setSheet({ kind: "lesson", unit: null });
  };

  const tools = (
    <div className="button-row head-tools">
      {/* One filled button in the head: the AI draft where there is one. */}
      <button type="button" className={ai ? "secondary" : undefined} id="new-path" onClick={() => setSheet({ kind: "path", path: null })}>
        <Icon name="plus" />
        <span>Tạo lộ trình</span>
      </button>
      <button type="button" className="secondary" id="compose-path" onClick={() => setSheet({ kind: "compose" })}>
        <Icon name="layers" />
        <span>Ghép từ bài có sẵn</span>
      </button>
      {/* D075, SCRUM-172: the quickest way to a lesson. Shown once the server says the language model is there. */}
      {ai && (
        <button type="button" id="ai-lesson" onClick={openLessonFromHead}>
          <Icon name="sparkle" />
          <span>Soạn bài bằng AI</span>
        </button>
      )}
    </div>
  );

  return (
    <>
      <PageHead row icon="layers" title="Lộ trình luyện nói" lede="Sinh viên chỉ thấy bản đã xuất bản." tools={tools} />
      <div id="teach-paths" aria-live="polite">
        {paths.isPending ? (
          <Loading />
        ) : paths.isError ? (
          paths.error instanceof ApiError && paths.error.status === 403 ? (
            <p className="error">
              Tài khoản này không có quyền soạn bài. <a href="/">Về trang của bạn</a>.
            </p>
          ) : (
            <p className="error">Không tải được danh sách lộ trình.</p>
          )
        ) : list.length ? (
          list.map((p, i) => <PathCard key={p.path_id} path={p} index={i} folds={shown} onFold={fold} onFoldUnits={() => setFolds(foldUnits(shown, p.units.map((u) => u.unit_id)))} onSheet={setSheet} />)
        ) : (
          <div className="card">
            <div className="empty-state">
              <div className="empty-mark" aria-hidden="true">
                <Icon name="layers" />
              </div>
              <h2>Chưa có lộ trình nào</h2>
              <p>Tạo lộ trình đầu tiên rồi thêm chặng và bài học.</p>
              <div className="button-row">
                <button type="button" onClick={() => setSheet({ kind: "path", path: null })}>
                  Tạo lộ trình
                </button>
              </div>
            </div>
          </div>
        )}
      </div>

      <PathDialog open={sheet?.kind === "path"} path={sheet?.kind === "path" ? sheet.path : null} onClose={close} onMade={made} />
      <UnitDialog open={sheet?.kind === "unit"} path={sheet?.kind === "unit" ? sheet.path : null} unit={sheet?.kind === "unit" ? sheet.unit : null} onClose={close} onMade={made} />
      <LessonDialog open={sheet?.kind === "lesson"} unit={sheet?.kind === "lesson" ? sheet.unit : null} choices={choices} keptUnit={shown.units.find((id) => choices.some((c) => c.unit.unit_id === id))} onClose={close} />
      <ComposeDialog open={sheet?.kind === "compose"} bands={{ from: asked.from, to: asked.to }} onClose={close} />
    </>
  );
}

const facts = (items: (string | false | null | undefined)[]) => (
  <Facts>
    {items.filter(Boolean).map((x) => (
      <span key={String(x)}>{x}</span>
    ))}
  </Facts>
);

/** A small menu of the rarer actions of a row; one at a time, and a click elsewhere or Esc closes it. */
function RowMenu({ label, children }: { label: string; children: () => React.ReactNode }) {
  return (
    <details
      className="row-menu"
      onKeyDown={(e) => {
        if (e.key === "Escape") {
          e.currentTarget.removeAttribute("open");
          e.currentTarget.querySelector("summary")?.focus();
        }
      }}
    >
      <summary className="button small secondary icon-only" aria-label={label}>
        <Icon name="more" />
      </summary>
      <div className="row-menu-list">{children()}</div>
    </details>
  );
}

function MenuItem({ icon, text, onClick }: { icon: string; text: string; onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={(e) => {
        e.currentTarget.closest("details")?.removeAttribute("open");
        onClick();
      }}
    >
      <Icon name={icon} />
      <span>{text}</span>
    </button>
  );
}

// One menu open at a time; a click elsewhere closes it.
if (typeof document !== "undefined") {
  document.addEventListener("click", (e) => {
    document.querySelectorAll<HTMLDetailsElement>("details.row-menu[open]").forEach((d) => {
      if (!d.contains(e.target as Node)) d.open = false;
    });
  });
}

// ---------------------------------------------------------------- a path

interface PathCardProps {
  path: PathRow;
  index: number;
  folds: Folds;
  onFold: (kind: "path" | "unit", id: string) => void;
  onFoldUnits: () => void;
  onSheet: (s: Sheet) => void;
}

function PathCard({ path: p, index, folds, onFold, onFoldUnits, onSheet }: PathCardProps) {
  const { editPath, moveUnit, deleteUnit } = usePathChanges();
  const confirm = useConfirm();
  const all = p.units.flatMap((u) => u.lessons);
  const live = all.filter((l) => l.published_version).length;
  const published = p.status === "published";
  const isOpen = (folds.paths ?? []).includes(p.path_id);
  const someOpen = p.units.some((u) => folds.units.includes(u.unit_id));

  async function handleTogglePath() {
    const ok = await confirm(
      published
        ? { title: `Gỡ xuất bản «${p.title}»?`, message: "Sinh viên sẽ không thấy lộ trình này nữa. Các lượt luyện đã có vẫn được giữ.", ok: "Gỡ xuất bản", danger: true, icon: "eye-off" }
        : { title: `Xuất bản «${p.title}»?`, message: "Sinh viên sẽ thấy các bài đã xuất bản trong lộ trình.", ok: "Xuất bản", icon: "upload" },
    );
    if (!ok) return;
    try {
      await editPath.mutateAsync({ pathId: p.path_id, body: { status: published ? "draft" : "published" } });
      notify(published ? "Đã gỡ xuất bản lộ trình." : "Đã xuất bản lộ trình.", "ok");
    } catch (error) {
      say(error);
    }
  }

  async function handleMove(unit: UnitRow, direction: -1 | 1) {
    try {
      await moveUnit.mutateAsync({ unitId: unit.unit_id, direction });
    } catch (error) {
      say(error);
    }
  }

  async function handleDeleteUnit(unit: UnitRow) {
    const ok = await confirm({ title: `Xoá chặng «${unit.title}»?`, message: "Chặng trống sẽ bị xoá khỏi lộ trình.", ok: "Xoá chặng", danger: true, icon: "trash" });
    if (!ok) return;
    try {
      await deleteUnit.mutateAsync(unit.unit_id);
      notify("Đã xoá chặng.", "ok");
    } catch (error) {
      say(error);
    }
  }

  return (
    <section className={`card t-path${isOpen ? " is-open" : ""}`} aria-labelledby={`path-h-${index}`}>
      <div className="t-path-head">
        <h2 id={`path-h-${index}`}>
          <button type="button" className="t-fold" aria-expanded={isOpen} aria-controls={`path-body-${index}`} onClick={() => onFold("path", p.path_id)}>
            <Icon name="chevron-right" className="icon t-fold-mark" />
            <span className="t-fold-title">{p.title}</span>
          </button>
        </h2>
        <p className="t-path-meta">
          {published ? <span className="badge state-on">Đang xuất bản</span> : <span className="badge state-off">Nháp</span>}
          {facts([p.band_from && p.band_to ? `${p.band_from} → ${p.band_to}` : "", `${p.units.length} chặng`, `${live}/${all.length} bài đã xuất bản`])}
        </p>
        <div className="t-actions">
          <button type="button" className="small secondary" onClick={() => onSheet({ kind: "unit", path: p, unit: null })}>
            <Icon name="plus" />
            <span>Thêm chặng</span>
          </button>
          <button type="button" className="small secondary" onClick={() => onSheet({ kind: "path", path: p })}>
            <Icon name="pencil" />
            <span>Sửa</span>
          </button>
          <button type="button" className={`small${published ? " secondary" : ""}`} disabled={editPath.isPending} onClick={handleTogglePath}>
            <Icon name={published ? "eye-off" : "upload"} />
            <span>{published ? "Gỡ xuất bản" : "Xuất bản"}</span>
          </button>
        </div>
      </div>
      <div className="t-path-body" id={`path-body-${index}`} hidden={!isOpen}>
        {p.description && <p className="muted t-path-about">{p.description}</p>}
        {p.units.length > 1 && (
          <div className="t-path-tools">
            <button type="button" className="link-button" onClick={onFoldUnits}>
              {someOpen ? "Thu gọn mọi chặng" : "Mở mọi chặng"}
            </button>
          </div>
        )}
        {p.units.length ? (
          p.units.map((u) => <UnitBlock key={u.unit_id} unit={u} path={p} isOpen={folds.units.includes(u.unit_id)} onFold={() => onFold("unit", u.unit_id)} onSheet={onSheet} onMove={handleMove} onDelete={handleDeleteUnit} />)
        ) : (
          <p className="muted t-empty">Lộ trình chưa có chặng nào.</p>
        )}
      </div>
    </section>
  );
}

// ---------------------------------------------------------------- a unit and its lessons

function UnitBlock({
  unit: u,
  path,
  isOpen,
  onFold,
  onSheet,
  onMove,
  onDelete,
}: {
  unit: UnitRow;
  path: PathRow;
  isOpen: boolean;
  onFold: () => void;
  onSheet: (s: Sheet) => void;
  onMove: (unit: UnitRow, direction: -1 | 1) => void;
  onDelete: (unit: UnitRow) => void;
}) {
  const topic = TOPICS[u.topic ?? ""];
  const live = u.lessons.filter((l) => l.published_version).length;
  return (
    <div className={`t-unit${isOpen ? " is-open" : ""}`} id={`unit-${u.unit_id}`}>
      <div className="t-unit-head">
        <h3>
          <button type="button" className="t-fold" aria-expanded={isOpen} aria-controls={`unit-body-${u.unit_id}`} onClick={onFold}>
            <Icon name="chevron-right" className="icon t-fold-mark" />
            {u.band && (
              <span className="band-chip" data-band={u.band}>
                {u.band}
              </span>
            )}
            <span className="t-fold-title">{u.title}</span>
          </button>
        </h3>
        <span className="t-unit-meta">{facts([topic?.[0], u.lessons.length ? `${live}/${u.lessons.length} bài đã xuất bản` : "chưa có bài"])}</span>
        <div className="t-actions">
          <button type="button" className="small secondary" onClick={() => onSheet({ kind: "lesson", unit: u })}>
            <Icon name="plus" />
            <span>Thêm bài học</span>
          </button>
          <RowMenu label={`Thao tác khác với chặng ${u.title}`}>
            {() => (
              <>
                <MenuItem icon="pencil" text="Sửa chặng" onClick={() => onSheet({ kind: "unit", path, unit: u })} />
                <MenuItem icon="arrow-up" text="Đưa lên trên" onClick={() => onMove(u, -1)} />
                <MenuItem icon="arrow-down" text="Đưa xuống dưới" onClick={() => onMove(u, 1)} />
                {!u.lessons.length && <MenuItem icon="trash" text="Xoá chặng" onClick={() => onDelete(u)} />}
              </>
            )}
          </RowMenu>
        </div>
      </div>
      <div className="t-unit-body" id={`unit-body-${u.unit_id}`} hidden={!isOpen}>
        {u.communicative_function && <p className="muted t-unit-function">{u.communicative_function}</p>}
        {u.lessons.length ? (
          <ul className="t-lessons">
            {u.lessons.map((l) => (
              <LessonItem key={l.lesson_id} lesson={l} />
            ))}
          </ul>
        ) : (
          <p className="muted t-empty">Chặng này chưa có bài học.</p>
        )}
      </div>
    </div>
  );
}

function LessonItem({ lesson: l }: { lesson: LessonRow }) {
  const { moveLesson, archiveLesson } = usePathChanges();
  const confirm = useConfirm();
  const id = encodeURIComponent(l.lesson_id);

  async function handleMove(direction: -1 | 1) {
    try {
      await moveLesson.mutateAsync({ lessonId: l.lesson_id, direction });
    } catch (error) {
      say(error);
    }
  }

  async function handleArchive() {
    const ok = await confirm({
      title: `Lưu trữ bài «${l.title}»?`,
      message: "Sinh viên sẽ không thấy bài này nữa. Các lượt luyện đã có vẫn được giữ.",
      ok: "Lưu trữ",
      danger: true,
      icon: "archive",
    });
    if (!ok) return;
    try {
      await archiveLesson.mutateAsync(l.lesson_id);
      notify("Đã lưu trữ bài học.", "ok");
    } catch (error) {
      say(error);
    }
  }

  return (
    <li className="t-lesson">
      <a className="t-lesson-link" href={`/teach/lessons/${id}`}>
        {l.title}
      </a>
      <span className="t-steps">
        <span className="mini-ladder" aria-hidden="true">
          {l.kinds.map((k, i) => (
            <i key={i} className={STEP_STAGES[k] ?? "model"} />
          ))}
        </span>
        <span>{Number(l.steps)} bước</span>
      </span>
      <span className="t-state">
        {!l.published_version ? (
          <span className="badge state-off">Nháp</span>
        ) : l.draft_changed ? (
          <span className="badge state-warn">Có sửa đổi chưa xuất bản (v{Number(l.published_version)})</span>
        ) : (
          <span className="badge state-on">Đã xuất bản v{Number(l.published_version)}</span>
        )}
      </span>
      <span className="t-row-actions">
        <a className="button small secondary" href={`/practice/lessons/${id}?preview=1`}>
          <Icon name="eye" />
          Xem thử
        </a>
        <RowMenu label={`Thao tác khác với bài ${l.title}`}>
          {() => (
            <>
              <MenuItem icon="arrow-up" text="Đưa lên trên" onClick={() => handleMove(-1)} />
              <MenuItem icon="arrow-down" text="Đưa xuống dưới" onClick={() => handleMove(1)} />
              <MenuItem icon="archive" text="Lưu trữ" onClick={handleArchive} />
            </>
          )}
        </RowMenu>
      </span>
    </li>
  );
}
