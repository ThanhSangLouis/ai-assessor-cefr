// The lesson page's entry: a lesson, today's review, or a teacher's look at a draft, each loaded by its own
// query. A locked lesson (403) and a missing one get their own heads; an empty review says when its words
// come back.
import { ApiError } from "../../api/client";
import { Icon } from "../../ui/Icon";
import { worldOf } from "./model";
import { Companion } from "../Companion";
import { Hero, Session } from "./Session";
import { EmptyReview } from "./Summary";
import { useLesson, useReview } from "./queries";
import type { Mode, Step } from "./types";

export function LessonScreen({ mode, lessonId, maxSizeMib }: { mode: Mode; lessonId: string; maxSizeMib: number }) {
  return mode === "review" ? (
    <ReviewLoader maxSizeMib={maxSizeMib} />
  ) : (
    <LessonLoader mode={mode} lessonId={lessonId} maxSizeMib={maxSizeMib} />
  );
}

function LessonLoader({ mode, lessonId, maxSizeMib }: { mode: Mode; lessonId: string; maxSizeMib: number }) {
  const q = useLesson(lessonId, mode);
  if (q.isPending) return <Loading />;
  if (q.isError) return <Unavailable locked={q.error instanceof ApiError && q.error.status === 403} />;
  return (
    <Session
      key={`${mode}:${lessonId}`}
      mode={mode}
      lessonId={lessonId}
      steps={q.data.lesson.steps}
      data={q.data}
      maxSizeMib={maxSizeMib}
    />
  );
}

function ReviewLoader({ maxSizeMib }: { maxSizeMib: number }) {
  const q = useReview();
  if (q.isPending) return <Loading />;
  if (q.isError) return <Unavailable locked={false} />;
  const d = q.data;
  if (d.steps.length === 0) {
    return (
      <div id="lesson" className="st-page ls-page lesson-page" data-world={worldOf("B2").world} data-mode="review">
        <Hero mode="review" data={null} total={0} passedCount={0} />
        <EmptyReview open={d.open} nextDue={d.next_due} />
      </div>
    );
  }
  const steps: Step[] = d.steps.map((s) => ({ ...s.step, review_id: s.review_id, lesson_title: s.lesson_title }));
  return <Session key="review" mode="review" lessonId="" steps={steps} data={null} maxSizeMib={maxSizeMib} />;
}

/** The head drawn while the lesson loads: its title and line, as skeletons. */
function Loading() {
  return (
    <div id="lesson" className="st-page ls-page lesson-page" data-world="forest" aria-busy="true">
      <header className="st-hero lesson-head" id="lesson-head">
        <div className="st-hero-copy">
          <div className="skeleton skeleton-title" />
          <div className="skeleton skeleton-line" />
        </div>
      </header>
    </div>
  );
}

function Unavailable({ locked }: { locked: boolean }) {
  return (
    <div id="lesson" className="st-page ls-page lesson-page" data-world="forest">
      <header className="st-hero lesson-head" id="lesson-head">
        <div className="st-hero-copy">
          <h1>{locked ? "Bài học chưa mở khóa" : "Không mở được bài học này"}</h1>
          <p className="st-hero-lede">
            {locked
              ? "Hoàn thành bài trước trong phần này để tiếp tục."
              : "Bài có thể chưa được xuất bản hoặc đã bị gỡ."}
          </p>
          <p>
            <a className="st-link-button" href="/practice">
              <Icon name="path" /> Quay lại lộ trình
            </a>
          </p>
        </div>
        <Companion world="forest" say="Mình đợi bạn ở bài kế nhé." />
      </header>
    </div>
  );
}
