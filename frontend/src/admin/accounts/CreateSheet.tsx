import { useRef, useState } from "react";
import type { Created, Role } from "../../api/types";
import { notify } from "../../lib/shell";
import { Icon } from "../../ui/Icon";
import { Sheet } from "../../ui/Sheet";
import { SubmitButton } from "../../ui/SubmitButton";
import { parseEmails, ROLE_NAMES, ROLES } from "./rules";
import { useCreateAccounts } from "./useAccountMutations";

/** Accounts handed out ready-made (D028, D071): a role and a list of emails. */
interface CreateSheetProps {
  open: boolean;
  onClose: () => void;
  onCreated: (c: Created) => void;
}

export function CreateSheet({ open, onClose, onCreated }: CreateSheetProps) {
  const create = useCreateAccounts();
  const [role, setRole] = useState<Role>("student");
  const [text, setText] = useState("");
  const area = useRef<HTMLTextAreaElement>(null);
  const emails = parseEmails(text);

  // React 19 Action: <form action={handleSubmit}>; SubmitButton stays disabled while it runs.
  async function handleSubmit() {
    if (!emails.length) {
      notify("Hãy nhập ít nhất một email.", "error");
      area.current?.focus();
      return;
    }
    try {
      const d = await create.mutateAsync({ role, emails });
      notify(`Đã tạo ${d.created.length} tài khoản. Hãy in hoặc tải phiếu trước khi rời trang.`, "ok");
      setText("");
      onCreated(d);
    } catch (err) {
      notify(err instanceof Error ? err.message : "Không tạo được tài khoản.", "error", true);
    }
  }

  return (
    <Sheet id="acc-create-dialog" open={open} onClose={onClose} title="Thêm tài khoản" titleId="acc-create-h">
      <p className="muted">
        Mỗi dòng một email. Mật khẩu tạm <b>chỉ hiện một lần</b>, trên phiếu in ra sau khi tạo.
      </p>
      <form className="adm-form" action={handleSubmit} noValidate>
        <div className="field">
          <label htmlFor="acc-role">Vai trò</label>
          <select id="acc-role" value={role} onChange={(e) => setRole(e.target.value as Role)}>
            {ROLES.map((r) => (
              <option key={r} value={r}>
                {ROLE_NAMES[r]}
              </option>
            ))}
          </select>
        </div>
        <div className="field">
          <label htmlFor="acc-emails">Email</label>
          <textarea
            id="acc-emails"
            ref={area}
            rows={7}
            autoComplete="off"
            spellCheck={false}
            autoFocus
            placeholder={"an@truong.edu.vn\nbinh@truong.edu.vn"}
            value={text}
            onChange={(e) => setText(e.target.value)}
          />
        </div>
        <div className="adm-form-foot">
          <span className="muted" id="acc-preview" aria-live="polite">
            {emails.length ? `Sẽ tạo ${emails.length} tài khoản` : ""}
          </span>
          <button type="button" className="secondary" onClick={onClose}>
            Huỷ
          </button>
          <SubmitButton>
            <Icon name="user-plus" /> Tạo tài khoản
          </SubmitButton>
        </div>
      </form>
    </Sheet>
  );
}
