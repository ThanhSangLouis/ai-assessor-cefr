import { useEffect, useRef, type ReactNode } from "react";
import { Icon } from "./Icon";

interface SheetProps {
  id?: string;
  open: boolean;
  onClose: () => void;
  title: ReactNode;
  titleId: string;
  /** "drawer" slides in from the right and fills the height: one record, read and edited. */
  variant?: "center" | "drawer";
  className?: string;
  /** Rendered beside the title, before the close button. */
  head?: ReactNode;
  children: ReactNode;
}

/**
 * A modal sheet on the native <dialog>: focus trap, Esc and the top layer come
 * from the browser. The body is mounted only while open, so a closed sheet adds
 * no labels or buttons to the page.
 */
export function Sheet({ id, open, onClose, title, titleId, variant = "center", className = "", head, children }: SheetProps) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (open && !d.open) d.showModal();
    if (!open && d.open) d.close();
  }, [open]);
  return (
    <dialog
      id={id}
      ref={ref}
      className={`sheet adm-sheet adm-sheet-${variant} ${className}`.trim()}
      aria-labelledby={titleId}
      onClose={onClose}
      onCancel={(e) => {
        e.preventDefault();
        onClose();
      }}
      onClick={(e) => {
        // A click on the scrim (the dialog box itself, outside its content) closes it.
        if (e.target === ref.current) onClose();
      }}
    >
      {open && (
        <div className="adm-sheet-inner">
          <div className="adm-sheet-head">
            <div className="adm-sheet-title">
              {typeof title === "string" ? <h2 id={titleId}>{title}</h2> : title}
            </div>
            {head}
            <button type="button" className="secondary icon-only" aria-label="Đóng" onClick={onClose}>
              <Icon name="x" />
            </button>
          </div>
          {children}
        </div>
      )}
    </dialog>
  );
}
