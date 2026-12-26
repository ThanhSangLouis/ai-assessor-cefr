// Small parts the practice screens (retell, drill, passage) and the report share.
import { useEffect, useRef } from "react";

/**
 * The text read aloud by the browser's English voice (shadow.js), the learner saying it
 * after. shadow.js adds its listeners to the host and cannot remove them, so it is set up
 * once per text, even when an effect runs twice (StrictMode in development).
 */
export function Shadowing({ text, ipa, id, className }: { text: string; ipa?: string[]; id?: string; className?: string }) {
  const host = useRef<HTMLDivElement>(null);
  const drawn = useRef<string | null>(null);
  useEffect(() => {
    if (!host.current || drawn.current === text) return;
    drawn.current = text;
    void window.setUpShadowing?.(host.current, text, ipa);
  }, [text, ipa]);
  return <div id={id} className={className} ref={host} />;
}

/** "← Báo cáo bài nói": the way back to where the practice started. */
export function BackLink({ href, text }: { href: string; text: string }) {
  return (
    <p className="pr-back">
      <a href={href}>
        <span aria-hidden="true">←</span>
        {text}
      </a>
    </p>
  );
}

/** "2026-11-03" -> "03/11/2026" */
export const dmy = (iso: string): string => iso.split("-").reverse().join("/");

/** A written word as the server compares it: lower case, letters and apostrophes. */
export const plain = (t: string): string => t.toLowerCase().replace(/[^a-z']/g, "");

/**
 * A button that reads `text` in the browser's English voice (shadow.js answers its
 * click), or a sentence saying the browser has none.
 */
export function SpeakButtons({ items }: { items: { text: string; label: string; rate: number }[] }) {
  const html = items.map((i) => window.speakButton?.(i.text, i.label, i.rate) ?? "").join("");
  if (!html) {
    return <span className="muted">Trình duyệt này không có giọng đọc tiếng Anh. Thử Chrome, Edge hoặc Safari.</span>;
  }
  return <span className="pr-speak-buttons" style={{ display: "contents" }} dangerouslySetInnerHTML={{ __html: html }} />;
}
