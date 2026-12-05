import { spriteUrl } from "../lib/shell";

/**
 * A sprite symbol name: lower-case letters, digits and hyphens. A name that comes
 * from data (an avatar icon in the page's props) and is anything else draws the
 * neutral "info" symbol instead of reaching the href.
 */
export const iconName = (name: string): string => (/^[a-z0-9-]+$/.test(name) ? name : "info");

/** An icon of the app's sprite (D027). Decorative: the text beside it carries the meaning. */
export function Icon({ name, className = "icon" }: { name: string; className?: string }) {
  return (
    <svg className={className} aria-hidden="true" focusable="false">
      <use href={`${spriteUrl()}#i-${iconName(name)}`} />
    </svg>
  );
}
