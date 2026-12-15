// What "In báo cáo" (and Ctrl+P) prints: not the screen, but one page a learner or
// their teacher reads in a minute -- where the learner is, whether it is moving,
// and what to practise next. Built from what the page already loaded. It is drawn
// into <section id="print-report"> of my_progress.html, a direct child of <main>:
// the print sheet (style.css) hides every other child of <main>.
import type { ReactNode } from "react";
import { createPortal } from "react-dom";
import { useTaskTitles } from "../stage";
import type { Achievements, Progress } from "../types";
import { dayOf, placeOf, TrendChart } from "./charts";
import { levelView } from "./level";
import { trendOf, useAchievements, useDrillOverview, useProgress, usePronunciation } from "./queries";

const comma = (v: number | string) => String(v).replace(".", ",");
const pts = (v: number | null | undefined) => (v == null ? "—" : comma(Number(v).toFixed(2)));

function Summary({ d, titles }: { d: Progress; titles: Record<string, string> }) {
  const rows = d.results ?? [];
  const first = rows[0];
  const last = rows[rows.length - 1];
  if (!first || !last) {
    return (
      <p className="pr-empty">
        Chưa có bài đánh giá nào được chấm. Nộp bài ở mục <b>Nộp bài</b>; sau vài bài, báo cáo này cho thấy bạn đang
        ở band nào và có tiến bộ hay không.
      </p>
    );
  }
  const where = last.band_position ? `,${placeOf(last)} band` : "";
  const change = last.overall_score - first.overall_score;
  const cell = (k: string, v: string, note?: string) => (
    <div key={k}>
      <dt>{k}</dt>
      <dd>{v}</dd>
      {note && <p>{note}</p>}
    </div>
  );
  return (
    <>
      <dl className="pr-facts">
        {/* D119: the level, once there is one, says where the learner is; one response does not. */}
        {d.level?.status === "ok"
          ? cell("Trình độ hiện tại", levelView(d.level).value, levelView(d.level).note)
          : cell("Band gần nhất", last.overall_band || "—", `${pts(last.overall_score)} điểm${where}`)}
        {cell(
          "So với bài đầu",
          rows.length > 1 ? `${change >= 0 ? "+" : "−"}${pts(Math.abs(change))}` : "—",
          rows.length > 1
            ? `${first.overall_band || "—"} ${pts(first.overall_score)} → ${last.overall_band || "—"} ${pts(last.overall_score)}`
            : "mới có một bài",
        )}
        {cell("Xu hướng", trendOf(d.trend?.direction).text, d.trend?.note || "")}
        {cell("Giảng viên xác nhận", `${d.verified_count || 0}/${rows.length}`, "bài; còn lại là điểm máy")}
      </dl>
      <TrendChart rows={rows} limits={d.band_thresholds ?? {}} />
      {/* Already in its scroll box, so shell/services.ts wrapTables leaves it alone. */}
      <div className="table-scroll" tabIndex={0} role="region" aria-label="Bảng dữ liệu, cuộn ngang để xem hết">
        <table className="pr-table">
          <thead>
            <tr>
              <th>Ngày</th>
              <th>Đề</th>
              <th>Điểm · band</th>
              <th>Giảng viên</th>
            </tr>
          </thead>
          <tbody>
            {[...rows].reverse().map((r) => (
              <tr key={r.response_id}>
                <td>{dayOf(r.created_at)}</td>
                <td>{titles[r.task_id] || r.task_id}</td>
                <td>
                  {pts(r.overall_score)} · {r.overall_band || "—"}
                  {placeOf(r)}
                </td>
                <td>{r.teacher_verified ? "Đã xác nhận" : "—"}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  );
}

// What to practise next, from the three places the page knows it: words not yet
// clear, the pronunciation patterns missed most, habits going the wrong way.
function Next({ progress }: { progress: Progress }) {
  const drills = useDrillOverview().data;
  const pronunciation = usePronunciation().data;
  const items: { key: string; node: ReactNode }[] = [];
  const open = [...new Set((drills?.open ?? []).map((w) => w.word))];
  if (open.length) {
    items.push({
      key: "drill",
      node: (
        <>
          <b>Nói lại cho rõ {open.length} từ:</b> <span lang="en">{open.join(", ")}</span>. Mục Tiến độ → Từ cần luyện
          {open.length >= 3 ? ", hoặc đọc đoạn văn có các từ này." : "."}
        </>
      ),
    });
  }
  const weak = (pronunciation?.patterns ?? [])
    .filter((p) => p.enough && p.rate != null && p.rate >= 0.3)
    .sort((a, b) => (b.rate ?? 0) - (a.rate ?? 0))
    .slice(0, 2);
  for (const p of weak) {
    items.push({
      key: `p-${p.name}`,
      node: (
        <>
          <b>{p.name}:</b> máy nghe sai {p.errors}/{p.opportunities} lần ({Math.round((p.rate ?? 0) * 100)}%). {p.tip || ""}
        </>
      ),
    });
  }
  for (const h of progress.habits ?? []) {
    const m = h.movement;
    if (!m || m.toward_better || m.delta === 0) continue;
    items.push({
      key: `h-${h.label}`,
      node: (
        <>
          <b>{h.label}:</b> {m.delta > 0 ? "tăng" : "giảm"} từ {comma(m.first)} {m.delta > 0 ? "lên" : "xuống"} {comma(m.last)}{" "}
          {h.unit}, trong khi {h.better === "up" ? "cao hơn" : "thấp hơn"} mới là tốt.
        </>
      ),
    });
  }
  if (!items.length) {
    return <p className="pr-empty">Chưa thấy điều gì cần chú ý thêm. Tiếp tục nộp bài và luyện để có thêm dữ liệu.</p>;
  }
  return (
    <ol className="pr-next">
      {items.map((i) => (
        <li key={i.key}>{i.node}</li>
      ))}
    </ol>
  );
}

function AchievementsLine({ d }: { d: Achievements }) {
  const got = (d.items ?? []).filter((i) => i.unlocked);
  if (!got.length) return <p className="pr-empty">Chưa đạt thành tựu nào (0/{Number(d.total) || 0}).</p>;
  return (
    <p>
      Đã đạt {got.length}/{Number(d.total)}: {got.map((i) => `${i.title} (${dayOf(i.unlocked_at)})`).join("; ")}.
    </p>
  );
}

export function PrintReport({ name }: { name: string }) {
  const progress = useProgress().data;
  const achievements = useAchievements().data;
  const { titles } = useTaskTitles();
  const host = document.getElementById("print-report");
  if (!host || !progress) return null;
  const rows = progress.results ?? [];
  const first = rows[0];
  const last = rows[rows.length - 1];
  const span = first && last ? ` · ${rows.length} bài có điểm, ${dayOf(first.created_at)}–${dayOf(last.created_at)}` : "";
  return createPortal(
    <>
      <header className="pr-head">
        <p className="pr-brand">SpeakUp · Báo cáo tiến độ</p>
        <h1>{name}</h1>
        <p className="pr-meta">
          In ngày {dayOf(new Date().toISOString())}
          {span}
        </p>
      </header>
      <section>
        <h2>Kết quả</h2>
        <Summary d={progress} titles={titles} />
      </section>
      <section>
        <h2>Cần luyện tiếp</h2>
        <Next progress={progress} />
      </section>
      {achievements && (
        <section>
          <h2>Thành tựu</h2>
          <AchievementsLine d={achievements} />
        </section>
      )}
      <p className="pr-foot">
        Điểm là ước lượng của máy để luyện tập, không phải chứng chỉ CEFR. Chênh lệch nhỏ giữa hai bài nằm trong sai số
        đo; giảng viên quyết định cuối cùng.
      </p>
    </>,
    host,
  );
}
