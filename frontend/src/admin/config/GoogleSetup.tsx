import { useQuery } from "@tanstack/react-query";
import { api } from "../../api/client";
import { notify } from "../../lib/shell";
import { Badge, ErrorBox, Loading, Panel } from "../../ui/Panel";
import { keys } from "../queries";

async function copy(text: string) {
  try {
    await navigator.clipboard.writeText(text);
    notify("Đã sao chép.", "ok");
  } catch {
    // The clipboard needs https or localhost.
    notify("Không sao chép tự động được; hãy chọn dòng chữ và sao chép tay.", "error");
  }
}

/** D036: whether sign-in with Google is on, and what to register with Google. The secret never comes here. */
export function GoogleSetup() {
  const q = useQuery({ queryKey: keys.google, queryFn: () => api.get("/api/v1/admin/google") });
  const g = q.data;
  return (
    <Panel
      id="google-setup"
      icon="key"
      title="Đăng nhập bằng Google"
      titleId="google-setup-h"
      actions={g && (g.enabled ? <Badge tone="COMPLETED">Đang bật</Badge> : <Badge tone="QUEUED">Chưa bật</Badge>)}
    >
      {q.isPending && <Loading rows={3} />}
      {q.isError && <ErrorBox error={q.error} retry={() => q.refetch()} />}
      {g && (
        <>
          {g.problems.length > 0 && (
            <div className="notice notice-warn">
              <b>Cần xem lại</b>
              <ul>
                {g.problems.map((p) => (
                  <li key={p}>{p}</li>
                ))}
              </ul>
            </div>
          )}
          <dl className="adm-kv">
            <div>
              <dt>Địa chỉ chuyển hướng cần đăng ký</dt>
              <dd>
                <span className="adm-copy">
                  <code>{g.redirect_uri}</code>
                  <button type="button" className="secondary small" onClick={() => copy(g.redirect_uri)}>
                    Sao chép
                  </button>
                </span>
                {!g.redirect_from_public_url && <span className="cell-sub">Lấy theo địa chỉ đang mở trang này; đặt AICEFR_PUBLIC_URL để cố định.</span>}
              </dd>
            </div>
            <div>
              <dt>Client ID</dt>
              <dd>{g.client_id ? <code>{g.client_id}</code> : "Chưa đặt"}</dd>
            </div>
            <div>
              <dt>Client secret</dt>
              <dd>{g.secret_set ? "Đã đặt (không bao giờ hiển thị)" : "Chưa đặt"}</dd>
            </div>
            <div>
              <dt>Chỉ nhận tài khoản thuộc</dt>
              <dd>{g.allowed_domain || "Mọi tài khoản Google"}</dd>
            </div>
            <div>
              <dt>Tài khoản đã liên kết</dt>
              <dd>{Number(g.linked_accounts)}</dd>
            </div>
          </dl>
          {!g.enabled && (
            <p className="muted">
              Hướng dẫn: <code>docs/plan/CAU_HINH_KHOA_BEN_NGOAI.md</code>.
            </p>
          )}
        </>
      )}
    </Panel>
  );
}
