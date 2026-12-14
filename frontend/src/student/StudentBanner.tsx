import type { ReactNode } from "react";
import { Companion } from "./Companion";
import type { worldOf } from "./submit/model";

interface BannerProps {
  world: ReturnType<typeof worldOf>;
  prefix: string;
  title: ReactNode;
  lede: string;
  children?: ReactNode;
}

export function StudentBanner({ world, prefix, title, lede, children }: BannerProps) {
  return (
    <header className="st-hero" aria-labelledby={`${prefix}-h`}>
      <div className="st-hero-copy">
        <p className="st-place">
          <b id={`${prefix}-band`}>{world.band}</b>
          <span id={`${prefix}-world`}>{world.info.name}</span>
        </p>
        <h1 id={`${prefix}-h`}>{title}</h1>
        <p className="st-hero-lede">{lede}</p>
        {children}
      </div>
      <Companion prefix={prefix} world={world.info.world} say={world.info.say} />
    </header>
  );
}
