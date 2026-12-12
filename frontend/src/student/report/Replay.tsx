// Guided listening (D056): a few short moments of one's own recording, the same answers at each, and
// what one meant to say there. Some moments are where the machine measured something and some are
// chosen at random; the page is not told which, so it cannot let it slip. Only the learner's own
// report carries it, and the server decides which recordings have it.
import { useState } from "react";
import { clock } from "./model";
import { useReplay } from "./queries";
import { useSaveReplay } from "./useReportMutations";
import type { ReplayMoment, Shared } from "./types";

export function GuidedListening({ s }: { s: Shared }) {
  const { data } = useReplay(s.id, true);
  if (!data || data.moments.length === 0) return null;
  return (
    <section className="card anchor-target" id="report-replay" aria-labelledby="replay-h">
      <h2 id="replay-h">Tự nghe lại bài của mình</h2>
      <p className="muted">
        Nghe từng đoạn ngắn rồi chọn câu đúng nhất với cảm nhận của bạn. Không có đáp án đúng sai; câu trả lời hiện lại cho
        bạn trên trang Kết quả.
      </p>
      <ol className="plain-list replay-list">
        {data.moments.map((m, i) => (
          <Moment key={m.moment_id} m={m} index={i} choices={data.choices} responseId={s.id} seek={s.seek} />
        ))}
      </ol>
    </section>
  );
}

function Moment({
  m,
  index,
  choices,
  responseId,
  seek,
}: {
  m: ReplayMoment;
  index: number;
  choices: Record<string, string>;
  responseId: string;
  seek: Shared["seek"];
}) {
  const [choice, setChoice] = useState(m.choice);
  const [intended, setIntended] = useState(m.intended ?? "");
  const answer = useSaveReplay(responseId, m.moment_id);
  const status = answer.isPending ? "Đang lưu…" : answer.isError ? "Chưa lưu được" : choice ? "Đã lưu" : "";

  function save(nextChoice: string | null, nextIntended: string) {
    if (nextChoice) answer.mutate({ choice: nextChoice, intended: nextIntended });
  }

  return (
    <li className="replay-moment" data-moment={m.moment_id}>
      <div className="replay-head">
        <b>Đoạn {index + 1}</b> <span className="muted">{clock(m.start_s)}–{clock(m.end_s)}</span>
        <button type="button" className="button secondary small" onClick={() => seek(m.start_s, m.end_s)}>
          ▶ Nghe đoạn này
        </button>
      </div>
      <fieldset>
        <legend className="small">Ở đoạn này, bạn thấy mình nói thế nào?</legend>
        {Object.entries(choices).map(([key, label]) => (
          <label key={key} className="check-row">
            <input
              type="radio"
              name={`c-${m.moment_id}`}
              value={key}
              checked={choice === key}
              onChange={() => {
                setChoice(key);
                save(key, intended);
              }}
            />{" "}
            {label}
          </label>
        ))}
      </fieldset>
      <label className="field small">
        <span>Bạn định nói gì ở đoạn này? (không bắt buộc)</span>
        <input
          name="intended"
          maxLength={300}
          value={intended}
          onChange={(e) => setIntended(e.target.value)}
          onBlur={() => save(choice, intended)}
        />
      </label>
      <span className="muted small replay-saved" aria-live="polite">
        {status}
      </span>
    </li>
  );
}
