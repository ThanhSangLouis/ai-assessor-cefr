// One class of a student's (D138): what its teachers ask of them and tell them. Scores,
// charts, the list of responses and the lesson path have screens of their own, and nothing
// here is about another student.
import type { ReactNode } from "react";
import { ApiError } from "../../api/client";
import { dayMonth, vnShort } from "../../lib/format";
import { Icon } from "../../ui/Icon";
import { CardTitle, Hero, LoadError, SkeletonList, StagePage, StatePanel } from "../stage";
import type { AssignedTask, ClassPageData } from "../types";
import { useMyClass } from "./useClassMutations";

const STATE = {
  todo: { label: "Chưa nộp", pill: "wait" },
  submitted: { label: "Đã nộp", pill: "" },
  reviewed: { label: "Đã duyệt", pill: "good" },
} as const;

/** To do first, in the server's order (nearest day first); what is done after it. */
export const todoFirst = (rows: AssignedTask[]): AssignedTask[] => [...rows.filter((a) => a.state === "todo"), ...rows.filter((a) => a.state !== "todo")];

/** Where a row leads: record this prompt, or the report of the answer; null when neither is possible. */
export function assignmentHref(a: AssignedTask): string | null {
  if (a.response_id) return `/responses/${encodeURIComponent(a.response_id)}`;
  return a.open ? `/?task=${encodeURIComponent(a.task_id)}` : null;
}

function Assignment({ a }: { a: AssignedTask }) {
  const href = assignmentHref(a);
  const late = a.state === "todo" && a.overdue;
  const body = (
    <>
      <span className="cl-ask-copy">
        <b>{a.prompt_text}</b>
        <small className={late ? "late" : undefined}>
          {a.band && `Đề ${a.band} · `}Hạn {dayMonth(a.due_on)}
          {late && " · đã quá hạn"}
        </small>
      </span>
      <span className={`rs-pill ${STATE[a.state].pill}`}>{STATE[a.state].label}</span>
      {href && <Icon name="chevron-right" />}
    </>
  );
  return (
    <li>
      {href ? (
        <a className="cl-ask" href={href} data-state={a.state}>
          {body}
        </a>
      ) : (
        <div className="cl-ask" data-state={a.state}>
          {body}
        </div>
      )}
    </li>
  );
}

function ClassBody({ c }: { c: ClassPageData }) {
  return (
    <>
      {c.archived && (
        <p className="cl-ended">
          <Icon name="clock" />
          Lớp đã kết thúc
        </p>
      )}
      {c.notice && (
        <section className="rs-card cl-notice" aria-labelledby="notice-h">
          <CardTitle icon="bell" text="Thông báo" id="notice-h" />
          <p>{c.notice.text}</p>
          <small>
            {c.notice.by} · {vnShort(c.notice.posted_at)}
          </small>
        </section>
      )}
      <section className="rs-card" aria-labelledby="asks-h">
        <CardTitle icon="clipboard" text="Bài được giao" id="asks-h" />
        {c.assignments.length ? (
          <ul className="cl-asks" id="asks">
            {todoFirst(c.assignments).map((a) => (
              <Assignment key={a.assignment_id} a={a} />
            ))}
          </ul>
        ) : (
          <StatePanel title="Chưa có bài nào được giao" compact />
        )}
      </section>
      <section className="rs-card" aria-labelledby="said-h">
        <CardTitle icon="message" text="Giảng viên nhận xét" id="said-h" />
        {c.comments.length ? (
          <ul className="cl-asks" id="said">
            {c.comments.map((x) => (
              <li key={`${x.response_id} ${x.decided_at}`}>
                <a className="cl-ask" href={`/responses/${encodeURIComponent(x.response_id)}`}>
                  <span className="cl-ask-copy">
                    <b>{x.text}</b>
                    <small>
                      {[x.task_title, x.by, vnShort(x.decided_at)].filter(Boolean).join(" · ")}
                    </small>
                  </span>
                  <Icon name="chevron-right" />
                </a>
              </li>
            ))}
          </ul>
        ) : (
          <StatePanel title="Chưa có nhận xét nào" compact />
        )}
      </section>
    </>
  );
}

export function ClassPage({ classId }: { classId: string }) {
  const q = useMyClass(classId);
  const gone = q.error instanceof ApiError && q.error.status === 404;
  let body: ReactNode;
  if (q.data) body = <ClassBody c={q.data} />;
  else if (gone) body = <StatePanel kind="error" title="Bạn không ở trong lớp này" />;
  else if (q.isError) body = <LoadError title="Chưa tải được lớp này" />;
  else body = <SkeletonList rows={3} />;
  const teachers = (q.data?.teachers ?? []).map((t) => t.name).join(", ");
  return (
    <StagePage className="cl-page cl-one">
      <Hero accent="Lớp" title={q.data?.name ?? "của tôi"} lede={teachers && `Giảng viên: ${teachers}`} />
      <a className="cl-back" href="/my-classes">
        <Icon name="chevron-left" />
        Lớp của tôi
      </a>
      <div id="cl-body" aria-busy={q.isPending || undefined}>
        {body}
      </div>
    </StagePage>
  );
}
