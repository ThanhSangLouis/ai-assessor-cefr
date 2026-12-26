// The writes of "Lớp của tôi" (CODING_CONVENTION_RULES 3.4): joining by code, answering
// an invitation, leaving. Each reloads the list and the sidebar badge on success.
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api } from "../../api/client";
import { refreshBadges } from "../legacy";
import type { ClassPageData, Joined, MyClasses } from "../types";

export const classesKey = ["me", "classes"] as const;

export const useMyClasses = () =>
  useQuery({ queryKey: classesKey, queryFn: () => api.get("/api/v1/me/classes") as Promise<MyClasses> });

export const useMyClass = (classId: string) =>
  useQuery({
    queryKey: [...classesKey, classId],
    queryFn: () => api.get("/api/v1/me/classes/{class_id}", { slots: { class_id: classId } }) as Promise<ClassPageData>,
  });

function useRefresh() {
  const qc = useQueryClient();
  return async () => {
    refreshBadges();
    await qc.invalidateQueries({ queryKey: classesKey });
  };
}

export function useJoinClass() {
  const refresh = useRefresh();
  return useMutation({
    mutationFn: (code: string) => api.post("/api/v1/me/classes/join", { code }) as Promise<Joined>,
    onSuccess: refresh,
  });
}

export function useAnswerInvitation() {
  const refresh = useRefresh();
  return useMutation({
    mutationFn: ({ action, classId }: { action: "accept" | "decline"; classId: string }) =>
      action === "accept"
        ? api.post("/api/v1/me/classes/{class_id}/accept", undefined, { slots: { class_id: classId } })
        : api.post("/api/v1/me/classes/{class_id}/decline", undefined, { slots: { class_id: classId } }),
    onSuccess: refresh,
  });
}

export function useLeaveClass() {
  const refresh = useRefresh();
  return useMutation({
    mutationFn: (classId: string) => api.post("/api/v1/me/classes/{class_id}/leave", undefined, { slots: { class_id: classId } }),
    onSuccess: refresh,
  });
}
