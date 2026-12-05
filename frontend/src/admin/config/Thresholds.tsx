import { useQuery } from "@tanstack/react-query";
import { useActionState, useState } from "react";
import { api } from "../../api/client";
import type { QcConfig } from "../../api/types";
import { localTime } from "../../lib/format";
import { notify } from "../../lib/shell";
import { useConfirm } from "../../ui/Confirm";
import { ErrorBox, Loading, Panel } from "../../ui/Panel";
import { SubmitButton } from "../../ui/SubmitButton";
import { keys } from "../queries";
import { useSaveThresholds } from "./useConfigMutations";

// Each editable threshold (FR-08): its key, where its value sits in the GET payload,
// and how to say it. The server judges ranges and ordering; this only lays them out.
const EDITABLE: [key: string, group: string, sub: string, label: string][] = [
  ["min_duration_s", "duration_s", "reject_below", "Thời lượng: từ chối nếu ngắn hơn (giây)"],
  ["review_duration_s", "duration_s", "review_below", "Thời lượng: chuyển duyệt nếu ngắn hơn (giây)"],
  ["max_duration_s", "duration_s", "reject_above", "Thời lượng: từ chối nếu dài hơn (giây)"],
  ["review_clipping_ratio", "clipping_ratio", "review_at", "Méo tiếng: chuyển duyệt từ tỷ lệ"],
  ["max_clipping_ratio", "clipping_ratio", "reject_above", "Méo tiếng: từ chối trên tỷ lệ"],
  ["review_silence_ratio", "silence_ratio", "review_at", "Im lặng: chuyển duyệt từ tỷ lệ"],
  ["max_silence_ratio", "silence_ratio", "reject_above", "Im lặng: từ chối trên tỷ lệ"],
  ["min_snr_db", "snr_db", "reject_below", "Nhiễu nền: từ chối nếu SNR dưới (dB)"],
  ["review_snr_db", "snr_db", "review_below", "Nhiễu nền: chuyển duyệt nếu SNR dưới (dB)"],
];

const current = (data: QcConfig, group: string, sub: string): string => {
  const v = (data[group] as Record<string, unknown> | undefined)?.[sub];
  return v == null ? "" : String(v);
};

/** The checks every submission passes before it is scored, edited and versioned here. */
export function Thresholds() {
  const q = useQuery({ queryKey: keys.config, queryFn: () => api.get("/api/v1/admin/config") });
  const d = q.data;
  const meta = d
    ? [
        d.qc_config_version ? `Phiên bản ${d.qc_config_version}` : "",
        d.changed_at ? `sửa lần cuối ${localTime(d.changed_at)}${d.changed_by ? ` bởi ${d.changed_by}` : ""}` : "chưa sửa lần nào",
        typeof d.max_bytes === "number" ? `tệp tối đa ${Math.round(d.max_bytes / 1048576)} MB` : "",
      ]
        .filter(Boolean)
        .join(" · ")
    : "";
  return (
    <Panel id="config-body" icon="scale" title="Ngưỡng kiểm tra bài nộp" titleId="config-h">
      {q.isPending && <Loading rows={4} />}
      {q.isError && <ErrorBox error={q.error} retry={() => q.refetch()} />}
      {d && (
        <>
          <p className="muted adm-meta">{meta}</p>
          <ThresholdForm key={`${d.qc_config_version ?? ""}|${d.changed_at ?? ""}`} data={d} />
        </>
      )}
    </Panel>
  );
}

function ThresholdForm({ data }: { data: QcConfig }) {
  const ask = useConfirm();
  const saveThresholds = useSaveThresholds();
  const fields = data.editable_fields ?? {};
  const rows = EDITABLE.filter(([key]) => fields[key]);
  const initial = () => Object.fromEntries(rows.map(([key, group, sub]) => [key, current(data, group, sub)]));
  const [values, setValues] = useState<Record<string, string>>(initial);

  const changes = Object.fromEntries(
    rows.filter(([key, group, sub]) => values[key] !== "" && values[key] !== current(data, group, sub)).map(([key]) => [key, Number(values[key])]),
  );
  const dirty = Object.keys(changes).length > 0;

  // React 19 Action: the form's submit runs it; it returns the error to show, if any,
  // and the submit button reads its pending state (SubmitButton, useFormStatus).
  const [error, handleSave] = useActionState(async (): Promise<string> => {
    if (!dirty) return "Chưa có ngưỡng nào thay đổi.";
    const list = Object.entries(changes)
      .map(([k, v]) => `${k} = ${v}`)
      .join(", ");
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

  if (!data.editable_here || !rows.length) return <p className="muted">Ngưỡng được đặt bằng biến môi trường trên máy chủ, không sửa ở đây.</p>;

  return (
    <form className="adm-thresholds" action={handleSave} onReset={() => setValues(initial())}>
      <div className="adm-threshold-grid">
        {rows.map(([key, , , label]) => {
          const range = fields[key]!;
          return (
            <div className="field" key={key}>
              <label htmlFor={`cfg-${key}`}>{label}</label>
              <input
                id={`cfg-${key}`}
                name={key}
                type="number"
                step={range.max <= 1 ? "0.01" : "0.5"}
                min={range.min}
                max={range.max}
                value={values[key] ?? ""}
                onChange={(e) => setValues((v) => ({ ...v, [key]: e.target.value }))}
              />
              <span className="cell-sub">
                Cho phép {range.min} – {range.max}
              </span>
            </div>
          );
        })}
      </div>
      <div className="adm-form-foot">
        <span className={error ? "error" : "muted"} aria-live="polite">
          {error || (dirty ? `${Object.keys(changes).length} ngưỡng chưa lưu` : "")}
        </span>
        <button type="reset" className="secondary" disabled={!dirty}>
          Hoàn tác thay đổi
        </button>
        <SubmitButton>Lưu ngưỡng mới</SubmitButton>
      </div>
    </form>
  );
}
