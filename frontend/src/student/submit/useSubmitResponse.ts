import { useMutation, useQueryClient } from "@tanstack/react-query";
import { api } from "../../api/client";

export function useSubmitResponse() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (body: FormData) => api.postForm("/api/v1/responses", body) as Promise<{ response_id: string }>,
    retry: false,
    gcTime: 0,
    onSuccess: () => {
      // Progress opens immediately. Do not refetch the quote on the departing page.
      void client.invalidateQueries({ queryKey: ["me", "responses"], refetchType: "none" });
      void client.invalidateQueries({ queryKey: ["me", "credits"], refetchType: "none" });
    },
  });
}
