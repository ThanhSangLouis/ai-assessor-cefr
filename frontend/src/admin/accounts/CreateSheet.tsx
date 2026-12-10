import { useEffect, useRef, useState } from "react";
import type { Created, Role } from "../../api/types";
import { addEmails, takeEmails } from "../../lib/emails";
import { notify } from "../../lib/shell";
import { EmailTags } from "../../ui/EmailTags";
import { Icon } from "../../ui/Icon";
import { Sheet } from "../../ui/Sheet";
import { SubmitButton } from "../../ui/SubmitButton";
import { ROLE_NAMES, ROLES } from "./rules";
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
  const [tags, setTags] = useState<string[]>([]);
  const [text, setText] = useState("");
  const box = useRef<HTMLInputElement>(null);
  // SCRUM-182: an address still in the box counts too, so the button works without a last Enter.
  const typed = takeEmails(text, true);
  const emails = addEmails(tags, typed.emails);

  // The dialog opens in Sheet's effect, which runs before this one: only now can the box take focus.
  useEffect(() => {
    if (open) box.current?.focus();
  }, [open]);

  // React 19 Action: <form action={handleSubmit}>; SubmitButton stays disabled while it runs.
  async function handleSubmit() {
    if (typed.rest) {
      notify(`"${typed.rest}" chưa phải email.`, "error");
      box.current?.focus();
      return;
    }
    if (!emails.length) {
      notify("Hãy nhập ít nhất một email.", "error");
      box.current?.focus();
      return;
    }
    try {
      const d = await create.mutateAsync({ role, emails });
      notify(`Đã tạo ${d.created.length} tài khoản. Hãy in hoặc tải phiếu trước khi rời trang.`, "ok");
      setTags([]);
      setText("");
      onCreated(d);
    } catch (err) {
      notify(err instanceof Error ? err.message : "Không tạo được tài khoản.", "error", true);
    }
  }

  return (
    <Sheet id="acc-create-dialog" open={open} onClose={onClose} title="Thêm tài khoản" titleId="acc-create-h">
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
          <EmailTags
            id="acc-emails"
            inputRef={box}
            tags={tags}
            text={text}
            placeholder="an@truong.edu.vn, binh@truong.edu.vn"
            onChange={(nextTags, nextText) => {
              setTags(nextTags);
              setText(nextText);
            }}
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
