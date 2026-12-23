// SCRUM-232: the usability page on a made-up report, and what its search keeps.
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { api } from "../../api/client";
import type { UsabilityFigures, UsabilityReport, UsabilitySession } from "../../api/types";
import { shorten, visibleSessions } from "./rules";
import { UsabilityTab } from "./UsabilityTab";

const KEYS = ["S1", "S2", "S7", "S3"];
const session = (n: number, over: Partial<UsabilitySession> = {}): UsabilitySession => ({
  name: `Demo ${n}`,
  email: `demo${n}@example.test`,
  round: 1,
  device: "desktop",
  started_at: "2026-12-18T03:00:00+00:00",
  steps: KEYS.map((key) => ({ key, outcome: "done", started: true, completed: true, seconds: 30, note: null })),
  sus: { answers: [], score: 90, hardest: null, fix_first: null, submitted_at: "2026-12-18T03:20:00+00:00" },
  ...over,
});
const figures = (participants: number): UsabilityFigures => ({
  participants,
  finished: participants,
  tasks: 40,
  open: 0,
  completion_rate: 0.95,
  completion_rate_with_help: 0.95,
  errors_per_task: 0,
  sus_mean: 86.4,
  sus_median: 87.5,
  per_task: {},
});
const LONG = "Khó tìm chỗ nhập mã lớp vì nút nằm ở cuối trang, em phải kéo xuống mấy lần mới thấy, nên đưa lên đầu.";
const thinh = session(20, { name: "Trần Thịnh", round: 2, sus: { answers: [], score: 65, hardest: LONG, fix_first: null, submitted_at: "2026-12-22T03:20:00+00:00" } });
const SESSIONS = [...Array.from({ length: 11 }, (_, i) => session(i + 1)), thinh];
const DATA: UsabilityReport = {
  rounds: [1, 2],
  figures: { 1: figures(11), 2: figures(1) },
  model: { recordings: 0, scored: 0, scoring_s_median: null, scoring_s_max: null, reviewed: 0, exact_rate: null, within_one_rate: null },
  sessions: SESSIONS,
  recordings: [],
  tasks: KEYS.map((key) => ({ key, goal: `Goal ${key}`, standard_s: 60 })),
  class_code: "ABC123",
};

const get = vi.spyOn(api, "get");
beforeEach(async () => {
  get.mockReset().mockResolvedValue(DATA as never);
  render(
    <QueryClientProvider client={new QueryClient()}>
      <UsabilityTab />
    </QueryClientProvider>,
  );
  await screen.findByRole("region", { name: "Từng người tham gia" });
});
afterEach(cleanup);

const people = () => screen.getByRole("region", { name: "Từng người tham gia" });
const names = () => [...people().querySelectorAll("tbody b:first-child")].map((b) => b.textContent).filter((x) => /[a-z]/i.test(x ?? ""));
const search = (text: string) => fireEvent.change(screen.getByRole("searchbox", { name: "Tìm theo tên hoặc email" }), { target: { value: text } });

it("finds a person by name without accents, or by email, inside the round chosen", () => {
  expect(visibleSessions(SESSIONS, " thinh ", "")).toEqual([thinh]);
  expect(visibleSessions(SESSIONS, "demo20@", "")).toEqual([thinh]);
  expect(visibleSessions(SESSIONS, "thinh", "1")).toEqual([]);
  expect(visibleSessions(SESSIONS, "", "1")).toHaveLength(11);
});

it("names each task at the head of its column", () => {
  const heads = [...people().querySelectorAll("th")].map((h) => h.textContent);
  expect(heads).toEqual(["Người", "Vòng", "Tạo tài khoản", "Vào lớp", "Học bài", "Nộp bài nói", "SUS", "Góp ý"]);
});

it("shows ten people a page, and the first page again on a search", () => {
  expect(names()).toHaveLength(10);
  fireEvent.click(screen.getByRole("button", { name: "Trang sau" }));
  expect(names()).toEqual(["Demo 11", "Trần Thịnh"]);
  search("demo 1");
  expect(names()).toEqual(["Demo 1", "Demo 10", "Demo 11"]);
  search("không có ai");
  expect(screen.getByText("Không tìm thấy ai.")).toBeTruthy();
});

it("filters the list by round and leaves both rounds side by side above it", () => {
  const rounds = screen.getByRole("region", { name: "Số liệu theo vòng" });
  const before = rounds.textContent;
  fireEvent.click(screen.getByRole("button", { name: /^Vòng:/ }));
  fireEvent.click(screen.getByRole("option", { name: "Vòng 2" }));
  expect(names()).toEqual(["Trần Thịnh"]);
  expect(rounds.textContent).toBe(before);
  expect(get).toHaveBeenCalledTimes(1);
  const csv = screen.getByRole("link", { name: "CSV người tham gia" });
  expect(csv.getAttribute("href")).toBe("/api/v1/admin/usability/export?kind=people&round=2");
});

it("shows a comment in its column, and opens a long one where it stands", () => {
  search("demo 1");
  expect(within(people()).queryByRole("button")).toBeNull();
  search("thinh");
  const cell = people().querySelector(".ut-note")!;
  expect(cell.textContent).toBe("Khó tìm chỗ nhập mã lớp vì nút nằm ở cuối trang, em phải kéo xuống mấy lần mới… Xem thêm");
  fireEvent.click(within(people()).getByRole("button", { name: "Xem thêm góp ý của Trần Thịnh" }));
  expect(cell.textContent).toBe(`${LONG} Thu gọn`);
});

it("cuts a comment after a whole word, and only when it is long", () => {
  expect(shorten("Hướng dẫn hơi dài")).toBe("Hướng dẫn hơi dài");
  expect(shorten("a".repeat(80))).toBe("a".repeat(80));
  expect(shorten("a".repeat(100))).toBe(`${"a".repeat(80)}…`);
  expect(shorten(`${"từ ".repeat(40)}`).endsWith("từ…")).toBe(true);
});
