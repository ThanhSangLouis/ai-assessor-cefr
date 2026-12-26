// SCRUM-182: one class at a time. The box shows only when there is something to pick: a
// teacher of one class has no choice to make (it would be the same numbers). The class
// picked stays in the address (`?class=`), so a reload or a link keeps it.
import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { api } from "../api/client";
import type { ClassRow } from "./types";

/** In place of a class id, the students in no running class (`NO_CLASS` of review_api.py). */
export const NO_CLASS = "none";

/** A teacher reads the classes still running (D108); an administrator, every class, and with
 * `withNone` the students in none. */
export function useClassChoice(isAdmin: boolean, withNone = false) {
  const q = useQuery({
    queryKey: ["teach", "class-choice"],
    queryFn: async () => {
      const rows = (await api.get("/api/v1/classes")) as ClassRow[];
      return (Array.isArray(rows) ? rows : []).slice().sort((a, b) => a.name.localeCompare(b.name, "vi", { numeric: true }));
    },
    staleTime: 5 * 60_000,
  });
  const classes = (q.data ?? []).filter((c) => isAdmin || !c.archived);
  const [wanted, setWanted] = useState(() => new URLSearchParams(window.location.search).get("class") ?? "");
  const show = classes.length >= (isAdmin ? 1 : 2);
  // A class in the address that this account does not read any more is no class.
  const hasNone = isAdmin && withNone;
  const classId = show && ((hasNone && wanted === NO_CLASS) || classes.some((c) => c.class_id === wanted)) ? wanted : "";
  const picked = classes.find((c) => c.class_id === classId) ?? null;
  const choose = (id: string) => {
    setWanted(id);
    window.history.replaceState(null, "", id ? `?class=${encodeURIComponent(id)}` : window.location.pathname);
  };
  return { classes, classId, picked, show, hasNone, choose, ready: !q.isPending };
}

export type ClassChoice = ReturnType<typeof useClassChoice>;

export function ClassFilter({ choice, isAdmin, id }: { choice: ClassChoice; isAdmin: boolean; id: string }) {
  if (!choice.show) return null;
  return (
    <div className="filter stats-class" id="class-filter">
      <label className="visually-hidden" htmlFor={id}>
        Lớp
      </label>
      <select id={id} value={choice.classId} onChange={(e) => choice.choose(e.target.value)}>
        <option value="">{isAdmin ? "Toàn hệ thống" : "Tất cả lớp của tôi"}</option>
        {choice.hasNone && <option value={NO_CLASS}>Chưa có lớp</option>}
        {choice.classes.map((c) => (
          <option key={c.class_id} value={c.class_id}>
            {c.archived ? `${c.name} (đã lưu trữ)` : c.name}
          </option>
        ))}
      </select>
    </div>
  );
}
