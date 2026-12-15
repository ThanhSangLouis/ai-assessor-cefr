/**
 * The product mark (D031): a speech bubble holding three bars that climb like the levels
 * the product reports, beside the mascot. Decorative: the link around it carries the
 * name. Colours come from the theme tokens (style.css, .brand-mark); static/favicon.svg
 * is the same drawing in fixed colours.
 */
export function Logo({ className = "brand-mark" }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 32 32" aria-hidden="true" focusable="false">
      <path
        className="logo-bubble"
        d="M23 1a6.5 6.5 0 0 1 6.5 6.5c0 3-2 5.5-4.8 6.3l-2.4 2c-.4.3-.9 0-.8-.5l.2-2a6.5 6.5 0 0 1-5.2-5.8A6.5 6.5 0 0 1 23 1z"
      />
      <rect className="logo-bar logo-bar-1" x="20" y="5" width="1.3" height="5" rx="0.65" />
      <rect className="logo-bar logo-bar-2" x="22.4" y="3.2" width="1.3" height="8.6" rx="0.65" />
      <rect className="logo-bar" x="24.8" y="4.8" width="1.3" height="5.4" rx="0.65" />
      <circle cx="11" cy="3.5" r="2" fill="#ff5722" />
      <rect x="10.2" y="5.2" width="1.6" height="3" rx="0.8" fill="#ff5722" />
      <rect x="1" y="13.5" width="3" height="8.5" rx="1.5" fill="#ff5722" />
      <rect x="19.5" y="13.5" width="3" height="8.5" rx="1.5" fill="#ff5722" />
      <rect
        className="mascot-casing"
        x="3"
        y="8"
        width="17.5"
        height="17.5"
        rx="6.5"
        fill="#ffffff"
        stroke="#ff5722"
        strokeWidth="2.2"
      />
      <rect className="mascot-screen" x="5.5" y="11.5" width="12.5" height="10.5" rx="4" fill="#4a1c0d" />
      <path className="mascot-eye" d="M7.8 17a1.6 1.6 0 0 1 2.6 0" fill="none" stroke="#ffffff" strokeWidth="1.2" strokeLinecap="round" />
      <path className="mascot-eye" d="M12.8 17a1.6 1.6 0 0 1 2.6 0" fill="none" stroke="#ffffff" strokeWidth="1.2" strokeLinecap="round" />
    </svg>
  );
}

/** The mark and the name, as every header draws them. */
export function Brand({ href, className = "brand", current }: { href: string; className?: string; current?: boolean }) {
  return (
    <a className={className} href={href} aria-label="SpeakUp, về trang chính" aria-current={current ? "page" : undefined}>
      <Logo />
      <span className="brand-text">
        <span className="brand-name">
          Speak<span className="brand-accent">Up</span>
        </span>
      </span>
    </a>
  );
}
