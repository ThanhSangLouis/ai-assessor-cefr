// The account page's reads and writes (D028, D029, D071, D079, D101, D117).
// Reads are queries; each write is a useMutation that the component starts from a
// handler, and that refreshes what it changed (CODING_CONVENTION_RULES 3.4).
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api } from "../../api/client";
import type { MyAccount, MyEmail } from "../types";

export const keys = {
  me: ["me", "account"] as const,
  email: ["me", "email"] as const,
  push: ["push", "state"] as const,
};

export const useMyAccount = () => useQuery({ queryKey: keys.me, queryFn: () => api.get("/api/v1/me/account") as Promise<MyAccount> });

export const useMyEmail = (enabled: boolean) =>
  useQuery({ queryKey: keys.email, queryFn: () => api.get("/api/v1/me/email") as Promise<MyEmail>, enabled, retry: false });

export function useSaveContact() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (body: { full_name: string; email: string; current_password?: string }) =>
      api.patch("/api/v1/me/contact", body) as Promise<Partial<MyAccount>>,
    onSuccess: (d) => {
      qc.setQueryData<MyAccount>(keys.me, (old) => ({ ...old, ...d }));
      // A new address is unverified again: the verify form and the reminder follow.
      return qc.invalidateQueries({ queryKey: keys.email });
    },
  });
}

export function useSaveAvatar() {
  return useMutation({
    mutationFn: (body: { avatar_icon: string; avatar_color?: string }) =>
      api.patch("/api/v1/me/profile", body) as Promise<{ avatar_icon?: string | null; avatar_color?: string | null }>,
  });
}

/** The photo, already cut to its small square by the page (avatar.ts). */
export function useUploadAvatar() {
  return useMutation({
    mutationFn: (photo: Blob) => {
      const form = new FormData();
      form.append("image", photo, "avatar.jpg");
      return api.postForm("/api/v1/me/avatar", form) as Promise<{ avatar_image: string }>;
    },
  });
}

export function useRemoveAvatar() {
  return useMutation({ mutationFn: () => api.delete("/api/v1/me/avatar") });
}

export function useChangePassword() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (body: { current_password: string; new_password: string }) =>
      api.post("/api/v1/me/password", body) as Promise<{ sessions_ended?: number; home?: string }>,
    onSuccess: () => qc.invalidateQueries({ queryKey: keys.me }),
  });
}

export function useUnlinkGoogle() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: () => api.post("/api/v1/me/google/unlink"),
    onSuccess: () => qc.invalidateQueries({ queryKey: keys.me }),
  });
}

export function useSendCode() {
  return useMutation({ mutationFn: () => api.post("/api/v1/me/email/verify/send") as Promise<{ status?: string }> });
}

export function useVerifyEmail() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (code: string) => api.post("/api/v1/me/email/verify", { code }),
    onSuccess: () => Promise.all([qc.invalidateQueries({ queryKey: keys.email }), qc.invalidateQueries({ queryKey: keys.me })]),
  });
}

// The switch and the hour follow the click at once, as native controls do, and go
// back if the server refuses; the server's answer has the last word.
export function useSetReminders() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (body: { on: boolean; hour: number }) =>
      api.put("/api/v1/me/email/reminders", body) as Promise<{ reminders?: boolean; reminder_hour?: number }>,
    onMutate: async (body) => {
      await qc.cancelQueries({ queryKey: keys.email });
      const before = qc.getQueryData<MyEmail>(keys.email);
      qc.setQueryData<MyEmail>(keys.email, (old) => ({ ...old, reminders: body.on, reminder_hour: body.hour }));
      return { before };
    },
    onError: (_err, _body, context) => qc.setQueryData(keys.email, context?.before),
    onSuccess: (d) =>
      qc.setQueryData<MyEmail>(keys.email, (old) => ({ ...old, reminders: !!d.reminders, reminder_hour: d.reminder_hour ?? old?.reminder_hour })),
  });
}

export function useDeleteAccount() {
  return useMutation({ mutationFn: (confirm: string) => api.post("/api/v1/me/delete-account", { confirm }) });
}
