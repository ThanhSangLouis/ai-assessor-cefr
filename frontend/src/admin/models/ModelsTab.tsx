import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { api } from "../../api/client";
import { notify } from "../../lib/shell";
import { useConfirm } from "../../ui/Confirm";
import { Badge, Empty, ErrorBox, Loading, Panel } from "../../ui/Panel";
import { keys } from "../queries";

/**
 * FR-36: the scoring models on disk, how well each agreed with the examiners, and
 * which one scores. An artifact that does not load, or does not fit this system,
 * cannot be activated (the server refuses it too).
 */
export function ModelsTab() {
  const qc = useQueryClient();
  const ask = useConfirm();
  const [busy, setBusy] = useState<string | null>(null);
  const q = useQuery({
    queryKey: keys.models,
    queryFn: async () => {
      const data = await api.get("/api/v1/admin/models");
      return Array.isArray(data) ? data : data.models ?? [];
    },
  });

  async function activate(name: string) {
    const sure = await ask({
      title: `Kích hoạt ${name}?`,
      message: "Mọi bài nộp từ bây giờ sẽ được chấm bằng mô hình này. Bài đã chấm giữ nguyên điểm.",
      ok: "Kích hoạt",
    });
    if (!sure) return;
    setBusy(name);
    try {
      const d = await api.post("/api/v1/admin/models/{name}/activate", undefined, { slots: { name } });
      notify(["Đã kích hoạt", `${d.active_model}.`, d.note ?? ""].join(" ").trim(), "ok");
      await qc.invalidateQueries({ queryKey: keys.models });
    } catch (e) {
      notify(e instanceof Error ? e.message : "Không kích hoạt được mô hình.", "error", true);
    } finally {
      setBusy(null);
    }
  }

  const models = q.data ?? [];
  const usable = models.filter((m) => m.usable !== false);
  // A whole-exam model reports a higher PCC because an exam carries more signal,
  // not because it is better here: the comparison the SDD says not to make.
  const mixedUnits = new Set(usable.map((m) => m.unit_of_inference ?? "")).size > 1;

  return (
    <Panel id="models-body" icon="layers" title="Mô hình chấm" titleId="models-h">
      {q.isPending && <Loading rows={4} />}
      {q.isError && <ErrorBox error={q.error} retry={() => q.refetch()} />}
      {q.isSuccess && !models.length && <Empty icon="layers">Chưa có hiện vật mô hình nào.</Empty>}
      {models.length > 0 && (
        <>
          <div className="table-scroll adm-table-wrap">
            <table className="adm-table models-table">
              <thead>
                <tr>
                  <th>Mô hình</th>
                  <th className="num">Độ khớp với giám khảo</th>
                  <th>Trạng thái</th>
                  <th className="action-col">
                    <span className="visually-hidden">Thao tác</span>
                  </th>
                </tr>
              </thead>
              <tbody>
                {models.map((m) => {
                  const ok = m.usable !== false;
                  const compatible = ok && m.compatible !== false;
                  return (
                    <tr key={m.name} className={m.active ? "row-active" : ok ? undefined : "row-broken"}>
                      <td>
                        <b>{m.name ?? m.model_version ?? "—"}</b>
                        {ok && m.calibration_version && (
                          <span className="cell-sub">{m.calibration_version === "chua-hieu-chuan" ? "Chưa hiệu chuẩn" : "Đã hiệu chuẩn"}</span>
                        )}
                      </td>
                      <td className="num">
                        <b>{m.cv_pcc == null ? "—" : Number(m.cv_pcc).toFixed(2)}</b>
                        {m.train_n != null && <span className="cell-sub">trên {m.train_n} bài</span>}
                      </td>
                      <td>
                        <span className="adm-chips">
                          {m.active && <Badge tone="COMPLETED">Đang chấm</Badge>}
                          {!ok && <Badge tone="FAILED">Không nạp được</Badge>}
                          {ok && !compatible && (
                            <Badge tone="REVIEW_REQUIRED" title={m.incompatible_reason}>
                              Không tương thích
                            </Badge>
                          )}
                          {compatible && !m.active && <Badge tone="QUEUED">Sẵn sàng</Badge>}
                        </span>
                        {!ok && m.error && <span className="cell-sub">{m.error}</span>}
                        {ok && !compatible && <span className="cell-sub">Không dùng được cho hệ thống này</span>}
                      </td>
                      <td className="action-cell">
                        {m.active ? (
                          <span className="muted">Đang dùng</span>
                        ) : compatible ? (
                          <button type="button" className="small secondary" disabled={busy === m.name} onClick={() => activate(m.name)}>
                            Kích hoạt
                          </button>
                        ) : (
                          <span className="muted">—</span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          {usable.length < models.length && <div className="notice notice-danger">Có mô hình thiếu tệp hoặc tệp hỏng: không kích hoạt được.</div>}
          {mixedUnits && <div className="notice">Có mô hình chấm cả bài thi: đừng so độ khớp của nó với các mô hình chấm từng bài nói.</div>}
        </>
      )}
    </Panel>
  );
}
