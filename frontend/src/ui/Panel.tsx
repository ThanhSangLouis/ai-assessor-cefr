import type { ReactNode } from "react";
import { Icon } from "./Icon";
import { explain } from "../api/client";
import { int } from "../lib/format";

/** A card of the admin page: an icon tile, a title, actions on the right, then the body. */
export function Panel({
  id,
  icon,
  title,
  titleId,
  actions,
  className = "",
  children,
}: {
  id?: string;
  icon: string;
  title: ReactNode;
  titleId?: string;
  actions?: ReactNode;
  className?: string;
  children?: ReactNode;
}) {
  return (
    <section id={id} className={`adm-card ${className}`.trim()} aria-labelledby={titleId}>
      <div className="card-head adm-card-head">
        <h2 id={titleId} className="adm-card-title">
          <span className="adm-tile">
            <Icon name={icon} />
          </span>
          <span>{title}</span>
        </h2>
        {actions && <div className="adm-card-actions">{actions}</div>}
      </div>
      {children}
    </section>
  );
}

/** Rows of grey bars while a panel loads; the region says it is busy. */
export function Loading({ rows = 3 }: { rows?: number }) {
  return (
    <div aria-busy="true" aria-live="polite">
      <span className="visually-hidden">Đang tải…</span>
      {Array.from({ length: rows }, (_, i) => (
        <div key={i} className="skeleton skeleton-row" />
      ))}
    </div>
  );
}

/** A load that failed, in words, with a way to try again. */
export function ErrorBox({ error, retry }: { error: unknown; retry?: () => void }) {
  return (
    <div className="notice notice-danger adm-error" role="alert">
      <p>{explain(error)}</p>
      {retry && (
        <button type="button" className="secondary small" onClick={retry}>
          <Icon name="refresh" /> Thử lại
        </button>
      )}
    </div>
  );
}

export function Empty({ icon = "inbox", children }: { icon?: string; children: ReactNode }) {
  return (
    <div className="adm-empty">
      <Icon name={icon} />
      <div>{children}</div>
    </div>
  );
}

/** One figure that matters, with its label; `attention` tints it when it needs a look. */
export function Stat({ value, label, attention = false }: { value: ReactNode; label: ReactNode; attention?: boolean }) {
  return (
    <div className={`adm-stat${attention ? " attention" : ""}`}>
      <b>{value}</b>
      <span>{label}</span>
    </div>
  );
}

/** An amount of dong as a headline figure: the unit is small, so a long amount still fits its tile. */
export function Dong({ value }: { value: unknown }) {
  return (
    <>
      {int(value)}&nbsp;<small className="adm-unit">VNĐ</small>
    </>
  );
}

export function Badge({ tone = "", title, children }: { tone?: string; title?: string; children: ReactNode }) {
  return (
    <span className={`badge ${tone}`.trim()} title={title}>
      {children}
    </span>
  );
}

/** Short facts side by side with a thin rule between them (staff.css `.facts`), in place of a middle dot. */
export function Facts({ className = "", children }: { className?: string; children: ReactNode }) {
  return <span className={`facts ${className}`.trim()}>{children}</span>;
}
