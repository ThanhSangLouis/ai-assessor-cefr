import { spriteUrl } from "../lib/shell";

/** An icon of the app's sprite (D027). Decorative: the text beside it carries the meaning. */
export function Icon({ name, className = "icon" }: { name: string; className?: string }) {
  return (
    <svg className={className} aria-hidden="true" focusable="false">
      <use href={`${spriteUrl()}#i-${name}`} />
    </svg>
  );
}
