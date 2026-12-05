import type { ReactNode } from "react";
import { useFormStatus } from "react-dom";

/**
 * A form's submit button that knows, through React 19's useFormStatus, when the
 * form's action is running: it stays disabled until the action has finished, so
 * a second click cannot send the same change twice. `disabled` keeps it off too,
 * e.g. while nothing has changed.
 */
export function SubmitButton({ children, className, disabled = false }: { children: ReactNode; className?: string; disabled?: boolean }) {
  const { pending } = useFormStatus();
  return (
    <button type="submit" className={className} disabled={pending || disabled} aria-busy={pending || undefined}>
      {children}
    </button>
  );
}
