import type { ReactNode } from "react";
import { Icon } from "../ui/Icon";

interface PageHeadProps {
  icon: string;
  title: ReactNode;
  lede: ReactNode;
  /** The buttons beside the title (the path screen's "Tạo lộ trình"…). */
  tools?: ReactNode;
  /** SCRUM-182: the head of the class-wide screens (statistics, queue), whose tools are a class picker and buttons. */
  row?: boolean;
}

/** The title block every teacher page opens with (`.page-head`, as the old Jinja pages wrote it). */
export function PageHead({ icon, title, lede, tools, row }: PageHeadProps) {
  const copy = (
    <>
      <h1>
        <span className="head-icon">
          <Icon name={icon} />
        </span>
        <span id="page-title">{title}</span>
      </h1>
      <p className="lede" id="page-lede">
        {lede}
      </p>
    </>
  );
  if (!tools) return <div className="page-head">{copy}</div>;
  return (
    <div className={row ? "page-head page-head-row" : "page-head teach-head"}>
      <div>{copy}</div>
      {tools}
    </div>
  );
}

/** A card-shaped placeholder while a screen loads. */
export function Loading() {
  return (
    <div className="card" aria-hidden="true">
      <div className="skeleton skeleton-title" />
      <div className="skeleton skeleton-block" />
    </div>
  );
}
