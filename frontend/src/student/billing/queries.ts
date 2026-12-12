import { useQuery } from "@tanstack/react-query";
import { api } from "../../api/client";
import type { CreditPacks, WalletResponse } from "./types";

export const walletKey = ["me", "credits"] as const;
export const packsKey = ["me", "credit-packs"] as const;

export function useWallet() {
  return useQuery({
    queryKey: walletKey,
    queryFn: () => api.get("/api/v1/me/credits") as Promise<WalletResponse>,
  });
}

// Catalogue failures must leave a usable wallet and ledger.
export function useCreditPacks() {
  return useQuery({
    queryKey: packsKey,
    queryFn: () => api.get("/api/v1/me/credit-packs") as Promise<CreditPacks>,
  });
}
