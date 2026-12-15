import { useEffect, useState } from "react";
import { hop } from "./path/placement";
import { mascotOf } from "./submit/model";

interface CompanionProps {
  world: string;
  say: string;
  prefix?: string;
}

export function Companion({ world, say, prefix = "ls" }: CompanionProps) {
  const key = `su-banner-greeting:${location.pathname}`;
  const [greeting, setGreeting] = useState(() => {
    try {
      return !sessionStorage.getItem(key);
    } catch {
      return true;
    }
  });

  useEffect(() => {
    if (!greeting) return;
    try {
      sessionStorage.setItem(key, "1");
    } catch {
      // If browser storage is disabled the greeting lasts for this mount only.
    }
    const timer = window.setTimeout(() => setGreeting(false), 4200);
    return () => window.clearTimeout(timer);
  }, [greeting, key]);

  return (
    <div className="st-companion" data-greeting={greeting}>
      <button
        type="button"
        className="st-mascot"
        aria-label="Lời nhắn của linh vật"
        aria-describedby={`${prefix}-say`}
        onClick={(event) => hop(event.currentTarget)}
        onAnimationEnd={(event) => {
          if (event.animationName === "rm-hop") event.currentTarget.classList.remove("is-hopping");
        }}
      >
        <img id={`${prefix}-mascot`} src={mascotOf(world)} alt="" width={210} height={210} />
      </button>
      <span className="st-say" id={`${prefix}-say`} role="tooltip">{say}</span>
    </div>
  );
}
