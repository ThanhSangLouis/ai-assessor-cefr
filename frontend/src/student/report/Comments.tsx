// The comments on the answer (FR-25, FR-26). Every sentence cites the evidence it stands on, and
// the citation is shown: a chip that plays the moment it cites, not an id to look up. A learner sees
// the comment on the weakest aspect in the result card; the others, and the priorities in numbers,
// are a teacher's and an administrator's.
import type { ReactNode } from "react";
import { Icon } from "../../ui/Icon";
import { clock, COMMENT_MARKS, EVIDENCE_KIND_NAMES } from "./model";
import type { Assessment, Comment, Evidence, Priority, Shared } from "./types";

export function CommentItem({
  comment,
  byId,
  lead = null,
  s,
}: {
  comment: Comment;
  byId: Map<string, Evidence>;
  lead?: ReactNode;
  s: Shared;
}) {
  const refs = comment.evidence_refs.flatMap((id) => {
    const e = byId.get(id);
    const start = e?.start_s;
    if (start != null && !s.audioUnavailable) {
      const pause = s.isStudent && e?.kind === "pause";
      const from = pause ? Math.max(0, start - 2) : start;
      return [
        <button
          key={id}
          type="button"
          className="ref-chip"
          title={s.isStudent ? "Nghe lại đoạn này" : `Bằng chứng ${id}`}
          onClick={() => s.seek(from, pause ? (e.end_s ?? start) + 3 : undefined)}
        >
          <Icon name="play" />
          {s.isStudent && "Nghe từ "}{clock(from)}
        </button>,
      ];
    }
    // A learner is not shown an evidence the recording does not place in time.
    if (s.isStudent) return [];
    const what = e ? (EVIDENCE_KIND_NAMES[e.kind] ?? e.kind) : id;
    return [
      <span key={id} className="ref-chip" title={`Bằng chứng ${id}`}>
        {what}
      </span>,
    ];
  });
  const moment = s.isStudent && !s.audioUnavailable && comment.evidence_refs.map(id => byId.get(id))
    .find(e => e?.kind === "pause" && e.start_s != null);
  return (
    <li className="comment">
      <span className="comment-mark">
        <Icon name={COMMENT_MARKS[comment.criterion ?? ""] ?? "message"} />
      </span>
      <div>
        <p>
          {lead}
          {moment ? `Ở ${clock(moment.start_s!)}, bạn dừng giữa câu. ${moment.snippet ? `Nghe lại đoạn “${moment.snippet}”.` : ""}` : comment.text}
        </p>
        {refs.length > 0 && (
          <p className="comment-refs">
            <span className="visually-hidden">Dựa trên bằng chứng: </span>
            {s.isStudent ? refs.slice(0, 2) : refs}
          </p>
        )}
      </div>
    </li>
  );
}

/** The priorities (FR-26): at most two, the measurements that pull the score down most. */
export function PriorityList({ priorities }: { priorities: Priority[] }) {
  return (
    <ol className="priority-list">
      {priorities.map((p, i) => (
        <li key={i} className="priority">
          <span className="comment-mark">
            <Icon name="target" />
          </span>
          <p>{p.text}</p>
          <span className="impact-chip" title="Ước tính phép đo này đang kéo điểm xuống">
            −{Number(p.impact).toFixed(2).replace(".", ",")} điểm
          </span>
        </li>
      ))}
    </ol>
  );
}

/** A teacher's and an administrator's comments and priorities, as one card (absent when there are none). */
export function CommentsCard({ a, s }: { a: Assessment; s: Shared }) {
  const comments = a.comments ?? [];
  const priorities = a.priorities ?? [];
  if (!comments.length && !priorities.length) return null;
  const byId = new Map((a.evidence ?? []).map((e) => [e.evidence_id, e]));
  return (
    <section className="card anchor-target" id="report-comments" aria-labelledby="comments-h">
      <h2 id="comments-h">Nhận xét</h2>
      {comments.length > 0 && (
        <ul className="comment-list">
          {comments.map((c, i) => (
            <CommentItem key={i} comment={c} byId={byId} s={s} />
          ))}
        </ul>
      )}
      {priorities.length > 0 && (
        <>
          <h3 className="block-title">Luyện tiếp</h3>
          <PriorityList priorities={priorities} />
        </>
      )}
    </section>
  );
}
