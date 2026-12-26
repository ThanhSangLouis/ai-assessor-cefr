// The end of a lesson (or of a review): how many steps are passed, the words that come back in the review,
// and where to go next. A teacher's preview ends with the way back to the draft.
import { useEffect, useRef } from "react";
import { Icon } from "../../ui/Icon";
import { Ipa } from "../../ui/Ipa";
import { dmy } from "../path/model";

export function LessonSummary({
  mode,
  lessonId,
  total,
  passedCount,
  done,
  freeDone,
  missed,
  ipa,
  next,
  onAgain,
}: {
  mode: "lesson" | "review" | "preview";
  lessonId: string;
  total: number;
  passedCount: number;
  done: boolean;
  freeDone: boolean | undefined;
  missed: string[];
  ipa: Record<string, string>;
  next: { lesson_id: string; title: string } | null | undefined;
  onAgain: () => void;
}) {
  const box = useRef<HTMLElement>(null);
  useEffect(() => {
    box.current?.focus();
  }, []);
  const preview = mode === "preview";
  return (
    <section className="st-card lesson-summary" id="lesson-summary" tabIndex={-1} aria-live="polite" ref={box}>
      <div className={`summary-mark${done ? " done" : ""}`}>
        <Icon name={done ? "trophy" : mode === "review" ? "refresh" : "flame"} />
      </div>
      <p className="eyebrow">{mode === "review" ? "Kết thúc buổi ôn" : "Tổng kết bài học"}</p>
      <h2>{done ? "Hoàn thành bài học" : mode === "review" ? "Đã ôn xong" : "Chưa hoàn thành bài học"}</h2>
      <p>
        {passedCount}/{total} bước đã đạt.
        {freeDone === false && mode === "lesson" && " Bài chỉ hoàn thành khi bạn đã làm bước nói tự do."}
      </p>
      {missed.length > 0 && (
        <>
          <p className="eyebrow">Từ sẽ quay lại trong phần Ôn tập</p>
          <ul className="word-chips">
            {missed.slice(0, 12).map((w, i) => (
              <li key={i} lang="en">
                {w}
                <Ipa text={ipa[w]} />
              </li>
            ))}
          </ul>
        </>
      )}
      <div className="button-row">
        {next && (
          <a className="button" href={`/practice/lessons/${encodeURIComponent(next.lesson_id)}`}>
            <Icon name="play" />
            Bài tiếp: {next.title}
          </a>
        )}
        <a className={`button${next ? " secondary" : ""}`} href={preview ? `/teach/lessons/${encodeURIComponent(lessonId)}` : "/practice"}>
          <Icon name={preview ? "pencil" : "path"} />
          {preview ? "Quay lại soạn bài" : "Về lộ trình"}
        </a>
        <button type="button" className="secondary" id="again" onClick={onAgain}>
          <Icon name="refresh" />
          <span>Xem lại các bước</span>
        </button>
      </div>
    </section>
  );
}

/** A review with nothing due today: when the next word comes back, or where to learn a new lesson. */
export function EmptyReview({ open, nextDue }: { open: number | undefined; nextDue: string | null | undefined }) {
  return (
    <section className="st-card lesson-summary" id="lesson-summary" tabIndex={-1} aria-live="polite">
      <div className="empty-state">
        <div className="empty-mark" aria-hidden="true">
          <Icon name="check-circle" />
        </div>
        <h2>Không có mục nào đến hạn hôm nay</h2>
        <p>
          {open
            ? `Còn ${Number(open)} mục đang chờ, lần ôn tới vào ngày ${dmy(nextDue ?? "")}.`
            : "Khi học bài mới, các từ cần luyện thêm sẽ xuất hiện ở đây."}
        </p>
        <div className="button-row">
          <a className="button" href="/practice">
            Về lộ trình
          </a>
        </div>
      </div>
    </section>
  );
}
