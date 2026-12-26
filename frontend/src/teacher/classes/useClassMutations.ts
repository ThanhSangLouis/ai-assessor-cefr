// The reads and writes of the "Lớp học" screen (CODING_CONVENTION 3.4): the list, one
// class, and every change a teacher makes to it. Each write reloads what it changed.
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api } from "../../api/client";
import type { AddedMembers, AddedTeacher, Assigned, ClassDetail, ClassRow, MemberResponse, PathRow } from "../types";

const listKey = ["teach", "classes"] as const;
const detailKey = (classId: string) => ["teach", "class", classId] as const;
export const pathsKey = ["teach", "paths"] as const;

export const useClassList = () => useQuery({ queryKey: listKey, queryFn: () => api.get("/api/v1/classes") as Promise<ClassRow[]> });

export const useClassDetail = (classId: string) =>
  useQuery({
    queryKey: detailKey(classId),
    queryFn: () => api.get("/api/v1/classes/{class_id}", { slots: { class_id: classId } }) as Promise<ClassDetail>,
  });

/** Every response of one member of the class, asked for only when the teacher opens them. */
export const useMemberResponses = (classId: string, accountId: string, enabled: boolean) =>
  useQuery({
    queryKey: [...detailKey(classId), "responses", accountId],
    enabled,
    queryFn: () =>
      api.get("/api/v1/classes/{class_id}/members/{account_id}/responses", {
        slots: { class_id: classId, account_id: accountId },
      }) as Promise<MemberResponse[]>,
  });

/** The published paths a group can be given; asked for only when a class has groups. */
export const usePublishedPaths = (enabled: boolean) =>
  useQuery({
    queryKey: pathsKey,
    enabled,
    queryFn: () => api.get("/api/v1/teach/paths") as Promise<PathRow[]>,
    select: (paths) => paths.filter((p) => p.status === "published"),
  });

export function useCreateClass() {
  return useMutation({
    mutationFn: (body: { name: string; teachers?: string[] }) => api.post("/api/v1/classes", body) as Promise<{ class_id: string }>,
  });
}

/** Every change to one class; each reloads that class (and the list it appears in). */
export function useClassChanges(classId: string) {
  const qc = useQueryClient();
  const slots = { class_id: classId };
  const reload = () => Promise.all([qc.invalidateQueries({ queryKey: detailKey(classId) }), qc.invalidateQueries({ queryKey: listKey })]);
  const slotsOf = (account_id: string) => ({ class_id: classId, account_id });
  return {
    rename: useMutation({ mutationFn: (name: string) => api.patch("/api/v1/classes/{class_id}", { name }, { slots }), onSuccess: reload }),
    archive: useMutation({ mutationFn: () => api.post("/api/v1/classes/{class_id}/archive", {}, { slots }), onSuccess: reload }),
    restore: useMutation({ mutationFn: () => api.post("/api/v1/classes/{class_id}/restore", {}, { slots }), onSuccess: reload }),
    newCode: useMutation({ mutationFn: () => api.post("/api/v1/classes/{class_id}/code", {}, { slots }), onSuccess: reload }),
    codeOff: useMutation({ mutationFn: () => api.delete("/api/v1/classes/{class_id}/code", { slots }), onSuccess: reload }),
    invite: useMutation({
      mutationFn: (people: string[]) => api.post("/api/v1/classes/{class_id}/members", { people }, { slots }) as Promise<AddedMembers>,
      onSuccess: reload,
    }),
    withdraw: useMutation({
      mutationFn: (accountId: string) => api.delete("/api/v1/classes/{class_id}/invites/{account_id}", { slots: slotsOf(accountId) }),
      onSuccess: reload,
    }),
    remove: useMutation({
      mutationFn: (accountId: string) => api.delete("/api/v1/classes/{class_id}/members/{account_id}", { slots: slotsOf(accountId) }),
      onSuccess: reload,
    }),
    assignTeacher: useMutation({
      mutationFn: (email: string) => api.post("/api/v1/classes/{class_id}/teachers", { email }, { slots }) as Promise<AddedTeacher>,
      onSuccess: reload,
    }),
    unassignTeacher: useMutation({
      mutationFn: (accountId: string) => api.delete("/api/v1/classes/{class_id}/teachers/{account_id}", { slots: slotsOf(accountId) }),
      onSuccess: reload,
    }),
    assignTask: useMutation({
      mutationFn: (body: { task_id: string; due_on: string }) => api.post("/api/v1/classes/{class_id}/assignments", body, { slots }),
      onSuccess: reload,
    }),
    moveDue: useMutation({
      mutationFn: ({ assignmentId, dueOn }: { assignmentId: string; dueOn: string }) =>
        api.patch("/api/v1/classes/{class_id}/assignments/{assignment_id}", { due_on: dueOn }, { slots: { class_id: classId, assignment_id: assignmentId } }),
      onSuccess: reload,
    }),
    unassignTask: useMutation({
      mutationFn: (assignmentId: string) =>
        api.delete("/api/v1/classes/{class_id}/assignments/{assignment_id}", { slots: { class_id: classId, assignment_id: assignmentId } }),
      onSuccess: reload,
    }),
    postNotice: useMutation({ mutationFn: (text: string) => api.put("/api/v1/classes/{class_id}/notice", { text }, { slots }), onSuccess: reload }),
    dropNotice: useMutation({ mutationFn: () => api.delete("/api/v1/classes/{class_id}/notice", { slots }), onSuccess: reload }),
    assignPath: useMutation({
      mutationFn: ({ pathId, accountIds }: { pathId: string; accountIds: string[] }) =>
        api.post("/api/v1/teach/paths/{path_id}/assign", { account_ids: accountIds }, { slots: { path_id: pathId } }) as Promise<Assigned>,
      onSuccess: reload,
    }),
  };
}
