/** `text` between slashes; a word joiner before each stress mark keeps a line from breaking there. */
export const slashed = (text: string) => `/${text}/`.replace(/(?<=\S)(?=[ˈˌ])/g, "\u2060");

/** How the English beside it is said; nothing when the dictionary does not know it. */
export function Ipa({ text }: { text?: string | null }) {
  return text ? <span className="ipa" lang="en-fonipa">{slashed(text)}</span> : null;
}
