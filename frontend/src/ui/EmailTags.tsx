import type { ClipboardEvent, KeyboardEvent, Ref } from "react";
import { addEmails, takeEmails } from "../lib/emails";
import { Icon } from "./Icon";

interface EmailTagsProps {
  id: string;
  tags: string[];
  /** What is in the box and not a tag yet. */
  text: string;
  onChange: (tags: string[], text: string) => void;
  placeholder?: string;
  inputRef?: Ref<HTMLInputElement>;
  /** Id of the element that says what is wrong with `text`, when something is. */
  errorId?: string;
}

/**
 * Emails as tags (SCRUM-182): a space, comma, line break, Enter or a paste closes an address and it
 * becomes a tag; Backspace in the empty box takes the last one back.
 */
export function EmailTags({ id, tags, text, onChange, placeholder, inputRef, errorId }: EmailTagsProps) {
  function take(value: string, done: boolean) {
    const { emails, rest } = takeEmails(value, done);
    onChange(addEmails(tags, emails), rest);
  }

  function handleKeyDown(e: KeyboardEvent<HTMLInputElement>) {
    if (e.key === "Enter" && text.trim()) {
      // Enter closes the address; in the empty box it submits the form as usual.
      e.preventDefault();
      take(text, true);
    } else if (e.key === "Backspace" && !text && tags.length) {
      onChange(tags.slice(0, -1), "");
    }
  }

  function handlePaste(e: ClipboardEvent<HTMLInputElement>) {
    // A single-line box drops line breaks, so a pasted column is read here.
    const pasted = e.clipboardData.getData("text");
    if (!/[\s,;]/.test(pasted.trim())) return;
    e.preventDefault();
    take(`${text} ${pasted}`, true);
  }

  return (
    <div className="adm-tags">
      {tags.length > 0 && (
        <ul className="adm-tag-list" aria-label="Email đã thêm">
          {tags.map((email) => (
            <li key={email} className="adm-tag">
              <span title={email}>{email}</span>
              <button type="button" aria-label={`Bỏ ${email}`} onClick={() => onChange(tags.filter((t) => t !== email), text)}>
                <Icon name="x" />
              </button>
            </li>
          ))}
        </ul>
      )}
      <input
        id={id}
        ref={inputRef}
        type="text"
        inputMode="email"
        autoComplete="off"
        autoCapitalize="off"
        spellCheck={false}
        placeholder={tags.length ? "" : placeholder}
        aria-invalid={errorId ? true : undefined}
        aria-describedby={errorId}
        value={text}
        onChange={(e) => take(e.target.value, false)}
        onKeyDown={handleKeyDown}
        onPaste={handlePaste}
        onBlur={() => text.trim() && take(text, true)}
      />
    </div>
  );
}
