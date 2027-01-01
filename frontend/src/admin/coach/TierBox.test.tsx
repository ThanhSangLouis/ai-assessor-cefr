// The overflow budget shows only while one is in force: at 0 it does nothing.
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, expect, it } from "vitest";
import type { Coach } from "../../api/types";
import { TierBox } from "./CoachTab";

afterEach(cleanup);

const show = (over: Partial<Coach>) =>
  render(
    <QueryClientProvider client={new QueryClient()}>
      <TierBox d={{ tier: "free", budget_usd: 0, overflow_budget_usd: 0, paid_ready: true, paid_key_env: "KEY", ...over } as Coach} />
    </QueryClientProvider>,
  );

it("hides the overflow budget at 0", () => {
  show({});
  expect(screen.queryByLabelText(/Tràn sang trả phí/)).toBeNull();
});

it("keeps it within reach while the paid key may spend", () => {
  show({ overflow_budget_usd: 2 });
  expect((screen.getByLabelText(/Tràn sang trả phí/) as HTMLInputElement).value).toBe("2");
});

it("still asks for the budget on the paid tier", () => {
  show({ tier: "paid", budget_usd: 3 });
  expect((screen.getByLabelText(/Ngân sách mỗi ngày/) as HTMLInputElement).value).toBe("3");
});
