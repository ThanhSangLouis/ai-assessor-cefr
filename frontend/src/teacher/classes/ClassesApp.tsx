// "Lớp học" (D054, D071, D075, D109): a teacher's classes and a new class, or one class
// with its members and its teachers, the bands each student studies grouped by the band
// they aim for (D074), and a path to give each group. An administrator sees every class
// and assigns its teachers; a teacher invites students by email or gives out the join
// code, and the student joins by their own act. SCRUM-182: people are picked as tags,
// a sentence that explains a card sits behind an info mark, and a class opens onto its own
// numbers and waiting responses. D119/SCRUM-187: each student's current level opens onto the
// responses it was read from.
import { useRef, useState, type FormEvent } from "react";
import { localTime } from "../../lib/format";
import { notify } from "../../lib/shell";
import { ConfirmProvider, useConfirm } from "../../ui/Confirm";
import { Icon } from "../../ui/Icon";
import { TableScroll } from "../../ui/TableScroll";
import { Hint } from "../Hint";
import { Loading, PageHead } from "../PageHead";
import { TablePager, usePaging } from "../Paging";
import { PeoplePicker, type PeoplePickerHandle } from "../PeoplePicker";
import { loadError, say } from "../support";
import type { ClassDetail, ClassRow, Member } from "../types";
import { AssignedCard, NoticeCard } from "./ClassAsks";
import { NO_BAND, groupsWithNone, type BandGroup } from "./bands";
import { splitByArchived } from "./listGroups";
import { statusName } from "../../student/legacy";
import { useClassChanges, useClassDetail, useClassList, useCreateClass, useMemberResponses, usePublishedPaths } from "./useClassMutations";

const LEDE = "Giảng viên duyệt bài của sinh viên trong lớp mình và thêm sinh viên bằng email.";
const teacherNames = (c: ClassRow) => (c.teachers ?? []).map((t) => t.name).join(", ");
const comma = (v: number) => Number(v).toFixed(2).replace(".", ",");

export function ClassesApp({ classId, isAdmin }: { classId: string; isAdmin: boolean }) {
  return <ConfirmProvider>{classId ? <ClassView classId={classId} isAdmin={isAdmin} /> : <ClassList isAdmin={isAdmin} />}</ConfirmProvider>;
}

// ---------------------------------------------------------------- the list

function ClassList({ isAdmin }: { isAdmin: boolean }) {
  const list = useClassList();
  const create = useCreateClass();
  const teachers = useRef<PeoplePickerHandle>(null);

  async function handleCreate(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const data = new FormData(e.currentTarget);
    const body: { name: string; teachers?: string[] } = { name: String(data.get("name") ?? "") };
    if (isAdmin) {
      const emails = teachers.current?.emails();
      if (!emails) return;
      body.teachers = emails;
    }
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
            <input name="name" maxLength={80} required placeholder="Ví dụ: Tiếng Anh 2, nhóm 03" />
          </label>
          {isAdmin && <PeoplePicker ref={teachers} label="Giảng viên" placeholder="Tìm theo tên hoặc email" role="teacher" isAdmin free={false} />}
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
          {list.data.length ? <GroupedClasses rows={list.data} /> : <p className="muted">Chưa có lớp nào.</p>}
        </section>
      )}
    </>
  );
}

/**
 * SCRUM-229: the classes still running first, then the archived ones (D108) folded away
 * under their count; a class moves group when it is archived or restored. Each group pages
 * on its own, so a page never mixes the two.
 */
export function GroupedClasses({ rows }: { rows: ClassRow[] }) {
  const { active, archived } = splitByArchived(rows);
  return (
    <>
      <h3 className="class-group-h" id="active-h">
        Đang hoạt động <span className="count">({active.length})</span>
      </h3>
      {active.length ? (
        <ClassRows rows={active} label="Trang danh sách lớp" />
      ) : (
        <p className="muted" id="no-active">
          Không có lớp đang hoạt động. Lớp đã lưu trữ nằm ở mục bên dưới; mở lớp để khôi phục.
        </p>
      )}
      {archived.length > 0 && (
        <details className="class-archived" id="archived-classes">
          <summary>
            Đã lưu trữ <span className="count">({archived.length})</span>
          </summary>
          <p className="muted">Giảng viên không còn xem hay duyệt bài của học viên trong các lớp này. Mở một lớp để khôi phục.</p>
          <ClassRows rows={archived} label="Trang danh sách lớp đã lưu trữ" />
        </details>
      )}
    </>
  );
}

/** SCRUM-212: every class on the list, 25 a page. */
function ClassRows({ rows, label }: { rows: ClassRow[]; label: string }) {
  const paging = usePaging(rows);
  return (
    <>
      <ul className="open-rows">
        {paging.shown.map((c) => (
          <li key={c.class_id}>
            <a className="open-row" href={`/teach/classes/${encodeURIComponent(c.class_id)}`}>
              <span className="open-row-mark">
                <Icon name="users" />
              </span>
              <span className="open-row-main">
                <b>{c.name}</b>
                {c.archived && <span className="badge state-off"> Đã lưu trữ</span>}
                <span className="open-row-meta">{teacherNames(c) || "Chưa phân công giảng viên"}</span>
              </span>
              <span className="open-row-count">
                <b>{c.members}</b> sinh viên
              </span>
              <Icon name="chevron-right" />
            </a>
          </li>
        ))}
      </ul>
      <TablePager at={paging.at} pages={paging.pages} total={rows.length} from={paging.from} count={paging.shown.length} onPage={paging.setPage} label={label} />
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
  const groups = groupsWithNone(c.members);
  const paths = usePublishedPaths(groups.length > 0);
  const members = useRef<PeoplePickerHandle>(null);
  const teachers = useRef<PeoplePickerHandle>(null);
  const invited = c.invited ?? [];
  const [renaming, setRenaming] = useState(false);

  // Each change says what it did, and says why when it did not (the server's own sentence).
  async function run<T>(change: Promise<T>, done?: (result: T) => void): Promise<void> {
    try {
      const result = await change;
      done?.(result);
    } catch (error) {
      say(error, true);
    }
  }

  async function handleRename(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const name = String(new FormData(e.currentTarget).get("name") ?? "");
    await run(changes.rename.mutateAsync(name), () => {
      setRenaming(false);
      notify("Đã đổi tên lớp.", "ok");
    });
  }

  async function handleArchive(on: boolean) {
    if (
      on &&
      !(await confirm({
        title: "Lưu trữ lớp này?",
        message: "Giảng viên của lớp sẽ không còn xem bài của sinh viên trong lớp. Khôi phục được bất cứ lúc nào.",
        ok: "Lưu trữ lớp",
        icon: "archive",
      }))
    )
      return;
    await run(on ? changes.archive.mutateAsync() : changes.restore.mutateAsync(), () => notify(on ? "Đã lưu trữ lớp." : "Đã khôi phục lớp.", "ok"));
  }

  async function handleNewCode() {
    if (c.join_code && !(await confirm({ title: "Đổi mã vào lớp?", message: "Mã cũ sẽ không dùng được nữa.", ok: "Đổi mã", icon: "key" }))) return;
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
    const people = members.current?.emails();
    if (!people || !people.length) return;
    await run(changes.invite.mutateAsync(people), (d) => {
      members.current?.clear();
      const parts = [isAdmin ? `Đã thêm ${d.added.length}` : `Đã gửi ${d.invited.length} lời mời`];
      if (d.pending?.length) parts.push(`${d.pending.length} đã mời, đang chờ trả lời`);
      if (d.already.length) parts.push(`${d.already.length} đã ở trong lớp`);
      const notStudents = d.not_students ?? [];
      if (notStudents.length) parts.push(`không phải tài khoản sinh viên: ${notStudents.join(", ")}`);
      if (d.unknown.length) parts.push(`không tìm thấy: ${d.unknown.join(", ")}`);
      notify(parts.join("; "), d.unknown.length || notStudents.length ? "warn" : "ok");
    });
  }

  async function handleAssignTeacher(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const emails = teachers.current?.emails();
    if (!emails || !emails.length) return;
    // One request per teacher: the API assigns one at a time and says why it refuses.
    let added = 0;
    let done = 0;
    for (const email of emails) {
      try {
        const d = await changes.assignTeacher.mutateAsync(email);
        done += 1;
        if (d.added) added += 1;
      } catch (error) {
        say(error, true);
        break;
      }
    }
    if (!done) return;
    teachers.current?.clear();
    notify(added ? `Đã phân công ${added} giảng viên.` : "Giảng viên đã dạy lớp này.", "ok");
  }

  async function handleAssignPath(group: BandGroup, pathId: string, pathTitle: string) {
    if (!pathId) return notify("Hãy chọn một lộ trình đã xuất bản.", "error");
    const ok = await confirm({
      title: `Giao lộ trình cho ${group.people.length} sinh viên?`,
      message: `“${pathTitle}” sẽ thay lộ trình riêng của ${group.people.map((p) => p.name).join(", ")}.`,
      ok: "Giao lộ trình",
      icon: "layers",
    });
    if (!ok) return;
    await run(changes.assignPath.mutateAsync({ pathId, accountIds: group.people.map((p) => p.account_id) }), (d) =>
      notify(`Đã giao “${d.path_title}” cho ${d.assigned} sinh viên.`, "ok"),
    );
  }

  // SCRUM-182: from a class to its own numbers and its own waiting responses.
  // D108: an archived class gives its teachers neither, so the links go with it.
  const own = `?class=${encodeURIComponent(c.class_id)}`;

  return (
    <>
      <PageHead
        icon="users"
        title={c.name}
        lede={
          <>
            <a className="back-link" href="/teach/classes">
              <Icon name="chevron-left" />
              {isAdmin ? "Tất cả lớp" : "Lớp của tôi"}
            </a>
            {!c.archived && (
              <span className="class-ways">
                <a className="open-link" href={`/teach/stats${own}`}>
                  <Icon name="chart" />
                  Thống kê lớp này
                </a>
                <a className="open-link" href={`/teach/review${own}`}>
                  <Icon name="inbox" />
                  Bài chờ duyệt của lớp
                </a>
              </span>
            )}
          </>
        }
        tools={
          !renaming && (
            <button className="button secondary" type="button" id="class-rename" onClick={() => setRenaming(true)}>
              <Icon name="pencil" />
              Đổi tên lớp
            </button>
          )
        }
      />
      {renaming && (
        <section className="card" aria-labelledby="rename-h">
          <div className="card-head">
            <h2 id="rename-h">Đổi tên lớp</h2>
          </div>
          <form id="rename-form" className="inline-form" onSubmit={handleRename}>
            <label className="field">
              <span>Tên lớp</span>
              <input name="name" maxLength={80} required autoFocus defaultValue={c.name} />
            </label>
            <button className="button" type="submit" disabled={changes.rename.isPending}>
              Lưu
            </button>
            <button className="button secondary" type="button" onClick={() => setRenaming(false)}>
              Huỷ
            </button>
          </form>
        </section>
      )}
      {/* D108: an archived class gives its teachers no access to its members' work. */}
      {c.archived ? (
        <section className="card class-state" aria-labelledby="state-h">
          <div className="card-head">
            <h2 id="state-h">Lớp đã lưu trữ</h2>
            <Hint text="Giảng viên của lớp không xem và không duyệt được bài của sinh viên trong lớp. Kết quả và lịch sử duyệt vẫn giữ nguyên." />
            <button className="button head-action" type="button" id="class-restore" disabled={changes.restore.isPending} onClick={() => handleArchive(false)}>
              Khôi phục lớp
            </button>
          </div>
        </section>
      ) : (
        <section className="card join-code-card" aria-labelledby="code-h">
          <div className="card-head">
            <h2 id="code-h">Mã vào lớp</h2>
            <Hint text="Sinh viên nhập mã này ở trang Lớp của tôi để tự vào lớp." />
            {!c.join_code && (
              <button className="button secondary head-action" type="button" id="code-new" disabled={changes.newCode.isPending} onClick={handleNewCode}>
                Bật mã vào lớp
              </button>
            )}
          </div>
          {c.join_code ? (
            <>
              <p className="join-code" aria-label={`Mã vào lớp ${c.join_code.split("").join(" ")}`}>
                {c.join_code}
              </p>
              <div className="button-row">
                <button className="button secondary small" type="button" id="code-copy" onClick={handleCopy}>
                  Sao chép
                </button>
                <button className="button secondary small" type="button" id="code-new" disabled={changes.newCode.isPending} onClick={handleNewCode}>
                  Đổi mã
                </button>
                <button className="button secondary small" type="button" id="code-off" disabled={changes.codeOff.isPending} onClick={() => run(changes.codeOff.mutateAsync())}>
                  Tắt mã
                </button>
              </div>
            </>
          ) : (
            <p className="muted">Đang tắt.</p>
          )}
        </section>
      )}

      {!c.archived && (
        <>
          <AssignedCard c={c} changes={changes} />
          <NoticeCard c={c} changes={changes} />
        </>
      )}

      <section className="card" aria-labelledby="members-h">
        <div className="card-head">
          <h2 id="members-h">Sinh viên ({c.members.length})</h2>
          {!isAdmin && <Hint text="Sinh viên chấp nhận lời mời thì mới vào lớp." />}
        </div>
        <form id="members-form" className="inline-form" onSubmit={handleInvite}>
          <PeoplePicker
            ref={members}
            label={isAdmin ? "Thêm sinh viên" : "Mời sinh viên theo email"}
            placeholder={isAdmin ? "Tìm theo tên hoặc email, hoặc dán danh sách email" : "Nhập hoặc dán email"}
            role="student"
            isAdmin={isAdmin}
            skip={[...c.members, ...invited].map((m) => m.account_id)}
          />
          <button className="button secondary" type="submit" disabled={changes.invite.isPending}>
            {isAdmin ? "Thêm" : "Gửi lời mời"}
          </button>
        </form>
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
                  <button className="button secondary small" type="button" data-withdraw={m.account_id} onClick={() => run(changes.withdraw.mutateAsync(m.account_id))}>
                    Huỷ lời mời
                  </button>
                </li>
              ))}
            </ul>
          </>
        )}
        {c.members.length ? (
          <MemberTable members={c.members} classId={classId} archived={!!c.archived} onRemove={(id) => run(changes.remove.mutateAsync(id))} />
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
                  <button className="button secondary small" type="button" data-unteach={t.account_id} onClick={() => run(changes.unassignTeacher.mutateAsync(t.account_id))}>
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
            <PeoplePicker ref={teachers} label="Phân công giảng viên" placeholder="Tìm theo tên hoặc email" role="teacher" isAdmin free={false} skip={c.teachers.map((t) => t.account_id)} />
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
            <Hint text="Mỗi sinh viên tự chọn band đang học và band muốn đạt ở trang Lộ trình. Lớp gom sinh viên theo band muốn đạt để bạn giao một lộ trình cho cả nhóm. Lộ trình được giao sẽ thay lộ trình riêng của từng người trong nhóm." />
          </div>
          <div className="band-groups">
            {groups.map((g) => (
              <GroupRow key={g.target} group={g} published={paths.data} failed={paths.isError} busy={changes.assignPath.isPending} onAssign={handleAssignPath} />
            ))}
          </div>
        </section>
      )}

      {!c.archived && (
        <section className="card class-state" aria-labelledby="archive-h">
          <div className="card-head">
            <h2 id="archive-h">Kết thúc lớp</h2>
            <Hint text="Lưu trữ khi lớp đã học xong: giảng viên không còn xem bài của sinh viên trong lớp. Kết quả vẫn giữ, khôi phục được bất cứ lúc nào." />
            <button className="button secondary head-action" type="button" id="class-archive" disabled={changes.archive.isPending} onClick={() => handleArchive(true)}>
              <Icon name="archive" />
              Lưu trữ lớp
            </button>
          </div>
        </section>
      )}
    </>
  );
}

function Chip({ band }: { band: string }) {
  return (
    <span className="band-chip" data-band={band}>
      {band}
    </span>
  );
}

function BandText({ member }: { member: Member }) {
  const b = member.bands;
  if (!b) return <span className="muted">chưa chọn</span>;
  return (
    <>
      {b.band_from === b.band_to ? (
        <Chip band={b.band_from} />
      ) : (
        <>
          <Chip band={b.band_from} /> → <Chip band={b.band_to} />
        </>
      )}
      {b.assigned_by && <span className="muted small"> giảng viên giao</span>}
    </>
  );
}

/** Each student, and under them (when opened) the responses their level was read from, newest first. */
/** SCRUM-212: a class of many students, 25 a page. */
function MemberTable({ members, classId, archived, onRemove }: { members: Member[]; classId: string; archived: boolean; onRemove: (accountId: string) => void }) {
  const paging = usePaging(members);
  return (
    <>
      <TableScroll label="Danh sách sinh viên">
        <table>
          <thead>
            <tr>
              <th>Sinh viên</th>
              <th>Trình độ hiện tại</th>
              <th>Học theo band</th>
              <th />
            </tr>
          </thead>
          <MemberRows members={paging.shown} classId={classId} archived={archived} onRemove={onRemove} />
        </table>
      </TableScroll>
      <TablePager at={paging.at} pages={paging.pages} total={members.length} from={paging.from} count={paging.shown.length} onPage={paging.setPage} label="Trang danh sách sinh viên" />
    </>
  );
}

function MemberRows({ members, classId, archived, onRemove }: { members: Member[]; classId: string; archived: boolean; onRemove: (accountId: string) => void }) {
  const [open, setOpen] = useState<string[]>([]);
  const toggle = (id: string) => setOpen((cur) => (cur.includes(id) ? cur.filter((x) => x !== id) : [...cur, id]));
  const [talks, setTalks] = useState<string[]>([]);
  const toggleTalks = (id: string) => setTalks((cur) => (cur.includes(id) ? cur.filter((x) => x !== id) : [...cur, id]));
  const from = `?roster=${encodeURIComponent(classId)}`;
  return (
    <tbody>
      {members.map((m) => {
        const level = m.level;
        const list = level?.responses ?? [];
        const shown = open.includes(m.account_id);
        const talking = talks.includes(m.account_id);
        return (
          <MemberRow
            key={m.account_id}
            member={m}
            onRemove={onRemove}
            shown={shown}
            toggle={() => toggle(m.account_id)}
            talking={archived ? null : talking}
            toggleTalks={() => toggleTalks(m.account_id)}
          >
            {list.length > 0 && (
              <tr className="level-detail" id={`level-${m.account_id}`} hidden={!shown}>
                <td colSpan={4}>
                  <ul className="plain-list" aria-label={`Các bài tính vào trình độ của ${m.name}`}>
                    {list.map((r) => (
                      <li className="level-response" key={r.response_id}>
                        <a href={`/teach/review/${encodeURIComponent(r.response_id)}${from}`}>{r.task_title || "Đề"}</a>
                        <span className="muted small">{localTime(r.created_at)}</span>
                        <Chip band={r.band} />
                        <span className="muted small">{comma(r.overall_score)} / 6</span>
                        {r.teacher_verified ? <span className="badge ok">Đã xác nhận</span> : <span className="badge">Máy chấm</span>}
                      </li>
                    ))}
                  </ul>
                </td>
              </tr>
            )}
            {talking && !archived && <MemberTalks classId={classId} member={m} from={from} />}
          </MemberRow>
        );
      })}
    </tbody>
  );
}

/** Every response of one student, scored or not, each opening on the review screen. */
function MemberTalks({ classId, member: m, from }: { classId: string; member: Member; from: string }) {
  const q = useMemberResponses(classId, m.account_id, true);
  return (
    <tr className="level-detail" id={`talks-${m.account_id}`}>
      <td colSpan={4}>
        {q.isPending ? (
          <span className="muted">Đang tải…</span>
        ) : q.isError ? (
          <span className="muted">{loadError(q.error, "bài nói của sinh viên này")}</span>
        ) : q.data.length === 0 ? (
          <span className="muted">Sinh viên này chưa nộp bài nào.</span>
        ) : (
          <ul className="plain-list" aria-label={`Các bài nói của ${m.name}`}>
            {q.data.map((r) => (
              <li className="level-response" key={r.response_id}>
                <a href={`/teach/review/${encodeURIComponent(r.response_id)}${from}`}>{r.task_title || "Đề"}</a>
                <span className="muted small">{localTime(r.created_at)}</span>
                {r.overall_band ? <Chip band={r.overall_band} /> : <span className="muted small">{statusName(r.status)}</span>}
                {r.overall_score != null && <span className="muted small">{comma(r.overall_score)} / 6</span>}
                {r.teacher_verified ? <span className="badge ok">Đã xác nhận</span> : r.overall_band && <span className="badge">Máy chấm</span>}
              </li>
            ))}
          </ul>
        )}
      </td>
    </tr>
  );
}

function MemberRow({
  member: m,
  shown,
  toggle,
  talking,
  toggleTalks,
  onRemove,
  children,
}: {
  member: Member;
  shown: boolean;
  toggle: () => void;
  /** Whether the student's responses are open; null where they cannot be (an archived class, D108). */
  talking: boolean | null;
  toggleTalks: () => void;
  onRemove: (accountId: string) => void;
  children: React.ReactNode;
}) {
  const level = m.level;
  const n = level?.responses?.length ?? 0;
  return (
    <>
      <tr>
        <td>
          {m.name}
          {m.email && m.email !== m.name && <span className="cell-sub">{m.email}</span>}
        </td>
        <td>
          {level ? (
            <div className="level-cell">
              <Chip band={level.band} />
              {level.near_boundary && <span className="badge is-near">Sát ngưỡng</span>}
              {n > 0 && (
                <button type="button" className="button secondary small level-open" data-level={m.account_id} aria-expanded={shown} aria-controls={`level-${m.account_id}`} onClick={toggle}>
                  Xem {n} bài
                </button>
              )}
            </div>
          ) : (
            <span className="muted">chưa đủ bài</span>
          )}
        </td>
        <td>
          <BandText member={m} />
        </td>
        <td>
          {talking !== null && (
            <button type="button" className="button secondary small" data-talks={m.account_id} aria-expanded={talking} aria-controls={`talks-${m.account_id}`} onClick={toggleTalks}>
              Bài nói
            </button>
          )}{" "}
          <button className="button secondary small" type="button" data-remove={m.account_id} onClick={() => onRemove(m.account_id)}>
            Xoá khỏi lớp
          </button>
        </td>
      </tr>
      {children}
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
  onAssign: (group: BandGroup, pathId: string, pathTitle: string) => void;
}) {
  const [pathId, setPathId] = useState("");
  const id = `assign-${group.target}`;
  const none = group.target === NO_BAND;
  const picked = (published ?? []).find((p) => p.path_id === pathId);
  return (
    <div className="band-group" data-target={group.target}>
      {none ? (
        <span className="band-chip band-none" aria-hidden="true">
          ?
        </span>
      ) : (
        <Chip band={group.target} />
      )}
      <div className="who">
        <b>{group.people.length} sinh viên</b>{" "}
        {none ? "chưa chọn band" : group.from === group.target ? `đang học ${group.target}` : `đi từ ${group.from} tới ${group.target}`}
        <div className="muted small">{group.people.map((p) => p.name).join(", ")}</div>
      </div>
      <div className="band-group-actions">
        <label className="visually-hidden" htmlFor={id}>
          Lộ trình giao cho nhóm này
        </label>
        <select id={id} value={pathId} disabled={failed} onChange={(e) => setPathId(e.target.value)}>
          <option value="">{failed ? "Không tải được lộ trình" : "Chọn lộ trình…"}</option>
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
          onClick={() => (failed ? notify("Không tải được danh sách lộ trình. Hãy tải lại trang.", "error", true) : onAssign(group, pathId, picked?.title ?? ""))}
        >
          Giao
        </button>
        {!none && (
          <a className="button secondary small" href={`/teach?compose=1&band_from=${encodeURIComponent(group.from)}&band_to=${encodeURIComponent(group.target)}`}>
            Soạn mới
          </a>
        )}
      </div>
    </div>
  );
}
