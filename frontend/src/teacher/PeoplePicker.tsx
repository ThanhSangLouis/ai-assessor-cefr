// The tag box of SCRUM-182 (combobox + tags): see people.ts for what it decides. The form
// asks it for the emails to send; it answers null when something typed is neither a pick
// nor a full email, and says why in a toast.
import { useQuery } from "@tanstack/react-query";
import { forwardRef, useId, useImperativeHandle, useRef, useState, type ClipboardEvent, type KeyboardEvent } from "react";
import { api } from "../api/client";
import { notify } from "../lib/shell";
import { Icon } from "../ui/Icon";
import { suggestions, takeEmails, EMAIL, type Person } from "./people";

const ROLE_WORDS = { teacher: "giảng viên", student: "sinh viên" } as const;
type Role = keyof typeof ROLE_WORDS;

/** An administrator's directory of one role; a teacher has none. */
function useDirectory(role: Role, isAdmin: boolean): Person[] {
  const q = useQuery({
    queryKey: ["teach", "directory"],
    enabled: isAdmin,
    staleTime: 5 * 60_000,
    queryFn: async () => (await api.get("/api/v1/admin/accounts")) as { account_id: string; role: string; email?: string; full_name?: string | null; disabled?: boolean }[],
  });
  return (q.data ?? [])
    .filter((a) => a.role === role && a.email && !a.disabled)
    .map((a) => ({ id: a.account_id, email: a.email ?? "", name: a.full_name || a.email || "" }));
}

export interface PeoplePickerHandle {
  /** The emails to send, or null when something typed is neither picked nor an email. */
  emails: () => string[] | null;
  clear: () => void;
}

interface Props {
  label: string;
  placeholder: string;
  /** Whose accounts an administrator searches. */
  role: Role;
  isAdmin: boolean;
  /** Account ids already in the class, left out of the suggestions. */
  skip?: readonly string[];
  /** An email nobody was found for may still be a tag (a class list pasted in). */
  free?: boolean;
}

export const PeoplePicker = forwardRef<PeoplePickerHandle, Props>(function PeoplePicker({ label, placeholder, role, isAdmin, skip = [], free = true }, ref) {
  const id = useId();
  const input = useRef<HTMLInputElement>(null);
  const directory = useDirectory(role, isAdmin);
  const people = directory.filter((p) => !skip.includes(p.id));
  const [chosen, setChosen] = useState<Person[]>([]);
  const [text, setText] = useState("");
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(-1);

  const shown = suggestions(people, chosen, text);
  const add = (list: Person[]) => setChosen((cur) => [...cur, ...list.filter((p) => !cur.some((c) => c.email.toLowerCase() === p.email.toLowerCase()))]);

  /** Every full email in `value` becomes a tag; what is left is the new text. */
  function take(value: string): string {
    const { tags, rest } = takeEmails(value, people, free);
    add(tags);
    return rest;
  }

  const q = text.trim();
  const none =
    !shown.length && q
      ? free && EMAIL.test(q)
        ? `Nhấn Enter để thêm ${q}`
        : isAdmin
          ? `Không có ${ROLE_WORDS[role]} nào khớp.`
          : "Nhập đủ email rồi nhấn Enter."
      : "";
  const listed = open && (shown.length > 0 || none !== "");
  const activeAt = shown.length && q ? Math.min(Math.max(active, 0), shown.length - 1) : active;

  function pick(i: number) {
    const p = shown[i];
    if (!p) return;
    add([p]);
    setText("");
    setActive(-1);
  }

  useImperativeHandle(ref, () => ({
    emails() {
      const rest = take(text);
      setText(rest);
      if (rest.trim()) {
        notify(
          !isAdmin
            ? "Hãy nhập đủ email của từng sinh viên."
            : free
              ? `Hãy chọn ${ROLE_WORDS[role]} trong danh sách hoặc nhập đủ email.`
              : `Hãy chọn ${ROLE_WORDS[role]} trong danh sách.`,
          "error",
        );
        input.current?.focus();
        return null;
      }
      const taken = takeEmails(text, people, free).tags;
      const all = [...chosen];
      for (const t of taken) if (!all.some((c) => c.email.toLowerCase() === t.email.toLowerCase())) all.push(t);
      return all.map((c) => c.email);
    },
    clear() {
      setChosen([]);
      setText("");
    },
  }));

  function onKey(e: KeyboardEvent<HTMLInputElement>) {
    if (e.key === "ArrowDown" || e.key === "ArrowUp") {
      setOpen(true);
      if (!shown.length) return;
      e.preventDefault();
      setActive((a) => (Math.max(a, 0) + (e.key === "ArrowDown" ? 1 : -1) + shown.length) % shown.length);
    } else if (e.key === "Enter") {
      // Enter picks or makes a tag; on an empty box it is left to send the form.
      if (activeAt >= 0 && shown.length) {
        e.preventDefault();
        pick(activeAt);
      } else if (text.trim()) {
        e.preventDefault();
        setText(take(text));
      }
    } else if (e.key === "Escape" && listed) {
      e.stopPropagation();
      setOpen(false);
    } else if (e.key === "Backspace" && !text && chosen.length) {
      setChosen((cur) => cur.slice(0, -1));
    }
  }

  function onPaste(e: ClipboardEvent<HTMLInputElement>) {
    const pasted = e.clipboardData.getData("text");
    if (!/@/.test(pasted)) return;
    e.preventDefault();
    setText(take(`${text} ${pasted}`));
  }

  return (
    <div className="field people-field">
      <span id={`${id}-label`}>{label}</span>
      <div
        className="people-picker"
        onMouseDown={(e) => {
          if (e.target === e.currentTarget || (e.target as HTMLElement).classList.contains("people-tags")) {
            e.preventDefault();
            input.current?.focus();
          }
        }}
      >
        <ul className="people-tags" aria-label="Đã chọn">
          {chosen.map((c, i) => (
            <li key={c.email} className="people-tag" title={c.email}>
              <span>{c.name}</span>
              <button
                type="button"
                aria-label={`Bỏ ${c.name}`}
                onClick={() => {
                  setChosen((cur) => cur.filter((_, k) => k !== i));
                  input.current?.focus();
                }}
              >
                <Icon name="x" />
              </button>
            </li>
          ))}
        </ul>
        <input
          ref={input}
          id={id}
          type="text"
          role="combobox"
          aria-labelledby={`${id}-label`}
          aria-autocomplete="list"
          aria-expanded={listed}
          aria-controls={`${id}-list`}
          aria-activedescendant={listed && activeAt >= 0 && shown[activeAt] ? `${id}-opt-${activeAt}` : undefined}
          autoComplete="off"
          spellCheck={false}
          placeholder={placeholder}
          value={text}
          onChange={(e) => {
            const v = e.target.value;
            setText(/[,;]/.test(v) ? take(v) : v);
            setOpen(true);
            setActive(-1);
          }}
          onFocus={() => setOpen(true)}
          onBlur={() => {
            setText(take(text));
            setOpen(false);
          }}
          onKeyDown={onKey}
          onPaste={onPaste}
        />
        <ul className="people-list" id={`${id}-list`} role="listbox" aria-labelledby={`${id}-label`} hidden={!listed} onMouseDown={(e) => e.preventDefault()}>
          {shown.map((p, i) => (
            <li key={p.id} role="option" id={`${id}-opt-${i}`} aria-selected={i === activeAt} onClick={() => pick(i)}>
              <b>{p.name}</b>
              {p.name !== p.email && <span className="cell-sub">{p.email}</span>}
            </li>
          ))}
          {!shown.length && none && <li className="people-none">{none}</li>}
        </ul>
      </div>
    </div>
  );
});
