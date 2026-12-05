import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api } from "../../api/client";
import { keys } from "../queries";

/** FR-35: what erasing this learner would remove; read only once an email is asked for. */
export function useErasePreview(email: string) {
  return useQuery({
    queryKey: ["admin", "erase-preview", email],
    queryFn: () => api.get("/api/v1/admin/erase", { query: { email } }),
    enabled: email !== "",
    retry: false,
    // A preview is a moment's answer: ask the server again each time.
    gcTime: 0,
    staleTime: 0,
  });
}

/** FR-34: erase one learner's data; the email is sent twice and must match. */
export function useErase() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (body: { email: string; confirm_email: string }) => api.post("/api/v1/admin/erase", body),
    onSuccess: () => {
      qc.removeQueries({ queryKey: ["admin", "erase-preview"] });
      return qc.invalidateQueries({ queryKey: keys.stats });
    },
  });
}
