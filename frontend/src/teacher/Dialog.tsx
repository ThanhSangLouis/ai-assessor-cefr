import { useEffect, useRef, type ReactNode } from "react";

interface DialogProps {
  id: string;
  open: boolean;
  onClose: () => void;
  titleId: string;
  /** `.sheet.wide`: the lesson and compose forms, which carry longer fields. */
  wide?: boolean;
  /** SCRUM-182: the form sheet (`.sheet.form-sheet`): a head with a close button, a body and a foot. */
  form?: boolean;
  children: ReactNode;
}

/**
 * The teacher forms' sheet: a native <dialog> with the class the stylesheet already
 * knows (`.sheet`, `.sheet.wide`), so its focus trap, Esc and top layer come from the
 * browser. The body is mounted only while open: a form starts empty every time, and a
 * closed sheet adds no labels to the page. A click on the scrim does not close it, so a
 * long form is never lost to a slip.
 */
export function Dialog({ id, open, onClose, titleId, wide = false, form = false, children }: DialogProps) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (open && !d.open) {
      d.showModal();
      // The field the form is for, as the page scripts focused it (a plain `autoFocus` runs
      // before the dialog is open, when the browser cannot focus it yet).
      d.querySelector<HTMLElement>("[data-autofocus]")?.focus();
    }
    if (!open && d.open) d.close();
  }, [open]);
  return (
    <dialog
      id={id}
      ref={ref}
      className={`sheet${wide ? " wide" : ""}${form ? " form-sheet" : ""}`}
      aria-labelledby={titleId}
      onClose={onClose}
      onCancel={(e) => {
        e.preventDefault();
        onClose();
      }}
    >
      {open && children}
    </dialog>
  );
}
