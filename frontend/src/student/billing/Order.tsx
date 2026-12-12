// The buttons that start a purchase, and the sentence that says why one did not go
// through. While an order is being made, every purchase button is locked, the one
// asked is named "Đang tạo đơn…", and a refusal stays next to the offer with a retry.
import type { CSSProperties } from "react";
import { Icon } from "../../ui/Icon";
import type { Failure } from "./types";

export function Cta({
  label,
  ariaLabel,
  orderKey,
  primary = false,
  compact = false,
  pending,
  locked,
  dataAttrs,
  onClick,
}: {
  label: string;
  ariaLabel: string;
  orderKey: string;
  primary?: boolean;
  compact?: boolean;
  /** This button is the one whose order is being made. */
  pending: boolean;
  /** Some order is being made: no purchase button can be pressed. */
  locked: boolean;
  dataAttrs?: Record<string, string>;
  onClick: () => void;
}) {
  const classes = ["cr-btn", compact && "compact", primary && "primary", "cta", pending && "is-busy"].filter(Boolean).join(" ");
  return (
    <button
      type="button"
      className={classes}
      aria-label={ariaLabel}
      aria-busy={pending ? true : undefined}
      data-order={orderKey}
      disabled={locked}
      onClick={onClick}
      {...dataAttrs}
    >
      {pending ? (
        <>
          <span className="cr-spin" aria-hidden="true" /> Đang tạo đơn…
        </>
      ) : (
        label
      )}
    </button>
  );
}

/** The refusal of a purchase in its area (plans or packs), with a retry. Hidden when none. */
export function OrderFeedback({ id, failure, onRetry }: { id: string; failure: Failure | null; onRetry: () => void }) {
  if (!failure) return <p className="cr-feedback" id={id} role="alert" hidden />;
  return (
    <p className="cr-feedback" id={id} role="alert">
      <Icon name="alert" />
      <span>{failure.text}</span>
      <button type="button" className="cr-btn" onClick={onRetry}>
        <Icon name="refresh" /> Thử lại
      </button>
    </p>
  );
}

export const colsStyle = (cols: number): CSSProperties => ({ "--cr-pack-cols": String(cols) }) as CSSProperties;
