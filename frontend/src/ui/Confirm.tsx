import { createContext, use, useEffect, useRef, useState, type ReactNode } from "react";
import { Icon } from "./Icon";

export interface ConfirmOptions {
  title: string;
  message?: string;
  ok?: string;
  cancel?: string;
  danger?: boolean;
  icon?: string;
}

type Ask = (opts: ConfirmOptions) => Promise<boolean>;

const ConfirmContext = createContext<Ask>(async () => false);

/** Ask before an action that changes data. Resolves true only on the confirm button. */
export const useConfirm = (): Ask => use(ConfirmContext);

/**
 * The app's confirm sheet (the same look and class as shell/services.ts ui.confirm), so a
 * React screen asks the way every other screen asks. Cancel has the focus: a slip
 * of Enter keeps things as they are.
 */
export function ConfirmProvider({ children }: { children: ReactNode }) {
  const [pending, setPending] = useState<(ConfirmOptions & { resolve: (v: boolean) => void }) | null>(null);
  const ref = useRef<HTMLDialogElement>(null);
  const cancelRef = useRef<HTMLButtonElement>(null);

  // Opened from a task of its own: called inside a React 19 Action (a form's
  // `action`), a state update would belong to the Action's transition and not show
  // until the Action ends -- while the Action waits for this answer.
  const ask: Ask = (opts) =>
    new Promise<boolean>((resolve) => {
      setTimeout(() => setPending({ ...opts, resolve }), 0);
    });

  useEffect(() => {
    if (pending && ref.current && !ref.current.open) {
      ref.current.showModal();
      cancelRef.current?.focus();
    }
  }, [pending]);

  const answer = (value: boolean) => {
    if (!pending) return;
    pending.resolve(value);
    setPending(null);
    ref.current?.close();
  };

  return (
    <ConfirmContext value={ask}>
      {children}
      <dialog
        ref={ref}
        className="sheet confirm-sheet"
        aria-labelledby="adm-confirm-h"
        aria-describedby="adm-confirm-p"
        onCancel={(e) => {
          e.preventDefault();
          answer(false);
        }}
        onClick={(e) => e.target === ref.current && answer(false)}
      >
        {pending && (
          <>
            <div className={`confirm-mark${pending.danger ? " danger" : ""}`}>
              <Icon name={pending.icon ?? "alert"} />
            </div>
            <h2 id="adm-confirm-h">{pending.title}</h2>
            <p id="adm-confirm-p" className="confirm-text">
              {pending.message}
            </p>
            <div className="button-row confirm-actions">
              <button ref={cancelRef} type="button" className="secondary" onClick={() => answer(false)}>
                {pending.cancel ?? "Huỷ"}
              </button>
              <button type="button" className={pending.danger ? "danger" : undefined} onClick={() => answer(true)}>
                {pending.ok ?? "Đồng ý"}
              </button>
            </div>
          </>
        )}
      </dialog>
    </ConfirmContext>
  );
}
