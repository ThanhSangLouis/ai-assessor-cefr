// The submission screen's rules, without drawing (submit.js, the retired student_stage.js): which
// three prompts a band shows, which band opens the page, the world a band belongs to,
// and what a long recording will become. Tested in model.test.ts.

export const BANDS = ["A1", "A2", "B1", "B2", "C1", "C2"] as const;

/** Prompts shown at a time; "Đổi bộ đề" draws three others of the same band (D076). */
export const SHOWN = 3;

/** The length a teacher's windowing aims at when a recording runs past what the model scores (D076). */
const WINDOW_TARGET_S = 45;

export interface Task {
  task_id: string;
  title?: string | null;
  band?: string | null;
  prompt_text: string;
  min_seconds: number;
  max_seconds: number;
}

/** The world of a band on the roadmap: its scene, its name and the companion's line (the retired student_stage.js). */
export interface World {
  world: string;
  name: string;
  say: string;
}

const WORLDS: Record<string, World> = {
  A1: { world: "forest", name: "Rừng xanh", say: "Không cần hoàn hảo. Cứ bắt đầu bằng một câu!" },
  A2: { world: "volcano", name: "Miền núi lửa", say: "Kể thêm một chi tiết nữa là câu chuyện sống động hơn." },
  B1: { world: "snow", name: "Xứ tuyết", say: "Nối các ý bằng because, so, then nhé." },
  B2: { world: "river", name: "Dòng sông ngọc", say: "Nêu ý kiến, rồi cho một ví dụ của chính bạn." },
  C1: { world: "desert", name: "Sa mạc vàng", say: "So sánh hai mặt trước khi chốt quan điểm." },
  C2: { world: "flowers", name: "Đồng hoa", say: "Nói tự nhiên như đang trò chuyện với bạn bè." },
};

/** The world of a band; an unknown band reads as A1, as the page always did. */
export function worldOf(band: string | null | undefined): { band: string; info: World } {
  const known = band && WORLDS[band] ? band : "A1";
  return { band: known, info: WORLDS[known] ?? WORLDS.A1! };
}

export const mascotOf = (world: string): string => `/static/art/adventure/mascot-${world}-v3.webp`;

/** "1–2 phút" style window of a prompt, in seconds. */
export const windowOf = (t: Pick<Task, "min_seconds" | "max_seconds">): string => `${Number(t.min_seconds)}–${Number(t.max_seconds)} giây`;

/** The prompts of one band, the pinned one first, then three drawn from the rest at random. */
export function pickShown(pool: Task[], pinned: Task | undefined, random: () => number = Math.random): Task[] {
  const rest = pool.filter((t) => !pinned || t.task_id !== pinned.task_id);
  for (let i = rest.length - 1; i > 0; i -= 1) {
    const k = Math.floor(random() * (i + 1));
    [rest[i], rest[k]] = [rest[k]!, rest[i]!];
  }
  return (pinned ? [pinned, ...rest] : rest).slice(0, SHOWN);
}

/**
 * The band the page opens on: the band of a task the link named, else where the learner
 * studies (their band path), else where the latest assessment put them, else the first
 * band that has prompts.
 */
export function openingBand(tasks: Task[], wanted: Task | undefined, from: string | null | undefined): string | null {
  if (wanted?.band) return wanted.band;
  if (from && (BANDS as readonly string[]).includes(from) && tasks.some((t) => t.band === from)) return from;
  return tasks[0]?.band ?? null;
}

/** The note under the player when a take is longer than the model can score in one pass (D076). */
export function longTakeNote(seconds: number, scorableMaxS: number | null): string {
  if (!scorableMaxS || !seconds || seconds <= scorableMaxS) return "";
  const windows = Math.max(2, Math.round(seconds / WINDOW_TARGET_S));
  return (
    `Bài ${seconds.toFixed(0)} giây: mô hình chỉ chấm trực tiếp bài tới khoảng ` +
    `${scorableMaxS.toFixed(0)} giây, nên bài này sẽ được cắt thành khoảng ${windows} ` +
    "đoạn và luôn chuyển giảng viên duyệt."
  );
}

/** The step of the recording the stepper shows as reached: a take that is ready to send, or on its way. */
export const isTakeReady = (state: string): boolean => state === "review" || state === "submitting" || state === "submitted";

/** The upload hint under the file picker, from the server's limits. */
export function uploadHint(minS: number, maxS: number, maxSizeMib: number, sampleRateHz: number): string {
  return (
    "Định dạng wav, flac, mp3, m4a hoặc webm, dài từ " +
    `${Math.trunc(minS)} đến ${Math.trunc(maxS)} giây, tối đa ${maxSizeMib} MiB. ` +
    `Máy chủ chuyển về ${Math.floor(sampleRateHz / 1000)} kHz một kênh.`
  );
}

/** The seconds a learner is shown as their balance: free, wallet and monthly plan runs. */
export function runsLeft(q: { free_runs_left: number; wallet_runs: number; plan_runs_left?: number | null }): number {
  return q.free_runs_left + q.wallet_runs + Number(q.plan_runs_left ?? 0);
}
