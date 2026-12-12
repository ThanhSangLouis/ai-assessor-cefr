// The roadmap's own marks: the coins' glyphs, the reward emblem and the sparkles. They
// are drawn in the mockup's solid style; the details take each coin's own colour.

/** A coin's mark: a padlock, a book, or a tick. */
export function Glyph({ name, className = "rm-coin-icon" }: { name: "lock" | "book" | "check"; className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" aria-hidden="true" focusable="false">
      {name === "lock" && (
        <>
          <path d="M7.5 10.5V8a4.5 4.5 0 0 1 9 0v2.5" fill="none" stroke="currentColor" strokeWidth={2.6} strokeLinecap="round" />
          <rect x={4.5} y={10} width={15} height={11.5} rx={2.8} fill="currentColor" />
          <circle cx={12} cy={15} r={1.7} fill="var(--glyph-ink)" />
          <rect x={11.2} y={15.5} width={1.6} height={3.2} rx={0.8} fill="var(--glyph-ink)" />
        </>
      )}
      {name === "book" && (
        <>
          <path
            d="M2.5 5.2c3.1-1.3 6.3-1 8.8.9V20c-2.6-1.7-5.8-2-8.8-.8ZM21.5 5.2c-3.1-1.3-6.3-1-8.8.9V20c2.6-1.7 5.8-2 8.8-.8Z"
            fill="currentColor"
          />
          <path
            d="M5 9.2h3.8M5 12.2h3.8M5 15.2h3.8M15.2 9.2H19M15.2 12.2H19M15.2 15.2H19"
            stroke="var(--book-detail, var(--glyph-ink))"
            strokeWidth={1.4}
            strokeLinecap="round"
          />
        </>
      )}
      {name === "check" && (
        <path d="m5 12.6 4.6 4.6L19.2 7.4" fill="none" stroke="currentColor" strokeWidth={3.4} strokeLinecap="round" strokeLinejoin="round" />
      )}
    </svg>
  );
}

/** The reward of the part's last coin. */
export function VictoryEmblem() {
  return (
    <svg className="rm-reward-emblem" viewBox="0 0 48 48" aria-hidden="true" focusable="false">
      <path d="M14 12H8v5c0 5 4 8 9 8M34 12h6v5c0 5-4 8-9 8" fill="none" stroke="currentColor" strokeWidth={3.5} strokeLinecap="round" />
      <path fill="currentColor" d="M14 9h20v10a10 10 0 0 1-8 9.8V34h6v5H16v-5h6v-5.2A10 10 0 0 1 14 19Z" />
      <path fill="var(--reward-center)" d="m24 13 1.8 3.6 4 .6-2.9 2.8.7 4-3.6-1.9-3.6 1.9.7-4-2.9-2.8 4-.6Z" />
    </svg>
  );
}

/** The two sparkles beside the greeting. */
export function Spark() {
  return (
    <svg className="rm-spark" viewBox="0 0 32 32" aria-hidden="true" focusable="false">
      <path d="M13 3c1 6 3 8 9 9-6 1-8 3-9 9-1-6-3-8-9-9 6-1 8-3 9-9Z" />
      <path d="M25 17c.5 3 1.5 4 4.5 4.5-3 .5-4 1.5-4.5 4.5-.5-3-1.5-4-4.5-4.5 3-.5 4-1.5 4.5-4.5Z" />
    </svg>
  );
}

/** The bolt beside "Nên học tiếp" and the other card titles. */
export function Bolt() {
  return (
    <svg className="icon" viewBox="0 0 24 24" aria-hidden="true" focusable="false">
      <path d="M13.5 2 4 13.5h6.5L9.5 22 20 9.5h-6.6L13.5 2Z" fill="currentColor" />
    </svg>
  );
}

/** The play triangle of the next lesson's button. */
export function Play() {
  return (
    <svg className="icon rm-play-icon" viewBox="0 0 24 24" aria-hidden="true" focusable="false">
      <path d="M7 4.8c0-1 1.1-1.6 2-1.1l11.2 7.2c.8.5.8 1.7 0 2.2L9 20.3c-.9.5-2-.1-2-1.1Z" fill="currentColor" />
    </svg>
  );
}
