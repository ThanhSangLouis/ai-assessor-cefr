import { Icon } from "../ui/Icon";

/**
 * SCRUM-182: a sentence that explains a card sits behind an info mark beside its heading,
 * shown on hover and on keyboard focus, so the card itself stays short.
 */
export function Hint({ text }: { text: string }) {
  return (
    <span className="hint" tabIndex={0} role="note" aria-label={text}>
      <Icon name="info" />
      <span className="hint-tip" aria-hidden="true">
        {text}
      </span>
    </span>
  );
}
