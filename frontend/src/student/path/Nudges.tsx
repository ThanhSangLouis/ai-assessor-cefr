// Reminders on the learner's home (D055): at most three, the most pressing first, each a
// link to the thing to do. The server computes them; a page with none shows no box.
import { useQuery } from "@tanstack/react-query";
import { api } from "../../api/client";
import { NUDGE_KIND } from "./model";
import { NUDGES_KEY } from "./queries";
import type { Nudge } from "./types";

export function Nudges() {
  const query = useQuery({
    queryKey: NUDGES_KEY,
    queryFn: () => api.get("/api/v1/me/nudges") as Promise<{ nudges: Nudge[] }>,
  });
  const nudges = query.data?.nudges ?? [];
  if (!nudges.length) return null;
  return (
    <section className="nudges" id="nudges" aria-label="Nhắc việc">
      {nudges.map((n, i) => (
        <a key={i} className={`nudge${n.urgent ? " nudge-urgent" : ""}`} href={n.href}>
          <span className="nudge-kind">{NUDGE_KIND[n.kind] ?? ""}</span>
          <span>{n.text}</span>
        </a>
      ))}
    </section>
  );
}
