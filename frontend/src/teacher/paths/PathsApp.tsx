// Teachers author paths, units and lessons (D025, M16). A path is visible to students
// only once published, and a lesson only in its last published version; this screen
// says which is which on every row, so a teacher never wonders what the class is seeing.
import { useRef, useState, type ChangeEvent } from "react";
import { notify } from "../../lib/shell";
import { ConfirmProvider, useConfirm } from "../../ui/Confirm";
import { Icon } from "../../ui/Icon";
import { TableScroll } from "../../ui/TableScroll";
import { STEP_STAGES, TOPICS, practiceName, topicOf } from "../catalog";
import { Loading, PageHead } from "../PageHead";
import { ApiError } from "../../api/client";
import { say } from "../support";
import type { LessonRow, PathRow, UnitRow } from "../types";
import { ComposeDialog } from "./Compose";
import { LessonDialog, PathDialog, UnitDialog } from "./dialogs";
import { usePathChanges, usePaths } from "./usePathMutations";

/** D074: "Soạn lộ trình cho nhóm" on a class opens the compose dialog with the group's bands. */
function composeAsked(): { open: boolean; from: string; to: string } {
  const asked = new URLSearchParams(window.location.search);
  const known = (v: string | null) => (v && /^(A1|A2|B1|B2|C1|C2)$/.test(v) ? v : "");
  return { open: asked.get("compose") === "1", from: known(asked.get("band_from")), to: known(asked.get("band_to")) };
}

/** The sheet that is open: a path (new or edited), a unit (new in a path, or edited), a lesson in a unit. */
type Sheet =
  | { kind: "path"; path: PathRow | null }
  | { kind: "unit"; path: PathRow | null; unit: UnitRow | null }
  | { kind: "lesson"; unit: UnitRow }
  | { kind: "compose" }
  | null;

export function PathsApp() {
  return (
    <ConfirmProvider>
      <Paths />
    </ConfirmProvider>
  );
}

function Paths() {
  const paths = usePaths();
  const changes = usePathChanges();
  const [sheet, setSheet] = useState<Sheet>(() => (composeAsked().open ? { kind: "compose" } : null));
  const [asked] = useState(composeAsked);
  const importFile = useRef<HTMLInputElement>(null);
  const close = () => setSheet(null);

  async function handleImport(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    try {
      await changes.importPath.mutateAsync(JSON.parse(await file.text()) as Record<string, unknown>);
      notify("Đã nhập lộ trình. Lộ trình ở trạng thái nháp cho tới khi bạn xuất bản.", "ok");
    } catch (error) {
      say(error instanceof SyntaxError ? new Error("Tệp không phải JSON hợp lệ.") : error);
    }
  }

  const tools = (
    <div className="button-row teach-tools">
      <button type="button" id="new-path" onClick={() => setSheet({ kind: "path", path: null })}>
        <Icon name="plus" />
        <span>Tạo lộ trình</span>
      </button>
      <button type="button" className="secondary" id="compose-path" onClick={() => setSheet({ kind: "compose" })}>
        <Icon name="sparkle" />
        <span>Ghép từ bài có sẵn</span>
      </button>
      {/* D068: moving paths between installations is rare; kept out of the way. */}
      <details className="tools-more">
        <summary>Nâng cao</summary>
        <button
          type="button"
          className="secondary"
          id="import-path"
          disabled={changes.importPath.isPending}
          onClick={() => importFile.current?.click()}
        >
          <Icon name="upload" />
          <span>Nhập từ tệp JSON</span>
        </button>
        <input ref={importFile} type="file" id="import-file" accept="application/json,.json" hidden onChange={handleImport} />
      </details>
    </div>
  );

  return (
    <>
      <PageHead icon="layers" title="Lộ trình luyện nói" lede="Sinh viên chỉ thấy bản đã xuất bản, cho tới khi bạn xuất bản lại." tools={tools} />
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
        ) : paths.data.length ? (
          paths.data.map((p, i) => <PathCard key={p.path_id} path={p} index={i} onSheet={setSheet} />)
        ) : (
          <div className="card">
            <div className="empty-state">
              <div className="empty-mark" aria-hidden="true">
                ◇
              </div>
              <h2>Chưa có lộ trình nào</h2>
              <p>Tạo lộ trình đầu tiên, hoặc nhập một lộ trình từ tệp JSON.</p>
              <div className="button-row">
                <button type="button" onClick={() => setSheet({ kind: "path", path: null })}>
                  Tạo lộ trình
                </button>
              </div>
            </div>
          </div>
        )}
      </div>

      <PathDialog open={sheet?.kind === "path"} path={sheet?.kind === "path" ? sheet.path : null} onClose={close} />
      <UnitDialog
        open={sheet?.kind === "unit"}
        path={sheet?.kind === "unit" ? sheet.path : null}
        unit={sheet?.kind === "unit" ? sheet.unit : null}
        onClose={close}
      />
      <LessonDialog open={sheet?.kind === "lesson"} unit={sheet?.kind === "lesson" ? sheet.unit : null} onClose={close} />
      <ComposeDialog open={sheet?.kind === "compose"} bands={{ from: asked.from, to: asked.to }} onClose={close} />
    </>
  );
}

// ---------------------------------------------------------------- a path

function PathCard({ path: p, index, onSheet }: { path: PathRow; index: number; onSheet: (s: Sheet) => void }) {
  const { editPath, moveUnit, deleteUnit } = usePathChanges();
  const confirm = useConfirm();
  const all = p.units.flatMap((u) => u.lessons);
  const live = all.filter((l) => l.published_version).length;
  const published = p.status === "published";

  async function handleTogglePath() {
    const ok = await confirm({
      title: published ? "Gỡ xuất bản lộ trình?" : "Xuất bản lộ trình này?",
      message: published
        ? "Sinh viên sẽ không thấy lộ trình này nữa; các lượt luyện đã có vẫn được giữ."
        : "Sinh viên sẽ thấy các bài đã xuất bản trong lộ trình.",
      ok: published ? "Gỡ xuất bản" : "Xuất bản",
      danger: published,
    });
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
    if (!(await confirm({ title: `Xoá chặng «${unit.title}»?`, ok: "Xoá chặng", danger: true }))) return;
    try {
      await deleteUnit.mutateAsync(unit.unit_id);
      notify("Đã xoá chặng.", "ok");
    } catch (error) {
      say(error);
    }
  }

  return (
    <section className="card t-path" aria-labelledby={`path-h-${index}`}>
      <div className="t-path-head">
        <div className="t-path-title">
          <h2 id={`path-h-${index}`}>{p.title}</h2>
          <p className="muted t-path-meta">
            {p.band_from && p.band_to ? `${p.band_from} → ${p.band_to} · ` : ""}
            {p.units.length} chặng · {live}/{all.length} bài đã xuất bản
          </p>
          <div className="unit-tags">
            {published ? (
              <span className="badge state-on">Sinh viên đang thấy lộ trình này</span>
            ) : (
              <span className="badge state-off">Nháp: sinh viên chưa thấy</span>
            )}
          </div>
          {p.description && <p className="muted">{p.description}</p>}
        </div>
        <div className="t-actions">
          <button type="button" className={`small${published ? " secondary" : ""}`} disabled={editPath.isPending} onClick={handleTogglePath}>
            <Icon name={published ? "eye-off" : "upload"} />
            <span>{published ? "Gỡ xuất bản" : "Xuất bản lộ trình"}</span>
          </button>
          <button type="button" className="small secondary" onClick={() => onSheet({ kind: "path", path: p })}>
            <Icon name="pencil" />
            <span>Sửa thông tin</span>
          </button>
          <a className="button small secondary" href={`/api/v1/teach/paths/${encodeURIComponent(p.path_id)}/export`} download>
            <Icon name="download" />
            Xuất JSON
          </a>
          <button type="button" className="small" onClick={() => onSheet({ kind: "unit", path: p, unit: null })}>
            <Icon name="plus" />
            <span>Thêm chặng</span>
          </button>
        </div>
      </div>
      <UnitJump path={p} index={index} />
      {p.units.length ? (
        p.units.map((u) => <UnitBlock key={u.unit_id} unit={u} path={p} onSheet={onSheet} onMove={handleMove} onDelete={handleDeleteUnit} />)
      ) : (
        <p className="muted t-empty">Lộ trình chưa có chặng nào.</p>
      )}
    </section>
  );
}

/** A long path (24 units) needs a way to its middle without scrolling past everything above it. */
function UnitJump({ path: p, index }: { path: PathRow; index: number }) {
  if (p.units.length < 6) return null;
  function handleJump(e: ChangeEvent<HTMLSelectElement>) {
    const target = e.target.value ? document.getElementById(e.target.value) : null;
    if (!target) return;
    target.scrollIntoView({ behavior: "smooth", block: "start" });
    target.setAttribute("tabindex", "-1");
    target.focus({ preventScroll: true });
  }
  return (
    <div className="unit-jump">
      <label htmlFor={`unit-jump-${index}`}>Đi tới chặng</label>
      {/* Always back on the prompt: it is a way to go, not a value to keep. */}
      <select id={`unit-jump-${index}`} value="" onChange={handleJump}>
        <option value="">Chọn chặng…</option>
        {p.units.map((u, k) => (
          <option key={u.unit_id} value={`unit-${u.unit_id}`}>
            {k + 1}. {u.title}
            {u.band ? ` (${u.band})` : ""}
          </option>
        ))}
      </select>
    </div>
  );
}

// ---------------------------------------------------------------- a unit and its lessons

function UnitBlock({
  unit: u,
  path,
  onSheet,
  onMove,
  onDelete,
}: {
  unit: UnitRow;
  path: PathRow;
  onSheet: (s: Sheet) => void;
  onMove: (unit: UnitRow, direction: -1 | 1) => void;
  onDelete: (unit: UnitRow) => void;
}) {
  const topic = TOPICS[u.topic ?? ""];
  return (
    <div className={`t-unit topic-${topicOf(u)}`} id={`unit-${u.unit_id}`}>
      <div className="t-unit-head">
        <span className="unit-icon">
          <Icon name={topic ? topic[1] : "layers"} />
        </span>
        <div className="t-unit-title">
          <div className="unit-tags">
            {u.band && (
              <span className="badge band-badge" data-band={u.band}>
                {u.band}
              </span>
            )}
            {topic && <span className="badge topic-badge">{topic[0]}</span>}
            {u.criterion && <span className="badge">{practiceName(u.criterion)}</span>}
          </div>
          <h3>{u.title}</h3>
          {u.function && <p className="muted">{u.function}</p>}
        </div>
        <div className="t-actions">
          <button type="button" className="small secondary icon-only" aria-label={`Đưa chặng ${u.title} lên trên`} onClick={() => onMove(u, -1)}>
            <Icon name="arrow-up" />
          </button>
          <button type="button" className="small secondary icon-only" aria-label={`Đưa chặng ${u.title} xuống dưới`} onClick={() => onMove(u, 1)}>
            <Icon name="arrow-down" />
          </button>
          <button type="button" className="small secondary" onClick={() => onSheet({ kind: "unit", path, unit: u })}>
            <Icon name="pencil" />
            <span>Sửa chặng</span>
          </button>
          {!u.lessons.length && (
            <button type="button" className="small secondary" onClick={() => onDelete(u)}>
              <Icon name="trash" />
              <span>Xoá chặng</span>
            </button>
          )}
          <button type="button" className="small" onClick={() => onSheet({ kind: "lesson", unit: u })}>
            <Icon name="plus" />
            <span>Thêm bài học</span>
          </button>
        </div>
      </div>
      {u.lessons.length ? (
        <TableScroll>
          <table className="t-lessons">
            <thead>
              <tr>
                <th scope="col">Bài học</th>
                <th scope="col">Các bước</th>
                <th scope="col">Trạng thái</th>
                <th scope="col">
                  <span className="visually-hidden">Thao tác</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {u.lessons.map((l) => (
                <LessonRowView key={l.lesson_id} lesson={l} />
              ))}
            </tbody>
          </table>
        </TableScroll>
      ) : (
        <p className="muted t-empty">Chặng này chưa có bài học.</p>
      )}
    </div>
  );
}

function LessonRowView({ lesson: l }: { lesson: LessonRow }) {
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
      message: "Sinh viên sẽ không thấy bài này nữa; các lượt luyện đã có vẫn được giữ.",
      ok: "Lưu trữ",
      danger: true,
    });
    if (!ok) return;
    try {
      await archiveLesson.mutateAsync(l.lesson_id);
      notify("Đã lưu trữ bài học.", "ok");
    } catch (error) {
      say(error);
    }
  }

  // One visible action; the rest sit in a small menu that closes once one is chosen.
  const item = (label: string, icon: string, run: () => void) => (
    <button
      type="button"
      className="small secondary"
      onClick={(e) => {
        e.currentTarget.closest("details")?.removeAttribute("open");
        run();
      }}
    >
      <Icon name={icon} />
      <span>{label}</span>
    </button>
  );

  return (
    <tr>
      <td>
        <a className="t-lesson-link" href={`/teach/lessons/${id}`}>
          {l.title}
        </a>
        <div className="muted">
          {l.band}
          {l.criterion ? ` · ${practiceName(l.criterion)}` : ""}
        </div>
      </td>
      <td className="t-steps">
        <span className="mini-ladder" aria-hidden="true">
          {l.kinds.map((k, i) => (
            <i key={i} className={STEP_STAGES[k] ?? "model"} />
          ))}
        </span>{" "}
        <span className="muted">{Number(l.steps)} bước</span>
      </td>
      <td>
        {l.published_version ? (
          <>
            <span className="badge state-on">Đã xuất bản v{Number(l.published_version)}</span>
            {l.draft_changed && (
              <>
                {" "}
                <span className="badge state-warn">Có sửa đổi chưa xuất bản</span>
              </>
            )}
          </>
        ) : (
          <span className="badge state-off">Chưa xuất bản</span>
        )}
      </td>
      <td>
        <div className="t-row-actions">
          <a className="button small secondary" href={`/practice/lessons/${id}?preview=1`}>
            <Icon name="eye" />
            Xem thử
          </a>
          <details className="row-menu">
            <summary className="button small secondary icon-only" aria-label={`Thao tác khác với bài ${l.title}`}>
              <Icon name="more" />
            </summary>
            <div className="row-menu-list">
              {item("Đưa lên trên", "arrow-up", () => handleMove(-1))}
              {item("Đưa xuống dưới", "arrow-down", () => handleMove(1))}
              {item("Lưu trữ", "archive", handleArchive)}
            </div>
          </details>
        </div>
      </td>
    </tr>
  );
}
