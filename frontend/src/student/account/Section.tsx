// One section of the account page (SCRUM-182): its title at the left, what the
// person fills in or presses at the right; one column on a narrow screen. Every
// section is a card of the page's one sheet, in the order the page reads.
import type { ReactNode } from "react";
import { CardTitle } from "../stage";

interface Props {
  id?: string;
  titleId: string;
  /** The icon and the text of the title; `head` replaces both (Google's own mark). */
  icon?: string;
  title?: string;
  head?: ReactNode;
  /** One short line under the title, when the section needs it. */
  lede?: ReactNode;
  danger?: boolean;
  hidden?: boolean;
  children: ReactNode;
}

export function Section({ id, titleId, icon = "user", title = "", head, lede, danger = false, hidden, children }: Props) {
  return (
    <section className={`rs-card ac-sec${danger ? " ac-danger" : ""}`} id={id} aria-labelledby={titleId} hidden={hidden}>
      <div className="ac-sec-head">
        {head ?? <CardTitle icon={icon} text={title} id={titleId} />}
        {lede && <p className="ac-sec-lede">{lede}</p>}
      </div>
      <div className="ac-sec-body">{children}</div>
    </section>
  );
}
