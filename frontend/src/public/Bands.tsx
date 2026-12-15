// D028: what each band describes, and, for every aspect, whether the machine measures
// any of it. Content: report/bands.py; thresholds: the scoring model in force, so the
// page and the scorer cannot disagree. Owner, 07/11/2026: fewer words, pictures first,
// no model names. The long explanations stay one click away (details).
import { Icon } from "../ui/Icon";

export interface BandsProps {
  rows: {
    key: string;
    name: string;
    provenance: "indirect" | "not_measured";
    provenance_name: string;
    measured_by: string | null;
    blind_to: string;
    bands: Record<string, string>;
  }[];
  spans: { band: string; low: number | null; high: number | null }[];
}

const LEVEL: Record<string, string> = {
  A1: "Mới bắt đầu",
  A2: "Sơ cấp",
  B1: "Trung cấp",
  B2: "Trung cao",
  C1: "Cao cấp",
  C2: "Thành thạo",
};

export function range(low: number | null, high: number | null): string {
  if (low === null) return `dưới ${high!.toFixed(2)}`;
  if (high === null) return `từ ${low.toFixed(2)}`;
  return `${low.toFixed(2)} – ${high.toFixed(2)}`;
}

/** D031: a band as a block of the product's mark. */
export function Cube({ label, className, height }: { label: string; className: string; height: number }) {
  return (
    <span className={`cube ${className}`} style={{ "--h": `${height}px` } as React.CSSProperties}>
      <span className="f-front">{label}</span>
      <span className="f-side"></span>
      <span className="f-top"></span>
    </span>
  );
}

export function Bands({ props }: { props: BandsProps }) {
  return (
    <div className="bands-page">
      <header className="bands-head">
        <h1>
          <span className="head-icon">
            <Icon name="target" />
          </span>
          Band A1 đến C2 nghĩa là gì
        </h1>
        <p className="bands-lede">Máy cho một điểm 1–6, rồi xếp vào một band. Giảng viên là người chốt.</p>
      </header>

      <section className="bands-scale" aria-labelledby="scale-h">
        <h2 id="scale-h" className="visually-hidden">
          Từ điểm sang band
        </h2>
        <div className="cube-stage" aria-hidden="true">
          <div className="cube-row">
            {props.spans.map((s, i) => (
              <Cube key={s.band} label={s.band} className={i >= 4 ? "is-solid" : i >= 2 ? "tone-2" : "tone-1"} height={40 + 16 * i} />
            ))}
          </div>
        </div>
        <ol className="band-ladder">
          {props.spans.map((s) => (
            <li key={s.band}>
              <span className="band-name">{s.band}</span>
              <span className="band-level">{LEVEL[s.band]}</span>
              <span className="band-range">{range(s.low, s.high)}</span>
            </li>
          ))}
        </ol>
        <p className="bands-note">
          <Icon name="headphones" />
          Bài sát ranh giới hai band luôn được giảng viên nghe lại.
        </p>
      </section>

      <section className="bands-aspects" aria-labelledby="aspects-h">
        <div className="bands-section-head">
          <h2 id="aspects-h">Máy đo được gì</h2>
          <div className="prov-legend" aria-label="Chú thích nhãn">
            <span className="prov prov-indirect">
              <Icon name="eye" /> Máy đo gián tiếp
            </span>
            <span className="prov prov-not_measured">
              <Icon name="eye-off" /> Máy không đo
            </span>
          </div>
        </div>
        <div className="aspect-grid">
          {props.rows.map((row) => (
            <article key={row.key} className="aspect-card" aria-labelledby={`aspect-${row.key}`} data-provenance={row.provenance}>
              <div className="aspect-head">
                <h3 id={`aspect-${row.key}`}>{row.name}</h3>
                <span className={`prov prov-${row.provenance}`}>
                  <Icon name={row.provenance === "indirect" ? "eye" : "eye-off"} />
                  {row.provenance_name}
                </span>
              </div>
              {row.measured_by ? (
                <ul className="aspect-chips" aria-label="Máy dùng">
                  {/* A list of measures becomes chips; one with its own examples in brackets stays whole. */}
                  {(row.measured_by.includes("(") ? [row.measured_by] : row.measured_by.split(", ")).map((part) => (
                    <li key={part}>{part}</li>
                  ))}
                </ul>
              ) : (
                <p className="aspect-teacher">
                  <Icon name="user" />
                  Giảng viên đánh giá
                </p>
              )}
              <details className="aspect-more">
                <summary>Máy không thấy gì</summary>
                <p>{row.blind_to}</p>
              </details>
              {row.bands.A2 && (
                <details className="aspect-more">
                  <summary>Mô tả A1 → C2</summary>
                  <div className="band-columns">
                    {Object.entries(row.bands).map(([band, text]) => (
                      <div key={band} className="band-col">
                        <p className="band-label">{band}</p>
                        <p>{text}</p>
                      </div>
                    ))}
                  </div>
                </details>
              )}
            </article>
          ))}
        </div>
      </section>

      <section className="bands-limits" aria-labelledby="limits-h">
        <h2 id="limits-h">Giới hạn cần biết</h2>
        <ul className="limit-grid">
          {(
            [
              ["info", "Là ước lượng", "Chưa hiệu chuẩn trên giọng sinh viên Việt Nam."],
              ["chart", "Một điểm tổng", "Không có điểm riêng cho từng tiêu chí."],
              ["heart", "Người nói lắp", "Có thể bị ước lượng trôi chảy thấp; báo giảng viên nghe lại."],
              ["volume", "Không chấm giọng", "Máy nghe không rõ có thể do micro hay tiếng ồn."],
            ] as const
          ).map(([icon, title, text]) => (
            <li key={title}>
              <Icon name={icon} />
              <b>{title}</b>
              <span>{text}</span>
            </li>
          ))}
        </ul>
        <p className="bands-source">
          Mô tả band diễn đạt lại theo Khung CEFR (bản bổ sung 2020), chờ giảng viên Ngoại ngữ duyệt.
        </p>
      </section>
    </div>
  );
}
