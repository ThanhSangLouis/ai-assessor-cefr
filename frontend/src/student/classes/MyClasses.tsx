// "Lớp của tôi" (D109): the classes a student is in, the invitations waiting for an
// answer, and the join code box. Joining, accepting and leaving are the student's
// own acts: a class's teachers see its members' work.
//
// SCRUM-157, the approved design: each answer stays where it was asked -- the join
// box says why a code failed, a row says why an invitation could not be answered
// (with a retry), and the leave dialog keeps its error inside it. The dialog opens
// on "Ở lại", Escape closes it until the request is sent, and both buttons lock
// while it is on its way.
import { useRef, useState, type FormEvent } from "react";
import { notify } from "../../lib/shell";
import { Icon } from "../../ui/Icon";
import { CardTitle, Hero, messageOf, SkeletonList, StagePage, StatePanel } from "../stage";
import type { ClassRow } from "../types";
import { useAnswerInvitation, useJoinClass, useLeaveClass, useMyClasses } from "./useClassMutations";

const FALLBACK = "Thao tác không thành công. Hãy thử lại.";
const teachersOf = (c: ClassRow) => (c.teachers ?? []).map((t) => t.name).join(", ") || "chưa có giảng viên";

/** After a list change, focus the first element that matches, once React has drawn it. */
const focusSoon = (selector: string, fallback?: string) =>
  requestAnimationFrame(() => {
    const el = document.querySelector<HTMLElement>(selector) ?? (fallback ? document.querySelector<HTMLElement>(fallback) : null);
    el?.focus();
  });

function ClassCard({
  c,
  invite,
  busy,
  error,
  onAnswer,
  onRetry,
  onLeave,
}: {
  c: ClassRow;
  invite: boolean;
  busy?: "accept" | "decline";
  error?: string;
  onAnswer?: (action: "accept" | "decline") => void;
  onRetry?: () => void;
  onLeave?: (button: HTMLButtonElement) => void;
}) {
  return (
    <article className="cl-row" aria-busy={busy ? true : undefined}>
      <div className="cl-mark" aria-hidden="true">
        <Icon name="users" />
      </div>
      <div className="cl-copy">
        <h3>{c.name}</h3>
        <p className="cl-meta">Giảng viên: {teachersOf(c)}</p>
        {c.archived && (
          <span className="cl-ended">
            <Icon name="clock" />
            Đã kết thúc
          </span>
        )}
      </div>
      <div className="cl-buttons">
        {invite ? (
          <>
            <button type="button" className="rs-ghost" data-decline={c.class_id} disabled={!!busy} onClick={() => onAnswer?.("decline")}>
              {busy === "decline" ? "Đang từ chối…" : "Từ chối"}
            </button>
            <button type="button" className="rs-primary" data-accept={c.class_id} disabled={!!busy} onClick={() => onAnswer?.("accept")}>
              {busy === "accept" ? "Đang vào lớp…" : "Vào lớp"}
            </button>
          </>
        ) : (
          <>
            <a className="rs-primary cl-open" href={`/my-classes/${encodeURIComponent(c.class_id)}`} aria-label={`Xem lớp ${c.name}`}>
              Xem lớp
            </a>
            <button type="button" className="rs-ghost cl-leave" data-leave={c.class_id} onClick={(e) => onLeave?.(e.currentTarget)}>
              Rời lớp
            </button>
          </>
        )}
      </div>
      {error && (
        <p className="cl-row-error" role="alert">
          {error}
          <button type="button" className="rs-ghost" data-retry={c.class_id} onClick={onRetry}>
            Thử lại
          </button>
        </p>
      )}
    </article>
  );
}

function JoinBox() {
  const join = useJoinClass();
  const [feedback, setFeedback] = useState<{ text: string; kind: "" | "error" | "success" }>({ text: "", kind: "" });
  const [code, setCode] = useState("");
  const input = useRef<HTMLInputElement>(null);

  async function handleJoin(e: FormEvent) {
    e.preventDefault();
    if (join.isPending) return;
    const value = code.trim();
    if (!value) {
      setFeedback({ text: "Hãy nhập mã lớp.", kind: "error" });
      input.current?.focus();
      return;
    }
    setFeedback({ text: "Đang kiểm tra mã lớp…", kind: "" });
    try {
      const d = await join.mutateAsync(value);
      const name = d.class?.name ?? "";
      setFeedback({ text: d.joined ? `Đã vào lớp “${name}”.` : `Bạn đã ở trong lớp “${name}”.`, kind: "success" });
      setCode("");
    } catch (err) {
      setFeedback({ text: messageOf(err, FALLBACK), kind: "error" });
    }
    focusSoon("#code");
  }

  return (
    <section className="rs-card cl-join" aria-labelledby="join-h">
      <div className="cl-join-intro">
        <span className="cl-key" aria-hidden="true">
          <Icon name="key" />
        </span>
        <h2 id="join-h">Vào lớp bằng mã</h2>
      </div>
      <form id="join-form" autoComplete="off" noValidate onSubmit={handleJoin}>
        <label htmlFor="code">Mã lớp giảng viên đưa</label>
        <div className="cl-input-row">
          <input
            ref={input}
            id="code"
            name="code"
            maxLength={12}
            required
            placeholder="VD: K7M2QX"
            autoCapitalize="characters"
            spellCheck={false}
            inputMode="text"
            aria-describedby="join-feedback"
            aria-invalid={feedback.kind === "error" ? "true" : "false"}
            disabled={join.isPending}
            value={code}
            onChange={(e) => setCode(e.target.value)}
          />
          <button className="rs-primary" type="submit" id="join-submit" disabled={join.isPending}>
            {join.isPending ? "Đang vào lớp…" : "Vào lớp"}
          </button>
        </div>
        <p id="join-feedback" className={`cl-feedback ${feedback.kind}`} role="status">
          {feedback.text}
        </p>
      </form>
    </section>
  );
}

function LeaveDialog({ target, onClosed }: { target: { id: string; name: string; trigger: HTMLButtonElement } | null; onClosed: (left: boolean) => void }) {
  const leave = useLeaveClass();
  const [error, setError] = useState("");
  const dialog = useRef<HTMLDialogElement>(null);
  // Set when the class was left, read once the dialog has closed. The dialog is
  // opened by MyClasses.handleOpenLeave (showModal, focus on "Ở lại").
  const left = useRef(false);

  async function handleLeave() {
    if (!target || leave.isPending) return;
    setError("");
    try {
      await leave.mutateAsync(target.id);
      left.current = true;
      dialog.current?.close();
      notify("Đã rời lớp.", "ok");
    } catch (err) {
      setError(messageOf(err, FALLBACK));
    }
  }

  return (
    <dialog
      ref={dialog}
      id="leave-dialog"
      className="cl-dialog"
      aria-labelledby="leave-title"
      aria-describedby="leave-description"
      // Escape closes the dialog, but not once the request is on its way.
      onCancel={(e) => {
        if (leave.isPending) e.preventDefault();
      }}
      onClose={() => {
        setError("");
        const wasLeft = left.current;
        left.current = false;
        onClosed(wasLeft);
      }}
    >
      <div className="cl-dialog-mark" aria-hidden="true">
        <Icon name="logout" />
      </div>
      <h2 id="leave-title">{target ? `Rời lớp “${target.name}”?` : "Rời lớp?"}</h2>
      <p id="leave-description">
        Giảng viên của lớp sẽ không còn xem và duyệt bài của bạn. Muốn quay lại, bạn cần mã lớp hoặc lời mời.
      </p>
      <p id="leave-error" className="cl-feedback error" role="alert">
        {error}
      </p>
      <div className="cl-dialog-actions">
        <button type="button" className="rs-ghost" id="stay" disabled={leave.isPending} onClick={() => dialog.current?.close()}>
          Ở lại
        </button>
        <button type="button" className="cl-danger" id="confirm-leave" disabled={leave.isPending} onClick={handleLeave}>
          {leave.isPending ? "Đang rời lớp…" : "Rời lớp"}
        </button>
      </div>
    </dialog>
  );
}

export function MyClasses() {
  const q = useMyClasses();
  const answer = useAnswerInvitation();
  const [busy, setBusy] = useState<Record<string, "accept" | "decline">>({});
  const [rowErrors, setRowErrors] = useState<Record<string, string>>({});
  const [leaving, setLeaving] = useState<{ id: string; name: string; trigger: HTMLButtonElement } | null>(null);

  async function handleAnswer(action: "accept" | "decline", classId: string) {
    if (busy[classId]) return;
    setBusy((b) => ({ ...b, [classId]: action }));
    setRowErrors(({ [classId]: _, ...rest }) => rest);
    try {
      await answer.mutateAsync({ action, classId });
      notify(action === "accept" ? "Đã vào lớp." : "Đã từ chối lời mời.", "ok");
      focusSoon("[data-accept]", "#code");
    } catch (err) {
      // Answered in its own row, with a retry that is focused.
      setRowErrors((e) => ({ ...e, [classId]: messageOf(err, FALLBACK) }));
      focusSoon(`[data-retry="${CSS.escape(classId)}"]`);
    } finally {
      setBusy(({ [classId]: _, ...rest }) => rest);
    }
  }

  function handleRetry(classId: string) {
    setRowErrors(({ [classId]: _, ...rest }) => rest);
    focusSoon(`[data-accept="${CSS.escape(classId)}"]`);
  }

  function handleOpenLeave(c: ClassRow, trigger: HTMLButtonElement) {
    setLeaving({ id: c.class_id, name: c.name, trigger });
    const dialog = document.getElementById("leave-dialog") as HTMLDialogElement | null;
    dialog?.showModal();
    document.getElementById("stay")?.focus();
  }

  function handleLeaveClosed(left: boolean) {
    const trigger = leaving?.trigger;
    setLeaving(null);
    // The row is gone once left: focus goes to the list's heading.
    if (left) focusSoon("#mine-h");
    else if (trigger?.isConnected) trigger.focus();
  }

  const invitations = q.data?.invitations ?? [];
  const classes = q.data?.classes ?? [];

  let mine;
  if (q.isPending) {
    mine = <SkeletonList rows={2} />;
  } else if (q.isError) {
    mine = (
      <StatePanel
        kind="error"
        title="Chưa tải được danh sách lớp"
        body="Kiểm tra kết nối rồi thử lại."
        actions={
          <button type="button" className="rs-ghost" onClick={() => q.refetch()}>
            Thử lại
          </button>
        }
      />
    );
  } else if (!classes.length) {
    mine = (
      <StatePanel
        title="Chưa có lớp tham gia"
        body="Nhập mã giảng viên đưa hoặc chấp nhận lời mời để vào lớp."
        actions={
          <button type="button" className="rs-ghost" onClick={() => document.getElementById("code")?.focus()}>
            Nhập mã lớp
          </button>
        }
      />
    );
  } else {
    mine = classes.map((c) => <ClassCard key={c.class_id} c={c} invite={false} onLeave={(b) => handleOpenLeave(c, b)} />);
  }

  return (
    <>
      <StagePage className="cl-page">
        <Hero accent="Lớp" title="của tôi" lede="Giảng viên của lớp xem và duyệt được bài nói của bạn." />
        <div id="cl-body">
          <section className="rs-card" id="invites-card" aria-labelledby="invites-h" hidden={!invitations.length}>
            <div className="cl-head">
              <CardTitle icon="inbox" text="Lời mời vào lớp" id="invites-h" />
              <span className="cl-count" id="invites-total">
                {invitations.length || ""}
              </span>
            </div>
            <div id="invites">
              {invitations.map((c) => (
                <ClassCard
                  key={c.class_id}
                  c={c}
                  invite
                  busy={busy[c.class_id]}
                  error={rowErrors[c.class_id]}
                  onAnswer={(action) => handleAnswer(action, c.class_id)}
                  onRetry={() => handleRetry(c.class_id)}
                />
              ))}
            </div>
          </section>

          <JoinBox />

          <section className="rs-card" aria-labelledby="mine-h">
            <CardTitle icon="layers" text="Các lớp đã tham gia" id="mine-h" tabIndex={-1} />
            <div id="mine" aria-live="polite" aria-busy={q.isPending || undefined}>
              {mine}
            </div>
          </section>
        </div>
      </StagePage>
      <LeaveDialog target={leaving} onClosed={handleLeaveClosed} />
    </>
  );
}
