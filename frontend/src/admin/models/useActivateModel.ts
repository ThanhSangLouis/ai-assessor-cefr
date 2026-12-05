import { useMutation, useQueryClient } from "@tanstack/react-query";
import { api } from "../../api/client";
import { keys } from "../queries";

/** FR-36: make one scoring model the one every new submission is scored with. */
export function useActivateModel() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (name: string) => api.post("/api/v1/admin/models/{name}/activate", undefined, { slots: { name } }),
    onSuccess: () => qc.invalidateQueries({ queryKey: keys.models }),
  });
}
