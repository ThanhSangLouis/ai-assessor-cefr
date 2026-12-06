// The progress page's reads, one query key each: the cards and the printed report
// share one copy of every answer.
import { useQuery } from "@tanstack/react-query";
import { api } from "../../api/client";
import type { Achievements, DrillOverview, Progress, Pronunciation } from "../types";

export const TREND_LABEL: Record<string, { text: string; kind: string; icon: string }> = {
  tang: { text: "Có dấu hiệu đi lên", kind: "up", icon: "trend" },
  giam: { text: "Có dấu hiệu đi xuống", kind: "down", icon: "arrow-down" },
  chua_ro: { text: "Chưa kết luận được", kind: "unclear", icon: "info" },
  chua_du_du_lieu: { text: "Chưa đủ dữ liệu", kind: "unclear", icon: "info" },
};
export const trendOf = (direction?: string) => TREND_LABEL[direction ?? ""] ?? TREND_LABEL.chua_du_du_lieu!;

export const useProgress = () =>
  useQuery({ queryKey: ["me", "progress"], queryFn: () => api.get("/api/v1/me/progress") as Promise<Progress> });
export const useAchievements = () =>
  useQuery({ queryKey: ["me", "achievements"], queryFn: () => api.get("/api/v1/me/achievements") as Promise<Achievements> });
export const usePronunciation = () =>
  useQuery({ queryKey: ["me", "pronunciation"], queryFn: () => api.get("/api/v1/me/pronunciation") as Promise<Pronunciation> });
// D089: words said again from a recording, not yet clear twice in a row. Optional: a failure hides the card.
export const useDrillOverview = () =>
  useQuery({ queryKey: ["learn", "drill"], queryFn: () => api.get("/api/v1/learn/drill") as Promise<DrillOverview>, retry: false });

