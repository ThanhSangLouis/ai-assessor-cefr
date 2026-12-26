import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, cleanup, renderHook } from "@testing-library/react";
import type { ReactNode } from "react";
import { afterEach, expect, it, vi } from "vitest";
import { api } from "../api/client";
import { useSubmitResponse } from "./submit/useSubmitResponse";
import { passageKey, usePassageMutations, useRetellRound } from "./practice/usePracticeMutations";
import { replayKey } from "./report/queries";
import { useSaveReplay } from "./report/useReportMutations";
import type { PassageState, Retell } from "./types";
import type { Replay } from "./report/types";

function setup<T>(hook: () => T) {
  const client = new QueryClient();
  const { result } = renderHook(hook, {
    wrapper: ({ children }: { children: ReactNode }) => <QueryClientProvider client={client}>{children}</QueryClientProvider>,
  });
  return { client, result };
}

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

it("does not retry a failed submission and only marks the wallet stale after success", async () => {
  const post = vi.spyOn(api, "postForm").mockRejectedValueOnce(new Error("offline")).mockResolvedValue({ response_id: "r1" });
  const { client, result } = setup(useSubmitResponse);
  const key = ["me", "credits", "quote", 60];
  client.setQueryData(key, { runs: 1 });
  const body = new FormData();
  await act(async () => {
    await expect(result.current.mutateAsync(body)).rejects.toThrow("offline");
    expect(post).toHaveBeenCalledTimes(1);
    expect(client.getQueryState(key)?.isInvalidated).toBe(false);
    await result.current.mutateAsync(body);
  });
  expect(client.getQueryState(key)?.isInvalidated).toBe(true);
  expect(post).toHaveBeenLastCalledWith("/api/v1/responses", body);
});

it("counts a measured retell round exactly once after an unusable take", async () => {
  const round = { audio_url: "/take", result: { measured: true } };
  vi.spyOn(api, "postForm").mockResolvedValueOnce({ result: { measured: false } }).mockResolvedValueOnce(round);
  const { client, result } = setup(() => useRetellRound("r1"));
  const key = ["learn", "retell", "r1"];
  client.setQueryData<Retell>(key, { prompt: "Test", rounds: [60, 45, 30] });
  await act(async () => {
    await result.current.mutateAsync(new FormData());
    await result.current.mutateAsync(new FormData());
  });
  expect(client.getQueryData<Retell>(key)?.done).toEqual([round]);
});

it("only consumes the AI passage allowance for a model passage and updates measured words", async () => {
  vi.spyOn(api, "post").mockResolvedValue({ passage_id: "p1" });
  vi.spyOn(api, "postForm").mockResolvedValue({ measured: true, words: [{ word: "go", drill: { streak: 1 } }] });
  const { client, result } = setup(usePassageMutations);
  client.setQueryData<PassageState>(passageKey, {
    enough: true, min_words: 1, pass_streak: 2, daily_left: 2, words: [{ word: "go", ipa: "ɡoʊ", streak: 0, passed: false }],
  });
  await act(async () => {
    await result.current.make.mutateAsync({ source: "phrases", fresh: true });
    await result.current.make.mutateAsync({ source: "model", fresh: true });
    await result.current.read.mutateAsync({ id: "p1", form: new FormData() });
  });
  expect(client.getQueryData(passageKey)).toMatchObject({ daily_left: 1, words: [{ word: "go", streak: 1 }] });
});

it("keeps the latest listening answer when two changes are made together", async () => {
  const post = vi.spyOn(api, "post").mockResolvedValue({});
  const { client, result } = setup(() => useSaveReplay("r1", "m1"));
  const key = replayKey("r1");
  client.setQueryData<Replay>(key, {
    choices: {}, moments: [{ moment_id: "m1", start_s: 1, end_s: 2, choice: null, intended: "" }],
  });
  const answer = { choice: "clear", intended: "second" };
  await act(async () => {
    await Promise.all([
      result.current.mutateAsync({ choice: "clear", intended: "first" }),
      result.current.mutateAsync(answer),
    ]);
  });
  expect(post).toHaveBeenCalledTimes(2);
  expect(client.getQueryData<Replay>(key)?.moments[0]).toMatchObject(answer);
});
