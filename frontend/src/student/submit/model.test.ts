import { describe, expect, it } from "vitest";
import { isTakeReady, longTakeNote, mascotOf, openingBand, pickShown, runsLeft, SHOWN, type Task, uploadHint, windowOf, worldOf } from "./model";

const task = (id: string, band: string | null): Task => ({
  task_id: id,
  band,
  prompt_text: `Đề ${id}`,
  min_seconds: 20,
  max_seconds: 60,
});

describe("pickShown", () => {
  const pool = ["a", "b", "c", "d", "e"].map((id) => task(id, "A1"));

  it("shows three prompts of the band", () => {
    const shown = pickShown(pool, undefined, () => 0.5);
    expect(shown).toHaveLength(SHOWN);
    expect(new Set(shown.map((t) => t.task_id)).size).toBe(SHOWN);
  });

  it("puts the prompt the link named first, and does not show it twice", () => {
    const shown = pickShown(pool, pool[3], () => 0.5);
    expect(shown[0]?.task_id).toBe("d");
    expect(shown.filter((t) => t.task_id === "d")).toHaveLength(1);
    expect(shown).toHaveLength(SHOWN);
  });

  it("shows whatever a band has when it has fewer than three", () => {
    expect(pickShown(pool.slice(0, 2), undefined)).toHaveLength(2);
  });
});

describe("openingBand", () => {
  const tasks = [task("a", "A1"), task("b", "B1"), task("c", null)];

  it("opens on the band of the task a link named", () => {
    expect(openingBand(tasks, tasks[1], "A1")).toBe("B1");
  });

  it("else opens on the learner's own band, if it has prompts", () => {
    expect(openingBand(tasks, undefined, "B1")).toBe("B1");
  });

  it("else opens on the first band with prompts", () => {
    expect(openingBand(tasks, undefined, "C2")).toBe("A1");
    expect(openingBand(tasks, undefined, null)).toBe("A1");
  });

  it("opens nowhere when there are no prompts", () => {
    expect(openingBand([], undefined, null)).toBeNull();
  });
});

describe("worldOf", () => {
  it("gives each band its own world and name", () => {
    expect(worldOf("B2").info).toEqual({
      world: "river",
      name: "Dòng sông ngọc",
      say: "Nêu ý kiến, rồi cho một ví dụ của chính bạn.",
    });
  });

  it("reads an unknown band as A1, as the page always has", () => {
    expect(worldOf("Z9").band).toBe("A1");
    expect(worldOf(null).info.world).toBe("forest");
  });

  it("names the companion picture of a world", () => {
    expect(mascotOf("snow")).toBe("/static/art/adventure/mascot-snow-v3.webp");
  });
});

describe("longTakeNote", () => {
  it("says nothing while the take is within what the model scores", () => {
    expect(longTakeNote(40, 60)).toBe("");
    expect(longTakeNote(60, 60)).toBe("");
    expect(longTakeNote(40, null)).toBe("");
  });

  it("says how the take will be cut and that a teacher reviews it", () => {
    const note = longTakeNote(120, 60);
    expect(note).toContain("Bài 120 giây");
    expect(note).toContain("khoảng 60 giây");
    expect(note).toContain("khoảng 3 đoạn");
    expect(note).toContain("giảng viên duyệt");
  });

  it("cuts into at least two windows", () => {
    expect(longTakeNote(70, 60)).toContain("khoảng 2 đoạn");
  });
});

describe("take states", () => {
  it("counts review, submitting and submitted as a take that is ready", () => {
    expect(isTakeReady("review")).toBe(true);
    expect(isTakeReady("submitting")).toBe(true);
    expect(isTakeReady("recording")).toBe(false);
    expect(isTakeReady("idle")).toBe(false);
  });
});

describe("hints and balances", () => {
  it("writes the upload hint from the server's limits", () => {
    expect(uploadHint(20, 120, 25, 16000)).toBe(
      "Định dạng wav, flac, mp3, m4a hoặc webm, dài từ 20 đến 120 giây, tối đa 25 MiB. Máy chủ chuyển về 16 kHz một kênh.",
    );
  });

  it("writes a window of a prompt in seconds", () => {
    expect(windowOf({ min_seconds: 20, max_seconds: 60 })).toBe("20–60 giây");
  });

  it("adds the monthly plan's runs to the balance", () => {
    expect(runsLeft({ free_runs_left: 2, wallet_runs: 3, plan_runs_left: 10 })).toBe(15);
    expect(runsLeft({ free_runs_left: 2, wallet_runs: 3 })).toBe(5);
  });
});
