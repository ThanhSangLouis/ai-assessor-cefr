// The account page's reads and writes (D028, D029, D071, D079, D101). Reads are
// queries; each write is a useMutation that the component starts from a handler,
// and that refreshes what it changed (CODING_CONVENTION_RULES 3.4).
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api } from "../../api/client";
import type { MyAccount, MyActivity, MyEmail, MySession } from "../types";

export const keys = {
  me: ["me", "account"] as const,
  sessions: ["me", "sessions"] as const,
  activity: ["me", "activity"] as const,
  email: ["me", "email"] as const,
  push: ["push", "state"] as const,
};

export const useMyAccount = () => useQuery({ queryKey: keys.me, queryFn: () => api.get("/api/v1/me/account") as Promise<MyAccount> });

// Security is read fresh each time its tab opens (it shows what just happened), so
// these two are only enabled while it is on screen.
export const useSessions = (enabled: boolean) =>
  useQuery({ queryKey: keys.sessions, queryFn: () => api.get("/api/v1/me/sessions") as Promise<MySession[]>, enabled, staleTime: 0 });

export const useActivity = (enabled: boolean) =>
  useQuery({ queryKey: keys.activity, queryFn: () => api.get("/api/v1/me/activity") as Promise<MyActivity[]>, enabled, staleTime: 0 });

export const useMyEmail = (enabled: boolean) =>
  useQuery({ queryKey: keys.email, queryFn: () => api.get("/api/v1/me/email") as Promise<MyEmail>, enabled, retry: false });

export function useSaveContact() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (body: { full_name: string; email: string; current_password?: string }) =>
      api.patch("/api/v1/me/contact", body) as Promise<Partial<MyAccount>>,
    onSuccess: (d) => qc.setQueryData<MyAccount>(keys.me, (old) => ({ ...old, ...d })),
  });
}

export function useSaveAvatar() {
  return useMutation({
    mutationFn: (body: { avatar_icon: string; avatar_color?: string }) =>
      api.patch("/api/v1/me/profile", body) as Promise<{ avatar_icon?: string | null; avatar_color?: string | null }>,
  });
}

export function useChangePassword() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (body: { current_password: string; new_password: string }) =>
      api.post("/api/v1/me/password", body) as Promise<{ sessions_ended?: number; home?: string }>,
    onSuccess: () => Promise.all([qc.invalidateQueries({ queryKey: keys.me }), qc.invalidateQueries({ queryKey: keys.sessions })]),
  });
}

export function useUnlinkGoogle() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: () => api.post("/api/v1/me/google/unlink"),
    onSuccess: () => qc.invalidateQueries({ queryKey: keys.me }),
  });
}

export function useEndSession() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (sessionId: string) =>
      api.delete("/api/v1/me/sessions/{session_id}", { slots: { session_id: sessionId } }) as Promise<{ current?: boolean }>,
    onSuccess: (d) => (d.current ? undefined : qc.invalidateQueries({ queryKey: keys.sessions })),
  });
}

export function useEndOtherSessions() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: () => api.post("/api/v1/me/sessions/revoke-others") as Promise<{ revoked?: number }>,
    onSuccess: () => qc.invalidateQueries({ queryKey: keys.sessions }),
  });
}

export function useSendCode() {
  return useMutation({ mutationFn: () => api.post("/api/v1/me/email/verify/send") as Promise<{ status?: string }> });
}

export function useVerifyEmail() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (code: string) => api.post("/api/v1/me/email/verify", { code }),
    onSuccess: () => qc.invalidateQueries({ queryKey: keys.email }),
  });
}

// The box follows the click at once, as a native checkbox does, and goes back if
// the server refuses; the server's answer has the last word.
export function useSetReminders() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (on: boolean) => api.put("/api/v1/me/email/reminders", { on }) as Promise<{ reminders?: boolean }>,
    onMutate: async (on) => {
      await qc.cancelQueries({ queryKey: keys.email });
      const before = qc.getQueryData<MyEmail>(keys.email);
      qc.setQueryData<MyEmail>(keys.email, (old) => ({ ...old, reminders: on }));
      return { before };
    },
    onError: (_err, _on, context) => qc.setQueryData(keys.email, context?.before),
    onSuccess: (d) => qc.setQueryData<MyEmail>(keys.email, (old) => ({ ...old, reminders: !!d.reminders })),
  });
}

export function useDeleteAccount() {
  return useMutation({ mutationFn: (confirm: string) => api.post("/api/v1/me/delete-account", { confirm }) });
}
