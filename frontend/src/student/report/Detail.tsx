// The technical detail of one answer (FR-27): the measurements of each aspect, where they stand,
// the windows of a long recording, the audio quality, and the versions that produced the result. A
// teacher and an administrator read it; a learner's report does not carry it (SCRUM-195). It is folded,
// and printing opens every fold. On a refused answer it is open, and there the audio quality is the explanation.
import {
  ASPECT_CAVEATS,
  ASPECT_MEASURES,
  clock,
  completeness,
  CRITERION_NAMES,
  INDICATOR_NAMES,
  SPREAD_DISAGREE,
  spreadIsWide,
  standingPercent,
  windowTotal,
  windowWidth,
} from "./model";
import type { Assessment, ReportData } from "./types";

export function DetailCard({ data, a, open }: { data: ReportData; a: Assessment; open: boolean }) {
  return (
    <details className="card anchor-target detail-card" id="report-detail" open={open}>
      <summary>Chi tiết kỹ thuật</summary>
      {!open && (
        <>
          <div id="report-aspects">
            <Aspects a={a} />
            <Indicators a={a} />
          </div>
          <Windows a={a} />
        </>
      )}
      <Quality data={data} />
      <Provenance data={data} a={a} />
    </details>
  );
}

const crit = (c: string) => CRITERION_NAMES[c] ?? c;

/** No per-aspect score exists: the table says what the machine measures for each aspect and how much of it it could compute. */
function Aspects({ a }: { a: Assessment }) {
  const rows = a.criteria ?? [];
  return (
    <>
      <h2 id="aspects-h">Các khía cạnh được đo</h2>
      <p className="muted">
        Không có điểm riêng cho từng khía cạnh: mô hình chỉ cho <b>một điểm tổng thể</b>. Bảng nói máy đo gì ở mỗi khía cạnh.
      </p>
      {rows.length === 0 ? (
        <p className="muted">Không có phép đo nào cho bài này.</p>
      ) : (
        <>
          <table>
            <thead>
              <tr>
                <th>Khía cạnh</th>
                <th>Hệ thống đo gì</th>
                <th>Đầy đủ dữ liệu</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((c, i) => {
                // `coverage` is the name now; `confidence` is the old name, still in reports stored before the rename.
                const done = completeness(c.coverage ?? c.confidence);
                const caveat = ASPECT_CAVEATS[c.criterion];
                return (
                  <tr key={i}>
                    <td>
                      <b>{crit(c.criterion)}</b>
                    </td>
                    <td>
                      {ASPECT_MEASURES[c.criterion] ?? "—"}
                      {caveat && (
                        <>
                          <br />
                          <span className="muted">{caveat}</span>
                        </>
                      )}
                    </td>
                    <td>
                      {done.percent == null ? (
                        <span className="muted">Không đo được trên bản ghi này</span>
                      ) : (
                        <>
                          <b>{done.percent}%</b> phép đo tính được
                          {!done.full && (
                            <>
                              <br />
                              <span className="muted">Một số phép đo thiếu dữ liệu</span>
                            </>
                          )}
                        </>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
          {/* The one line the column header alone cannot carry: this is not a confidence of the score. */}
          <p className="muted">
            <b>Đầy đủ dữ liệu</b>: phần phép đo tính được trên bản ghi, không phải độ đúng của điểm.
          </p>
        </>
      )}
    </>
  );
}

/** D022: where each measurement stands among the reference answers. A position, not a score. */
function Indicators({ a }: { a: Assessment }) {
  const rows = a.indicators ?? [];
  if (!rows.length) return null;
  return (
    <details className="fold">
      <summary>Chỉ báo theo khía cạnh (không phải điểm), {rows.length} phép đo</summary>
      <p className="muted">
        Mỗi dòng cho biết phép đo của bạn đứng ở đâu so với các bài nói trong tập tham chiếu. Đây là vị trí, không phải
        điểm; mô hình chỉ có một điểm tổng thể.
      </p>
      <table>
        <thead>
          <tr>
            <th>Khía cạnh</th>
            <th>Phép đo</th>
            <th>Vị trí</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((r, i) => (
            <tr key={i}>
              <td>{crit(r.criterion)}</td>
              <td>{INDICATOR_NAMES[r.feature] ?? r.feature}</td>
              <td>tốt hơn khoảng {standingPercent(r.percentile, r.higher_is_better)}% bài tham chiếu</td>
            </tr>
          ))}
        </tbody>
      </table>
    </details>
  );
}

/**
 * A long recording is scored in windows and the median is taken. That rule is not validated, so the
 * page never shows the aggregated number alone: it shows where each window fell, what each got, and
 * how far apart they were (the spread is the figure that carries the warning).
 */
function Windows({ a }: { a: Assessment }) {
  const ws = a.windows ?? [];
  if (ws.length < 2) return null;
  const scored = ws.filter((w) => w.overall_score != null);
  const total = windowTotal(ws);
  const spread = a.window_spread;
  const failed = ws.length - scored.length;
  return (
    <>
      <h3 className="block-title">Bài dài được chấm theo từng đoạn</h3>
      <div className="notice notice-warn">
        <b>Điểm tạm, chưa kiểm định.</b> Bản ghi dài {Math.round(total)} giây, dài hơn mọi bài mà mô hình từng được huấn
        luyện. Hệ thống cắt thành {ws.length} đoạn nằm trong tầm mô hình chấm được, chấm riêng từng đoạn rồi lấy{" "}
        <b>trung vị</b>. Cách gộp này là một quy tắc có lý lẽ nhưng <b>chưa được kiểm định trên dữ liệu</b>, nên bài luôn
        được chuyển cho giảng viên. Muốn có điểm chấm trực tiếp thì nộp bài ngắn hơn.
      </div>
      {/* Laid out to scale: the windows tile the whole recording without gaps. */}
      <div className="window-strip" role="list">
        {ws.map((w) => (
          <div
            key={w.index}
            className={`window-chunk${w.overall_score == null ? " unscored" : ""}`}
            role="listitem"
            style={{ flex: `0 0 ${windowWidth(w, total, ws.length).toFixed(2)}%` }}
            title={`Đoạn ${w.index + 1}: ${clock(w.start_s)}–${clock(w.end_s)}`}
          >
            <b>{w.overall_score == null ? "chưa chấm được" : `${w.overall_score.toFixed(2)} · ${w.band}`}</b>
            <span className="muted">
              {clock(w.start_s)}–{clock(w.end_s)}
            </span>
          </div>
        ))}
      </div>
      {spread != null && scored.length > 1 && (
        <p className={spreadIsWide(spread) ? "notice notice-warn" : "muted"}>
          Khoảng cách giữa đoạn cao nhất và thấp nhất: <b>{spread.toFixed(2)} điểm</b>.{" "}
          {spread >= SPREAD_DISAGREE
            ? "Các đoạn chênh nhau nhiều, nên con số tổng ở trên đang che mất hai phần bài nói rất khác nhau. Hãy nghe lại từng đoạn thay vì đọc mỗi điểm tổng."
            : "Các đoạn cho kết quả gần nhau, nên điểm tổng phản ánh khá nhất quán cả bài."}
        </p>
      )}
      {failed > 0 && <p className="muted">{failed} đoạn không chấm được và đã bị loại khỏi phép tính trung vị.</p>}
    </>
  );
}

function Quality({ data }: { data: ReportData }) {
  const q = data.audio_quality;
  if (!q) return null;
  return (
    <>
      <h3 className="block-title">Chất lượng bản ghi</h3>
      <table className="kv">
        <tbody>
          <tr>
            <th>Kết luận</th>
            <td>{q.qc_status}</td>
          </tr>
          <tr>
            <th>Thời lượng</th>
            <td>{(q.duration_ms / 1000).toFixed(1)} giây</td>
          </tr>
          <tr>
            <th>Tần số mẫu</th>
            <td>{q.sample_rate_hz} Hz</td>
          </tr>
          <tr>
            <th>Tỷ lệ im lặng</th>
            <td>{q.silence_ratio}</td>
          </tr>
          <tr>
            <th>Tỷ lệ chạm trần</th>
            <td>{q.clipping_ratio}</td>
          </tr>
          <tr>
            <th>Tín hiệu trên nhiễu</th>
            <td>{q.snr_db == null ? "không đo được" : `${q.snr_db} dB`}</td>
          </tr>
        </tbody>
      </table>
    </>
  );
}

/** FR-27: the provenance fields appear at the foot of the detail: the versions that produced the result. */
function Provenance({ data, a }: { data: ReportData; a: Assessment }) {
  const rows: [string, string | null | undefined][] = [
    ["Phiên bản mô hình", a.model_version],
    ["Phiên bản đặc trưng", a.feature_version],
    [
      "Mô hình nhận dạng",
      data.speech_recognition ? `${data.speech_recognition.engine} / ${data.speech_recognition.model_version}` : null,
    ],
    ["Bản đồ band", a.band_map_version],
    ["Hiệu chuẩn", a.calibration_version],
    ["Bộ ngưỡng QC", data.audio_quality?.qc_config_version],
    ["Phiên bản đề", data.prompt_version],
    ["Thời điểm chấm", a.scored_at],
  ];
  return (
    <>
      <h3 className="block-title">Nguồn gốc kết quả</h3>
      <table className="kv">
        <tbody>
          {rows.map(([label, value]) => (
            <tr key={label}>
              <th>{label}</th>
              <td>
                <code>{value ?? "chưa có"}</code>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </>
  );
}
