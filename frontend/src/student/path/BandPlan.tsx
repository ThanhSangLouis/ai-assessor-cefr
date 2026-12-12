// "Học theo band" (D074): the bands the learner studies, from where they are (suggested by
// the latest assessment, theirs to change) to where they want to be. A path a teacher
// assigned takes its place, with who assigned it. The bar is the one of the mockup (D092).
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { type FormEvent, useRef, useState } from "react";
import { api, explain } from "../../api/client";
import { notify } from "../../lib/shell";
import { Icon } from "../../ui/Icon";
import { AppSelect } from "../account/AppSelect";
import { BANDS_KEY } from "./queries";
import type { Band } from "../types";
import { BANDS } from "./model";
import type { BandsView, Plan } from "./types";

/** The learner's name for each band, as the plan's form shows it. */
const BAND_LEVEL: Record<string, string> = {
  A1: "Mới bắt đầu",
  A2: "Sơ cấp",
  B1: "Trung cấp",
  B2: "Trung cao cấp",
  C1: "Cao cấp",
  C2: "Thành thạo",
};

const rank = (band: string): number => (BANDS as readonly string[]).indexOf(band);

export function BandPlan() {
  const query = useQuery({
    queryKey: BANDS_KEY,
    queryFn: () => api.get("/api/v1/learn/bands") as Promise<BandsView>,
    retry: false,
  });
  // Bands are a learner's: anyone else sees the path alone.
  if (query.isError) return null;
  if (!query.data) {
    return (
      <section className="rm-band" id="band-plan" aria-busy="true" aria-live="polite">
        <div className="skeleton skeleton-row" />
      </section>
    );
  }
  // A new answer draws the box again, as the page always did after a change.
  return <BandBox key={query.dataUpdatedAt} data={query.data} />;
}

function BandBox({ data: d }: { data: BandsView }) {
  const qc = useQueryClient();
  const plan: Plan | null = d.plan;
  const planFrom = plan?.goal.band_from || d.suggested_from;
  const planTo = plan?.goal.band_to || d.suggested_to;
  const [from, setFrom] = useState(planFrom);
  const [to, setTo] = useState(planTo);
  const dialogRef = useRef<HTMLDialogElement>(null);
  const removeRef = useRef<HTMLButtonElement>(null);
  const unchanged = !!plan && from === plan.goal.band_from && to === plan.goal.band_to;

  const make = useMutation({
    mutationFn: () => api.post("/api/v1/learn/bands", { band_from: from as Band, band_to: to as Band }),
    onSuccess: () => {
      notify(`Đã tạo lộ trình ${from} → ${to}.`, "ok");
      void qc.invalidateQueries({ queryKey: ["learn"] });
    },
    onError: (error) => notify(explain(error), "error"),
  });

  const drop = useMutation({
    mutationFn: () => api.delete("/api/v1/learn/plan"),
    onSuccess: () => {
      dialogRef.current?.close();
      notify("Đã bỏ lộ trình. Tiến độ học vẫn được giữ lại.", "ok");
      void qc.invalidateQueries({ queryKey: ["learn"] });
    },
    onError: (error) => notify(explain(error), "error"),
  });

  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (make.isPending || unchanged) return;
    if (rank(from) > rank(to)) {
      notify("Band mục tiêu phải cao hơn hoặc bằng band bắt đầu.", "error");
      return;
    }
    if (plan?.goal.assigned_by && !window.confirm("Lộ trình hiện tại do giảng viên giao. Tạo lộ trình riêng sẽ thay nó, vẫn tạo?")) return;
    make.mutate();
  };

  const options = () =>
    BANDS.map((b) => (
      <option key={b} value={b}>
        {b} · {BAND_LEVEL[b]}
      </option>
    ));

  const done = plan?.lessons_completed ?? 0;
  const total = plan?.lessons_total ?? 0;
  const pct = total ? Math.min(100, Math.round((done / total) * 100)) : 0;
  const range = plan && plan.goal.band_from === plan.goal.band_to ? plan.goal.band_from : `${planFrom} → ${planTo}`;

  return (
    <section className="rm-band" id="band-plan" aria-busy="false" aria-live="polite">
      <details className="rm-plan-settings">
        <summary>
          <Icon name="target" className="icon bp-target" />
          <span className="bp-heading">Lộ trình học</span>
          {plan && (
            <>
              <span className="bp-status">
                <Icon name="check" />
                Đang học
              </span>
              <span className="bp-collapsed-progress">
                {planFrom === planTo ? planFrom : `${planFrom} → ${planTo}`} · {done}/{total} bài
              </span>
            </>
          )}
          <span className="bp-toggle" aria-label="Mở hoặc thu gọn chỉnh lộ trình" title="Mở hoặc thu gọn">
            <Icon name="chevron-down" />
          </span>
        </summary>
        <div className="bp-editor">
          <form id="band-form" className="bp-form" onSubmit={submit}>
            <div className="bp-selection">
              <div className="bp-field" title={d.assessed_band ? `Gợi ý từ kết quả đánh giá: ${d.assessed_band}` : undefined}>
                <AppSelect id="band-from" aria-label="Trình độ hiện tại" value={from} onChange={(e) => setFrom(e.target.value)}>
                  {options()}
                </AppSelect>
              </div>
              <span className="bp-range-arrow" aria-hidden="true">
                <Icon name="arrow-right" />
              </span>
              <div className="bp-field">
                <AppSelect id="band-to" aria-label="Mục tiêu" value={to} onChange={(e) => setTo(e.target.value)}>
                  {options()}
                </AppSelect>
              </div>
            </div>
            <button type="submit" className="bp-submit" disabled={make.isPending || unchanged}>
              <Icon name="refresh" />
              <span>{plan ? "Cập nhật lộ trình" : "Tạo lộ trình"}</span>
            </button>
          </form>
          <div className="bp-assessment">
            <a href="/" className="bp-assessment-button">
              <Icon name="sparkle" />
              <span>Kiểm tra trình độ</span>
            </a>
          </div>
        </div>
        {plan && (
          <div className="bp-plan">
            <div className="bp-current">
              <Icon name="path" className="icon bp-route-icon" />
              <div className="bp-current-text">
                <h3>Lộ trình hiện tại: {range}</h3>
                {plan.goal.assigned_by && (
                  <p>
                    do giảng viên <b>{plan.goal.assigned_by}</b> giao
                    {plan.goal.path_title ? ` (“${plan.goal.path_title}”)` : ""}
                  </p>
                )}
              </div>
              <div className="bp-progress">
                <span className="bp-count">
                  {done}/{total} bài
                </span>
                <div className="bp-meter" role="progressbar" aria-label="Tiến độ lộ trình" aria-valuemin={0} aria-valuemax={100} aria-valuenow={pct}>
                  <span style={{ width: `${pct}%` }} />
                </div>
                <span className="bp-percent">{pct}%</span>
              </div>
              <button
                ref={removeRef}
                type="button"
                className="bp-remove"
                id="band-close"
                aria-label="Bỏ lộ trình"
                title="Bỏ lộ trình"
                onClick={() => dialogRef.current?.showModal()}
              >
                <Icon name="trash" />
              </button>
            </div>
          </div>
        )}
      </details>
      <dialog
        ref={dialogRef}
        id="bp-remove-dialog"
        className="bp-remove-dialog"
        aria-labelledby="bp-remove-title"
        aria-describedby="bp-remove-description"
        onClose={() => removeRef.current?.focus()}
        onCancel={(e) => {
          if (drop.isPending) e.preventDefault();
        }}
        onClick={(e) => {
          const rect = e.currentTarget.getBoundingClientRect();
          const outside = e.clientX < rect.left || e.clientX > rect.right || e.clientY < rect.top || e.clientY > rect.bottom;
          if (!drop.isPending && e.target === e.currentTarget && outside) e.currentTarget.close();
        }}
      >
        <div className="bp-dialog-heading">
          <span className="bp-dialog-mark">
            <Icon name="trash" />
          </span>
          <h2 id="bp-remove-title">Bỏ lộ trình?</h2>
        </div>
        <p id="bp-remove-description">Tiến độ học vẫn được giữ lại.</p>
        <div className="bp-dialog-actions">
          <button type="button" className="bp-dialog-cancel" autoFocus onClick={() => dialogRef.current?.close()}>
            Hủy
          </button>
          <button type="button" className="bp-dialog-confirm" disabled={drop.isPending} onClick={() => drop.mutate()}>
            <Icon name="trash" />
            <span>{drop.isPending ? "Đang bỏ…" : "Bỏ lộ trình"}</span>
          </button>
        </div>
      </dialog>
    </section>
  );
}
