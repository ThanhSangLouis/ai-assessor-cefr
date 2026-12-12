import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api } from "../../api/client";
import { notify } from "../../lib/shell";
import { applyReview, type PhraseBook, type PhraseCard } from "./model";

const KEY = ["me", "phrases"] as const;

export function usePhraseBook() {
  const qc = useQueryClient();
  const query = useQuery({
    queryKey: KEY,
    queryFn: () => api.get("/api/v1/me/phrases") as Promise<PhraseBook>,
  });
  const review = useMutation({
    mutationFn: ({ key, remembered }: { key: string; remembered: boolean }) =>
      api.post("/api/v1/me/phrases/review", { key, remembered }) as Promise<PhraseCard>,
    onSuccess: (card) => qc.setQueryData<PhraseBook>(KEY, (book) => (book ? applyReview(book, card) : book)),
    onError: () => notify("Chưa lưu được, hãy thử lại.", "error"),
  });

  return { query, review };
}
