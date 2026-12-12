import { useMutation, useQueryClient } from "@tanstack/react-query";
import { api } from "../../api/client";
import { NO_LINK, orderErrorText } from "./model";
import { packsKey } from "./queries";
import type { Attempt, Failure } from "./types";

type Checkout = { checkout_url?: string | null };
type Purchase = { attempt: Attempt; gateway: string };

function createOrder({ attempt: { req }, gateway }: Purchase): Promise<Checkout> {
  if (req.kind === "plan") return api.post("/api/v1/me/plan-orders", { tier: req.tier, gateway }) as Promise<Checkout>;
  if (req.kind === "upgrade") return api.post("/api/v1/me/plan-upgrades", { gateway }) as Promise<Checkout>;
  return api.post("/api/v1/me/credit-orders", { runs: req.runs, gateway }) as Promise<Checkout>;
}

export function useBillingMutations() {
  const client = useQueryClient();
  const order = useMutation({
    mutationFn: createOrder,
    retry: false,
    onSuccess: ({ checkout_url }) => {
      // Creation is not settlement. Mark the order list stale without changing the balance.
      void client.invalidateQueries({ queryKey: packsKey, refetchType: "none" });
      if (checkout_url) window.location.assign(checkout_url);
    },
  });
  const attempt = order.variables?.attempt;
  const redirecting = order.isSuccess && !!order.data.checkout_url;
  const pending = order.isPending || redirecting ? attempt ?? null : null;
  const failure: Failure | null =
    attempt && !pending ? { ...attempt, text: order.isError ? orderErrorText(order.error) : NO_LINK } : null;

  return { placeOrder: order.mutate, pending, failure };
}
