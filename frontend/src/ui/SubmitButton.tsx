import type { ReactNode } from "react";
import { useFormStatus } from "react-dom";

/**
 * A form's submit button that knows, through React 19's useFormStatus, when the
 * form's action is running: it stays disabled until the action has finished, so
 * a second click cannot send the same change twice.
 */
export function SubmitButton({ children, className }: { children: ReactNode; className?: string }) {
  const { pending } = useFormStatus();
  return (
    <button type="submit" className={className} disabled={pending} aria-busy={pending || undefined}>
      {children}
    </button>
  );
}
