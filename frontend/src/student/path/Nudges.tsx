import { useQuery } from "@tanstack/react-query";
import { useEffect, useRef, useState } from "react";
import { api } from "../../api/client";
import { Icon } from "../../ui/Icon";
import { NUDGE_KIND } from "./model";
import { NUDGES_KEY } from "./queries";
import type { Nudge } from "./types";

const icons: Record<string, string> = {
  reviews: "refresh",
  goal: "target",
  streak: "flame",
  credits: "star",
  classes: "users",
};

export function Nudges({ lessonId }: { lessonId?: string }) {
  const query = useQuery({
    queryKey: NUDGES_KEY,
    queryFn: () => api.get("/api/v1/me/nudges") as Promise<{ nudges: Nudge[] }>,
  });
  const dialog = useRef<HTMLDialogElement>(null);
  const [dismissed, setDismissed] = useState(false);
  const nudges = query.data?.nudges ?? [];
  const show = nudges.length > 0 && !dismissed;

  useEffect(() => {
    if (!show) return;
    // Let the first-visit tour finish before opening a modal over the roadmap.
    const open = () => {
      if (document.body.classList.contains("tour-open")) return;
      observer.disconnect();
      dialog.current?.showModal();
      dialog.current?.querySelector("h2")?.focus({ preventScroll: true });
    };
    const observer = new MutationObserver(open);
    observer.observe(document.body, { attributes: true, attributeFilter: ["class"] });
    open();
    return () => observer.disconnect();
  }, [show]);

  if (!show) return null;
  const close = () => dialog.current?.close();
  return (
    <dialog
      ref={dialog}
      id="nudges"
      className="sheet rm-reminders"
      aria-labelledby="nudges-title"
      onClose={() => setDismissed(true)}
      onClick={(event) => {
        if (event.target === event.currentTarget) close();
      }}
    >
      <div className="rm-reminder-head">
        <img src="/static/art/adventure/mascot-forest-v3.webp" alt="" />
        <h2 id="nudges-title" tabIndex={-1}>Nhắc bạn hôm nay</h2>
      </div>
      <div className="rm-reminder-body">
        {nudges.map((n) => {
          const local = n.href === "/practice";
          const href = local && lessonId ? `/practice/lessons/${encodeURIComponent(lessonId)}` : n.href;
          return (
            <a
              key={n.kind}
              className="rm-reminder"
              data-kind={n.kind}
              data-urgent={n.urgent}
              href={href}
              onClick={(event) => {
                if (local && !lessonId) event.preventDefault();
                close();
              }}
            >
              <span className="rm-reminder-icon"><Icon name={icons[n.kind] ?? "bell"} /></span>
              <span><strong>{NUDGE_KIND[n.kind] ?? "Nhắc việc"}</strong>{n.text}</span>
              <Icon name="chevron-right" />
            </a>
          );
        })}
        <button type="button" className="rm-reminder-done" onClick={close}>Tiếp tục lộ trình</button>
      </div>
    </dialog>
  );
}
