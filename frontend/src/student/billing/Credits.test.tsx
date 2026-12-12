import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { api } from "../../api/client";
import { CreditsScreen } from "./Credits";
import type { CreditPacks, Credits } from "./types";

const wallet: Credits = {
  metering: true, free_locked: false, free_runs_left: 2, free_runs_per_cycle: 5,
  free_runs_renew_on: "2026-12-20", wallet_runs: 3, history: [],
};
const offers: CreditPacks = {
  on_sale: true,
  packs: [{ runs: 10, price_vnd: 49000, per_run_vnd: 4900 }],
  gateways: [{ name: "sandbox", title: "Sandbox", live: false }],
  plan_offer: {
    current: null, plans: [{ tier: "plus", name: "Plus", runs: 30, price_vnd: 99000, days: 30 }],
    renews: false, can_buy: true, upgrade: null, next: null, why_not: null,
  },
};

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

function mount(catalogue: CreditPacks = offers) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false, staleTime: Infinity } } });
  client.setQueryData(["me", "billing-history", "ledger", "", "", 0], { items: [], total: 0 });
  // The catalogue may arrive before the wallet.
  client.setQueryData(["me", "credit-packs"], catalogue);
  render(<QueryClientProvider client={client}><CreditsScreen /></QueryClientProvider>);
}

it("does not offer purchases while the wallet is loading", () => {
  vi.spyOn(api, "get").mockImplementation(() => new Promise<never>(() => {}));
  mount();
  expect(screen.getByText("Đang tải số lượt")).toBeTruthy();
  expect(document.querySelector("[data-order]")).toBeNull();
});

it("keeps offers hidden on failure and restores them after a successful retry", async () => {
  vi.spyOn(api, "get").mockRejectedValueOnce(new Error("offline")).mockResolvedValueOnce(wallet);
  mount();
  const retry = await screen.findByRole("button", { name: "Thử lại" });
  expect(document.querySelector("[data-order]")).toBeNull();
  fireEvent.click(retry);
  await screen.findByText("Mua thêm lượt");
  expect(document.querySelectorAll("[data-order]")).toHaveLength(2);
});

it("renders the unmetered response without a ledger or checkout", async () => {
  vi.spyOn(api, "get").mockResolvedValue({ metering: false });
  mount();
  await screen.findByText("Bản triển khai này không tính lượt");
  expect(screen.queryByRole("tablist")).toBeNull();
  expect(document.querySelector("[data-order]")).toBeNull();
});

it("locks both offers during checkout and retries a missing link only on request", async () => {
  vi.spyOn(api, "get").mockResolvedValue(wallet);
  let resolve!: (value: object) => void;
  const response = new Promise<object>((done) => { resolve = done; });
  const post = vi.spyOn(api, "post").mockReturnValueOnce(response).mockRejectedValueOnce(new Error("offline"));
  mount();
  await screen.findByText("Mua thêm lượt");
  const buy = document.querySelector<HTMLButtonElement>("[data-runs]")!;
  fireEvent.click(buy);
  await waitFor(() => expect(document.querySelectorAll("[data-order]:disabled")).toHaveLength(2));
  expect(post).toHaveBeenCalledWith("/api/v1/me/credit-orders", { runs: 10, gateway: "sandbox" });
  resolve({});
  const retry = await screen.findByRole("button", { name: "Thử lại" });
  expect(document.activeElement).toBe(buy);
  expect(post).toHaveBeenCalledTimes(1);
  fireEvent.click(retry);
  await screen.findByText("Thao tác không thành công. Thử lại sau.");
  expect(post).toHaveBeenCalledTimes(2);
});

it("blocks both kinds of purchase without a gateway", async () => {
  vi.spyOn(api, "get").mockResolvedValue(wallet);
  mount({ ...offers, gateways: [] });
  await screen.findByText("Thanh toán hiện chưa khả dụng");
  expect(document.querySelector("[data-order]")).toBeNull();
});

it.each(["renew", "upgrade"])("sends the %s request to its own endpoint", async (action) => {
  vi.spyOn(api, "get").mockResolvedValue(wallet);
  const post = vi.spyOn(api, "post").mockResolvedValue({});
  const renew = action === "renew";
  mount({
    ...offers,
    plan_offer: {
      ...offers.plan_offer!,
      current: { tier: "plus", name: "Plus", runs: 30, used: 10, left: 20, ends_at: "2026-12-20" },
      renews: renew,
      upgrade: renew ? null : { name: "Pro", add_runs: 20, price_vnd: 50000 },
    },
  });
  fireEvent.click(await screen.findByRole("button", { name: renew ? /Gia hạn gói Plus/ : /Nâng lên Pro/ }));
  await screen.findByRole("button", { name: "Thử lại" });
  expect(post).toHaveBeenCalledTimes(1);
  expect(post).toHaveBeenCalledWith(
    renew ? "/api/v1/me/plan-orders" : "/api/v1/me/plan-upgrades",
    renew ? { tier: "plus", gateway: "sandbox" } : { gateway: "sandbox" },
  );
});
