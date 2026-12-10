// "Lớp học" (D054, D071, D075, D109): a teacher's classes and a new class, or one class
// with its members and its teachers, the bands each student studies grouped by the band
// they aim for (D074), and a path to give each group. An administrator sees every class
// and assigns its teachers; a teacher invites students by email or gives out the join
// code, and the student joins by their own act.
import { useState, type FormEvent } from "react";
import { notify } from "../../lib/shell";
import { ConfirmProvider, useConfirm } from "../../ui/Confirm";
import { TableScroll } from "../../ui/TableScroll";
import { Loading, PageHead } from "../PageHead";
import { loadError, say, splitList } from "../support";
import type { ClassDetail, ClassRow, Member } from "../types";
import { groupsOf, type BandGroup } from "./bands";
import { useClassChanges, useClassDetail, useClassList, useCreateClass, usePublishedPaths } from "./useClassMutations";

const LEDE = "Giảng viên duyệt bài của sinh viên trong lớp mình và thêm sinh viên bằng email.";
const teacherNames = (c: ClassRow) => (c.teachers ?? []).map((t) => t.name).join(", ");

export function ClassesApp({ classId, isAdmin }: { classId: string; isAdmin: boolean }) {
  return <ConfirmProvider>{classId ? <ClassView classId={classId} isAdmin={isAdmin} /> : <ClassList isAdmin={isAdmin} />}</ConfirmProvider>;
}

// ---------------------------------------------------------------- the list

function ClassList({ isAdmin }: { isAdmin: boolean }) {
  const list = useClassList();
  const create = useCreateClass();

  async function handleCreate(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget;
    const data = new FormData(form);
    const body: { name: string; teachers?: string[] } = { name: String(data.get("name") ?? "") };
    if (isAdmin) body.teachers = splitList(String(data.get("teachers") ?? ""));
    try {
      const made = await create.mutateAsync(body);
      window.location.assign(`/teach/classes/${encodeURIComponent(made.class_id)}`);
    } catch (error) {
      say(error, true);
    }
  }

  return (
    <>
      <PageHead icon="users" title="Lớp học" lede={LEDE} />
      <section className="card" aria-labelledby="new-h">
        <div className="card-head">
          <h2 id="new-h">Tạo lớp mới</h2>
        </div>
        <form id="new-class" className="inline-form" onSubmit={handleCreate}>
          <label className="field">
            <span>Tên lớp</span>
            <input name="name" maxLength={80} required placeholder="Ví dụ: Tiếng Anh 2 · nhóm 03" />
          </label>
          {isAdmin && (
            <label className="field">
              <span>Email giảng viên, cách nhau bằng dấu phẩy</span>
              <input name="teachers" placeholder="gv.an@truong.edu.vn" />
            </label>
          )}
          <button className="button" type="submit" disabled={create.isPending}>
            Tạo lớp
          </button>
        </form>
      </section>
      {list.isPending ? (
        <Loading />
      ) : list.isError ? (
        <p className="error">{loadError(list.error, "danh sách lớp")}</p>
      ) : (
        <section className="card" aria-labelledby="list-h">
          <div className="card-head">
            <h2 id="list-h">{isAdmin ? "Tất cả lớp" : "Lớp của tôi"}</h2>
          </div>
          {list.data.length ? (
            <ul className="plain-list">
              {list.data.map((c) => (
                <li className="assign-row" key={c.class_id}>
                  <div>
                    <a href={`/teach/classes/${encodeURIComponent(c.class_id)}`}>
                      <b>{c.name}</b>
                    </a>
                    <div className="muted small">
                      {c.members} sinh viên{c.archived ? " · đã lưu trữ" : ""}
                    </div>
                    <div className="muted small">Giảng viên: {teacherNames(c) || "chưa phân công"}</div>
                  </div>
                </li>
              ))}
            </ul>
          ) : (
            <p className="muted">Chưa có lớp nào.</p>
          )}
        </section>
      )}
    </>
  );
}

// ---------------------------------------------------------------- one class

function ClassView({ classId, isAdmin }: { classId: string; isAdmin: boolean }) {
  const q = useClassDetail(classId);
  if (q.isPending)
    return (
      <>
        <PageHead icon="users" title="Lớp học" lede={LEDE} />
        <Loading />
      </>
    );
  if (q.isError)
    return (
      <>
        <PageHead icon="users" title="Lớp học" lede={<a href="/teach/classes">Tất cả lớp</a>} />
        <p className="error">{loadError(q.error, "lớp này")}</p>
      </>
    );
  return <ClassBody c={q.data} classId={classId} isAdmin={isAdmin} />;
}

function ClassBody({ c, classId, isAdmin }: { c: ClassDetail; classId: string; isAdmin: boolean }) {
  const changes = useClassChanges(classId);
  const confirm = useConfirm();
  const groups = groupsOf(c.members);
  const paths = usePublishedPaths(groups.length > 0);

  // Each change says what it did, and says why when it did not (the server's own sentence).
  async function run<T>(change: Promise<T>, done?: (result: T) => void): Promise<void> {
    try {
      const result = await change;
      done?.(result);
    } catch (error) {
      say(error, true);
    }
  }

  async function handleArchive(on: boolean) {
    if (
      on &&
      !(await confirm({
        title: "Lưu trữ lớp này?",
        message: "Giảng viên của lớp sẽ không còn xem bài của sinh viên trong lớp.",
        ok: "Lưu trữ",
        danger: true,
      }))
    )
      return;
    await run(on ? changes.archive.mutateAsync() : changes.restore.mutateAsync(), () => notify(on ? "Đã lưu trữ lớp." : "Đã khôi phục lớp.", "ok"));
  }

  async function handleNewCode() {
    if (c.join_code && !(await confirm({ title: "Đổi mã?", message: "Mã cũ sẽ không dùng được nữa.", ok: "Đổi mã" }))) return;
    await run(changes.newCode.mutateAsync());
  }

  function handleCopy() {
    navigator.clipboard
      ?.writeText(c.join_code ?? "")
      .then(() => notify("Đã sao chép mã.", "ok"))
      .catch(() => {});
  }

  async function handleInvite(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget;
    const people = splitList(String(new FormData(form).get("list") ?? ""));
    if (!people.length) return;
    await run(changes.invite.mutateAsync(people), (d) => {
      form.reset();
      const parts = [isAdmin ? `Đã thêm ${d.added.length}` : `Đã gửi ${d.invited.length} lời mời`];
      if (d.pending?.length) parts.push(`${d.pending.length} đã mời, đang chờ trả lời`);
      if (d.already.length) parts.push(`${d.already.length} đã ở trong lớp`);
      const notStudents = d.not_students ?? [];
      if (notStudents.length) parts.push(`không phải tài khoản sinh viên: ${notStudents.join(", ")}`);
      if (d.unknown.length) parts.push(`không tìm thấy: ${d.unknown.join(", ")}`);
      notify(parts.join(" · "), d.unknown.length || notStudents.length ? "warn" : "ok");
    });
  }

  async function handleAssignTeacher(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget;
    const email = String(new FormData(form).get("email") ?? "").trim();
    await run(changes.assignTeacher.mutateAsync(email), (d) => {
      form.reset();
      notify(d.added ? "Đã phân công giảng viên." : "Giảng viên này đã dạy lớp.", "ok");
    });
  }

  async function handleAssignPath(group: BandGroup, pathId: string) {
    if (!pathId) return notify("Hãy chọn một lộ trình đã xuất bản.", "error");
    const ok = await confirm({
      title: `Giao lộ trình cho nhóm ${group.target}?`,
      message: `Lộ trình riêng của ${group.people.length} sinh viên trong nhóm sẽ được thay.`,
      ok: "Giao lộ trình",
    });
    if (!ok) return;
    await run(changes.assignPath.mutateAsync({ pathId, accountIds: group.people.map((p) => p.account_id) }), (d) =>
      notify(`Đã giao “${d.path_title}” cho ${d.assigned} sinh viên.`, "ok"),
    );
  }

  const invited = c.invited ?? [];
  const noBand = c.members.filter((m) => !m.bands).length;

  return (
    <>
      <PageHead
        icon="users"
        title={c.name}
        lede={
          <>
            {c.archived ? "Lớp đã lưu trữ. " : ""}
            <a href="/teach/classes">Tất cả lớp</a>
          </>
        }
      />
      {/* D108: an archived class gives its teachers no access to its members' work. */}
      {c.archived ? (
        <section className="card class-state" aria-labelledby="state-h">
          <div className="card-head">
            <h2 id="state-h">Lớp đã lưu trữ</h2>
          </div>
          <p className="muted">
            Giảng viên của lớp không xem và không duyệt được bài của sinh viên trong lớp. Kết quả và lịch sử duyệt vẫn giữ nguyên.
          </p>
          <button className="button" type="button" id="class-restore" disabled={changes.restore.isPending} onClick={() => handleArchive(false)}>
            Khôi phục lớp
          </button>
        </section>
      ) : (
        <section className="card join-code-card" aria-labelledby="code-h">
          <div className="card-head">
            <h2 id="code-h">Mã vào lớp</h2>
          </div>
          {c.join_code ? (
            <>
              <p className="join-code" aria-label={`Mã vào lớp ${c.join_code.split("").join(" ")}`}>
                {c.join_code}
              </p>
              <p className="muted small">Sinh viên nhập mã ở trang Lớp của tôi để tự vào lớp.</p>
              <div className="button-row">
                <button className="button secondary small" type="button" id="code-copy" onClick={handleCopy}>
                  Sao chép
                </button>
                <button className="button secondary small" type="button" id="code-new" disabled={changes.newCode.isPending} onClick={handleNewCode}>
                  Đổi mã
                </button>
                <button
                  className="button secondary small"
                  type="button"
                  id="code-off"
                  disabled={changes.codeOff.isPending}
                  onClick={() => run(changes.codeOff.mutateAsync())}
                >
                  Tắt mã
                </button>
              </div>
            </>
          ) : (
            <>
              <p className="muted">Đang tắt. Bật để sinh viên tự vào lớp bằng mã.</p>
              <button className="button secondary" type="button" id="code-new" disabled={changes.newCode.isPending} onClick={handleNewCode}>
                Bật mã vào lớp
              </button>
            </>
          )}
        </section>
      )}

      <section className="card" aria-labelledby="members-h">
        <div className="card-head">
          <h2 id="members-h">Sinh viên ({c.members.length})</h2>
        </div>
        <form id="members-form" className="inline-form" onSubmit={handleInvite}>
          <label className="field">
            <span>{isAdmin ? "Thêm sinh viên theo email" : "Mời sinh viên theo email"}, cách nhau bằng dấu phẩy</span>
            <input name="list" placeholder="an.nguyen@truong.edu.vn, binh.tran@truong.edu.vn" />
          </label>
          <button className="button secondary" type="submit" disabled={changes.invite.isPending}>
            {isAdmin ? "Thêm" : "Gửi lời mời"}
          </button>
        </form>
        {!isAdmin && <p className="muted small">Sinh viên chấp nhận lời mời thì mới vào lớp.</p>}
        {invited.length > 0 && (
          <>
            <h3 className="sub-head">Chờ sinh viên trả lời ({invited.length})</h3>
            <ul className="plain-list">
              {invited.map((m) => (
                <li className="assign-row" key={m.account_id}>
                  <span>
                    {m.name}
                    {m.email && m.email !== m.name && <span className="cell-sub">{m.email}</span>}
                  </span>
                  <button
                    className="button secondary small"
                    type="button"
                    data-withdraw={m.account_id}
                    onClick={() => run(changes.withdraw.mutateAsync(m.account_id))}
                  >
                    Huỷ lời mời
                  </button>
                </li>
              ))}
            </ul>
          </>
        )}
        {c.members.length ? (
          <TableScroll label="Danh sách sinh viên">
            <table>
              <thead>
                <tr>
                  <th>Sinh viên</th>
                  <th>Học theo band</th>
                  <th />
                </tr>
              </thead>
              <tbody>
                {c.members.map((m) => (
                  <tr key={m.account_id}>
                    <td>
                      {m.name}
                      {m.email && m.email !== m.name && <span className="cell-sub">{m.email}</span>}
                    </td>
                    <td>
                      <BandText member={m} />
                    </td>
                    <td>
                      <button
                        className="button secondary small"
                        type="button"
                        data-remove={m.account_id}
                        onClick={() => run(changes.remove.mutateAsync(m.account_id))}
                      >
                        Xoá khỏi lớp
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </TableScroll>
        ) : (
          <p className="muted">Chưa có ai.</p>
        )}
      </section>

      <section className="card" aria-labelledby="teachers-h">
        <div className="card-head">
          <h2 id="teachers-h">Giảng viên ({c.teachers.length})</h2>
        </div>
        <ul className="plain-list">
          {c.teachers.length ? (
            c.teachers.map((t) => (
              <li className="assign-row" key={t.account_id}>
                <span>{t.name}</span>
                {isAdmin && (
                  <button
                    className="button secondary small"
                    type="button"
                    data-unteach={t.account_id}
                    onClick={() => run(changes.unassignTeacher.mutateAsync(t.account_id))}
                  >
                    Bỏ phân công
                  </button>
                )}
              </li>
            ))
          ) : (
            <li className="muted">Chưa phân công giảng viên: chỉ quản trị viên chấm bài của lớp này.</li>
          )}
        </ul>
        {isAdmin && (
          <form id="teachers-form" className="inline-form" onSubmit={handleAssignTeacher}>
            <label className="field">
              <span>Phân công giảng viên theo email</span>
              <input name="email" type="email" placeholder="gv.an@truong.edu.vn" required />
            </label>
            <button className="button secondary" type="submit" disabled={changes.assignTeacher.isPending}>
              Phân công
            </button>
          </form>
        )}
      </section>

      {c.members.length > 0 && (
        <section className="card" aria-labelledby="bands-h">
          <div className="card-head">
            <h2 id="bands-h">Nhóm theo band mục tiêu</h2>
          </div>
          <p className="muted">
            Sinh viên tự chọn band trên trang Lộ trình. Giao lộ trình cho một nhóm sẽ thay lộ trình riêng của từng người trong nhóm.
          </p>
          {groups.length ? (
            <div className="band-groups">
              {groups.map((g) => (
                <GroupRow
                  key={g.target}
                  group={g}
                  published={paths.data}
                  failed={paths.isError}
                  busy={changes.assignPath.isPending}
                  onAssign={handleAssignPath}
                />
              ))}
            </div>
          ) : (
            <p className="muted">Chưa sinh viên nào chọn band.</p>
          )}
          {noBand > 0 && <p className="muted small">{noBand} sinh viên chưa chọn band.</p>}
        </section>
      )}

      {!c.archived && (
        <section className="card class-state" aria-labelledby="archive-h">
          <div className="card-head">
            <h2 id="archive-h">Kết thúc lớp</h2>
          </div>
          <p className="muted">
            Lưu trữ khi lớp đã học xong: giảng viên không còn xem bài của sinh viên trong lớp. Kết quả vẫn giữ, khôi phục được bất cứ lúc nào.
          </p>
          <button
            className="button secondary"
            type="button"
            id="class-archive"
            disabled={changes.archive.isPending}
            onClick={() => handleArchive(true)}
          >
            Lưu trữ lớp
          </button>
        </section>
      )}
    </>
  );
}

function BandText({ member }: { member: Member }) {
  const b = member.bands;
  if (!b) return <span className="muted">chưa chọn</span>;
  const chip = (x: string) => (
    <span className="band-chip" data-band={x}>
      {x}
    </span>
  );
  return (
    <>
      {b.band_from === b.band_to ? (
        chip(b.band_from)
      ) : (
        <>
          {chip(b.band_from)} → {chip(b.band_to)}
        </>
      )}
      {b.assigned_by && <span className="muted small"> · giảng viên giao</span>}
    </>
  );
}

function GroupRow({
  group,
  published,
  failed,
  busy,
  onAssign,
}: {
  group: BandGroup;
  published: { path_id: string; title: string; band_from?: string | null; band_to?: string | null }[] | undefined;
  /** The published paths did not load: the select says so instead of looking empty. */
  failed: boolean;
  busy: boolean;
  onAssign: (group: BandGroup, pathId: string) => void;
}) {
  const [pathId, setPathId] = useState("");
  const id = `assign-${group.target}`;
  return (
    <div className="band-group" data-target={group.target}>
      <span className="band-badge">{group.target}</span>
      <div className="who">
        <b>{group.people.length} sinh viên</b> nhắm tới {group.target}, đang từ {group.from}
        <div className="muted small">{group.people.map((p) => p.name).join(", ")}</div>
      </div>
      <a
        className="button secondary small"
        href={`/teach?compose=1&band_from=${encodeURIComponent(group.from)}&band_to=${encodeURIComponent(group.target)}`}
      >
        Soạn lộ trình cho nhóm
      </a>
      <label className="visually-hidden" htmlFor={id}>
        Lộ trình giao cho nhóm {group.target}
      </label>
      <select id={id} value={pathId} disabled={failed} onChange={(e) => setPathId(e.target.value)}>
        <option value="">{failed ? "Không tải được lộ trình" : "Chọn lộ trình đã xuất bản…"}</option>
        {(published ?? []).map((p) => (
          <option key={p.path_id} value={p.path_id}>
            {p.title} ({p.band_from}–{p.band_to})
          </option>
        ))}
      </select>
      <button
        className="button small"
        type="button"
        data-assign={group.target}
        disabled={busy}
        onClick={() => (failed ? notify("Không tải được danh sách lộ trình. Hãy tải lại trang.", "error", true) : onAssign(group, pathId))}
      >
        Giao cho nhóm
      </button>
    </div>
  );
}
