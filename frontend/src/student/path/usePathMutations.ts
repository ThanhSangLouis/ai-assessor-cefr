import { useMutation, useQueryClient } from "@tanstack/react-query";
import { api, explain } from "../../api/client";
import { notify } from "../../lib/shell";
import type { Band } from "../types";
import { learnKey } from "./queries";
import type { LearnView } from "./types";

export function usePlanMutations(onRemoved: () => void) {
  const qc = useQueryClient();
  const make = useMutation({
    mutationFn: ({ from, to }: { from: Band; to: Band }) => api.post("/api/v1/learn/bands", { band_from: from, band_to: to }),
    onSuccess: (_, { from, to }) => {
      notify(`Đã tạo lộ trình ${from} → ${to}.`, "ok");
      void qc.invalidateQueries({ queryKey: ["learn"] });
    },
    onError: (error) => notify(explain(error), "error"),
  });

  const drop = useMutation({
    mutationFn: () => api.delete("/api/v1/learn/plan"),
    onSuccess: () => {
      onRemoved();
      notify("Đã bỏ lộ trình. Tiến độ học vẫn được giữ lại.", "ok");
      void qc.invalidateQueries({ queryKey: ["learn"] });
    },
    onError: (error) => notify(explain(error), "error"),
  });

  return { make, drop };
}

export function useDailyGoal(chosen: string | null) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (seconds: number) =>
      api.patch("/api/v1/me/profile", { daily_goal_seconds: seconds }) as Promise<{ daily_goal_seconds: number }>,
    onSuccess: (saved) => {
      const seconds = saved.daily_goal_seconds;
      qc.setQueryData<LearnView>(learnKey(chosen), (d) =>
        d && d.today ? { ...d, today: { ...d.today, goal_seconds: seconds, goal_met: d.today.seconds >= seconds } } : d,
      );
      notify(`Mục tiêu mới: ${Math.round(seconds / 60)} phút nói mỗi ngày.`, "ok");
    },
    onError: () => notify("Không lưu được mục tiêu.", "error"),
  });
}
