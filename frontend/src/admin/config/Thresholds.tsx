import { useQuery } from "@tanstack/react-query";
import { useActionState, useState } from "react";
import { api } from "../../api/client";
import type { QcConfig } from "../../api/types";
import { notify } from "../../lib/shell";
import { useConfirm } from "../../ui/Confirm";
import { Badge, ErrorBox, Loading, Panel } from "../../ui/Panel";
import { SubmitButton } from "../../ui/SubmitButton";
import { keys } from "../queries";
import { checkThresholds, typed } from "./rules";
import { useSaveThresholds } from "./useConfigMutations";

// FR-08: the editable thresholds as a grid, one row per measure and one column per
// outcome, so every input lines up with the ones it is compared to. Each cell names
// the key it edits and the sign the check uses. Ranges and order are checked here
// (rules.ts), so each field says what is wrong with it, and again by the server.
// SCRUM-182: `tip` is what the field means, in a sentence, shown on hover and focus.
type Cell = [key: string, group: string, sub: string, sign: string, tip: string] | null;
const MATRIX: [measure: string, unit: string, review: Cell, reject: Cell][] = [
  [
    "Thời lượng quá ngắn",
    "giây",
    ["review_duration_s", "duration_s", "review_below", "<", "Bài ngắn hơn số giây này vẫn được chấm, nhưng giảng viên xem lại vì máy có ít dữ liệu."],
    ["min_duration_s", "duration_s", "reject_below", "<", "Bài ngắn hơn số giây này bị từ chối: quá ngắn để chấm."],
  ],
  ["Thời lượng quá dài", "giây", null, ["max_duration_s", "duration_s", "reject_above", ">", "Bài dài hơn số giây này bị từ chối."]],
  [
    "Méo tiếng",
    "tỷ lệ 0–1",
    ["review_clipping_ratio", "clipping_ratio", "review_at", "≥", "Phần âm thanh bị méo do nói quá to hoặc quá sát micro. Từ mức này, giảng viên xem lại."],
    ["max_clipping_ratio", "clipping_ratio", "reject_above", ">", "Méo nhiều hơn mức này thì bài bị từ chối: máy nghe không còn chính xác."],
  ],
  [
    "Im lặng",
    "tỷ lệ 0–1",
    ["review_silence_ratio", "silence_ratio", "review_at", "≥", "Phần bản ghi không có tiếng nói. Từ mức này, giảng viên xem lại."],
    ["max_silence_ratio", "silence_ratio", "reject_above", ">", "Im lặng nhiều hơn mức này thì bài bị từ chối: gần như không có tiếng nói."],
  ],
  [
    "Nhiễu nền (SNR)",
    "dB",
    ["review_snr_db", "snr_db", "review_below", "<", "Tiếng nói to hơn tiếng ồn bao nhiêu; số càng cao càng sạch. Dưới mức này, giảng viên xem lại."],
    ["min_snr_db", "snr_db", "reject_below", "<", "Dưới mức này thì bài bị từ chối: tiếng ồn át tiếng nói."],
  ],
];
const CELLS = MATRIX.flatMap(([, , a, b]) => [a, b]).filter((c): c is NonNullable<Cell> => c !== null);

const current = (data: QcConfig, group: string, sub: string): string => {
  const v = (data[group] as Record<string, unknown> | undefined)?.[sub];
  return v == null ? "" : String(v);
};

/** The checks every submission passes before it is scored, edited and versioned here. */
export function Thresholds() {
  const q = useQuery({ queryKey: keys.config, queryFn: () => api.get("/api/v1/admin/config") });
  const d = q.data;
  return (
    <Panel
      id="config-body"
      icon="scale"
      title="Ngưỡng kiểm tra bài nộp"
      titleId="config-h"
      actions={d?.qc_config_version && <Badge>Phiên bản {d.qc_config_version}</Badge>}
    >
      {q.isPending && <Loading rows={4} />}
      {q.isError && <ErrorBox error={q.error} retry={() => q.refetch()} />}
      {d && (
        <ThresholdForm key={`${d.qc_config_version ?? ""}|${d.changed_at ?? ""}`} data={d} />
      )}
    </Panel>
  );
}

function ThresholdForm({ data }: { data: QcConfig }) {
  const ask = useConfirm();
  const saveThresholds = useSaveThresholds();
  const fields = data.editable_fields ?? {};
  const cells = CELLS.filter(([key]) => fields[key]);
  const initial = () => Object.fromEntries(cells.map(([key, group, sub]) => [key, current(data, group, sub)]));
  const [values, setValues] = useState<Record<string, string>>(initial);

  // "10.0" is the 10 in force: only another number, or an emptied field, is an edit.
  const edited = new Set(cells.filter(([key, group, sub]) => typed(values[key] ?? "") !== typed(current(data, group, sub))).map(([key]) => key));
  const errors = checkThresholds(values, Object.fromEntries(cells.map(([key]) => [key, fields[key]!])), edited);
  const wrong = Object.keys(errors).length;
  const changes = Object.fromEntries([...edited].map((key) => [key, Number(values[key])]));
  const dirty = edited.size > 0;
  const label = (key: string) => {
    const row = MATRIX.find(([, , review, reject]) => review?.[0] === key || reject?.[0] === key)!;
    return `${row[0]}, ${row[2]?.[0] === key ? "chuyển duyệt" : "từ chối"}`;
  };

  // React 19 Action: the form's submit runs it; it returns the error to show, if any,
  // and the submit button reads its pending state (SubmitButton, useFormStatus).
  const [error, handleSave] = useActionState(async (): Promise<string> => {
    if (!dirty) return "";
    if (wrong) {
      document.getElementById(`cfg-${cells.find(([key]) => errors[key])![0]}`)?.focus();
      return "";
    }
    const list = Object.entries(changes)
      .map(([k, v]) => `${label(k)}: ${v}`)
      .join("; ");
    const sure = await ask({ title: "Lưu ngưỡng mới?", message: `${list}. Bài nộp từ bây giờ được kiểm tra theo ngưỡng này.`, ok: "Lưu ngưỡng" });
    if (!sure) return "";
    try {
      const d = await saveThresholds.mutateAsync(changes);
      // The new version remounts this form (key in Thresholds) with the values in force.
      notify(`Đã lưu ngưỡng, phiên bản ${d.qc_config_version}.`, "ok");
      return "";
    } catch (err) {
      return err instanceof Error ? err.message : "Không lưu được ngưỡng.";
    }
  }, "");

  if (!data.editable_here || !cells.length) return <p className="muted">Ngưỡng đặt bằng biến môi trường, không sửa ở đây.</p>;

  const input = (cell: Cell, outcome: string, measure: string) => {
    if (!cell || !fields[cell[0]]) return <span className="adm-qc-none" aria-hidden="true">—</span>;
    const [key, , , sign, tip] = cell;
    const range = fields[key]!;
    const changed = key in changes;
    const says = errors[key];
    return (
      <div className={`adm-qc-cell${changed ? " changed" : ""}${says ? " invalid" : ""}`}>
        <label className="unit-input">
          <span className="adm-qc-sign" aria-hidden="true">
            {sign}
          </span>
          <input
            id={`cfg-${key}`}
            name={key}
            type="number"
            step={range.max <= 1 ? "0.01" : "0.5"}
            min={range.min}
            max={range.max}
            aria-label={`${measure}: ${outcome} khi ${sign} giá trị này`}
            aria-describedby={says ? `err-${key} tip-${key}` : `tip-${key}`}
            aria-invalid={says ? true : undefined}
            value={values[key] ?? ""}
            onChange={(e) => setValues((v) => ({ ...v, [key]: e.target.value }))}
          />
        </label>
        {says ? (
          <span className="adm-field-error" id={`err-${key}`}>
            {says}
          </span>
        ) : (
          <span className="cell-sub">
            {range.min} – {range.max}
          </span>
        )}
        <span className="adm-tip" role="tooltip" id={`tip-${key}`}>
          {tip}
        </span>
      </div>
    );
  };

  return (
    <form className="adm-thresholds" action={handleSave} noValidate>
      <div className="adm-qc" role="table" aria-label="Ngưỡng kiểm tra bài nộp">
        <div className="adm-qc-row adm-qc-head" role="row">
          <span role="columnheader">Tiêu chí</span>
          <span role="columnheader">Chuyển giảng viên duyệt khi</span>
          <span role="columnheader">Từ chối khi</span>
        </div>
        {MATRIX.map(([measure, unit, review, reject]) => (
          <div className="adm-qc-row" role="row" key={measure}>
            <span role="rowheader" className="adm-qc-measure">
              <b>{measure}</b>
              <span className="cell-sub">{unit}</span>
            </span>
            <span role="cell">{input(review, "chuyển duyệt", measure)}</span>
            <span role="cell">{input(reject, "từ chối", measure)}</span>
          </div>
        ))}
      </div>
      <div className="adm-form-foot">
        <span className={error || wrong ? "error" : "muted"} aria-live="polite">
          {wrong ? `${wrong} ô chưa hợp lệ` : error || (dirty ? `${edited.size} ngưỡng chưa lưu` : "Chưa có thay đổi")}
        </span>
        {/* A plain button, not type="reset": React resets a form once its action ends, and an
            onReset would then undo what was typed each time a save stops at an invalid field. */}
        <button type="button" className="secondary" disabled={!dirty} onClick={() => setValues(initial())}>
          Hoàn tác
        </button>
        <SubmitButton disabled={!dirty}>Lưu ngưỡng mới</SubmitButton>
      </div>
    </form>
  );
}
