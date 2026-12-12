import { describe, expect, it } from "vitest";
import {
  MAX_STEPS,
  controlOf,
  errorText,
  fieldValue,
  insertAt,
  isEnglish,
  issuesOf,
  labelOf,
  moved,
  newId,
  newStep,
  parseValue,
  whereOf,
  withField,
} from "./steps";

describe("fields", () => {
  it("shows a list as the teacher types it", () => {
    const s = { ...newStep("outline", "s1"), outline: ["a", "b"], markers: [["first", "to begin"], ["then"]], keywords: ["x", "y"] };
    expect(fieldValue(s, "outline")).toBe("a\nb");
    expect(fieldValue(s, "markers")).toBe("first / to begin\nthen");
    expect(fieldValue(s, "keywords")).toBe("x, y");
    expect(fieldValue(s, "prep_seconds")).toBe("30");
    expect(fieldValue({ ...s, starter: null as unknown as string }, "starter")).toBe("");
  });
  it("reads what the teacher typed into the step's value", () => {
    expect(parseValue("hint_words", " a, ,b ")).toEqual(["a", "b"]);
    expect(parseValue("outline", "a\n\n b ")).toEqual(["a", "b"]);
    expect(parseValue("markers", "first / to begin\n\nthen")).toEqual([["first", "to begin"], ["then"]]);
    expect(parseValue("rounds", "45, x, 35")).toEqual([45, 35]);
    expect(parseValue("max_seconds", "-4")).toBe(0);
    expect(parseValue("max_seconds", "")).toBe(0);
    expect(parseValue("text", " Hello ")).toBe(" Hello ");
  });
  it("lets the rounds of free speech set its longest turn", () => {
    const s = withField(newStep("free", "s1"), "rounds", "45, 70, 25");
    expect(s.rounds).toEqual([45, 70, 25]);
    expect(s.max_seconds).toBe(70);
    expect(withField(newStep("free", "s1"), "rounds", "").max_seconds).toBe(60);
  });
  it("labels a field for its kind of step", () => {
    expect(labelOf("gap", "text")).toContain("___");
    expect(labelOf("gap", "hint_words")).toContain("Ngân hàng từ");
    expect(labelOf("gap", "answers")).toContain("Đáp án");
    expect(labelOf("repeat", "max_seconds")).toBe("Nói tối đa (giây)");
  });
  it("marks English text, not a Vietnamese topic", () => {
    expect(isEnglish("read_aloud", "text")).toBe(true);
    expect(isEnglish("free", "text")).toBe(false);
    expect(isEnglish("outline", "markers")).toBe(true);
    expect(isEnglish("picture", "image_alt")).toBe(false);
  });
  it("draws a long text as a bigger box", () => {
    expect(controlOf("read_aloud", "text")).toEqual({ as: "textarea", rows: 6 });
    expect(controlOf("repeat", "text")).toEqual({ as: "textarea", rows: 3 });
    expect(controlOf("repeat", "max_seconds")).toEqual({ as: "number" });
    expect(controlOf("starter", "starter")).toEqual({ as: "line" });
  });
});

describe("steps", () => {
  it("starts a step with the defaults of its kind", () => {
    expect(newStep("look_up", "s1")).toMatchObject({ show_seconds: 6, max_seconds: 30, rounds: [] });
    expect(newStep("outline", "s1").prep_seconds).toBe(30);
    expect(newStep("free", "s1")).toMatchObject({ max_seconds: 60, rounds: [60, 45, 35] });
    expect(newId()).toMatch(/^s[0-9a-f]{10}$/);
    expect(MAX_STEPS).toBe(12);
  });
  it("keeps free speech last", () => {
    const steps = [newStep("repeat", "a"), newStep("free", "b")];
    expect(insertAt(steps, "gap")).toBe(1);
    expect(insertAt(steps, "free")).toBe(2);
    expect(insertAt([], "gap")).toBe(0);
  });
  it("moves a step within the list only", () => {
    const steps = [newStep("repeat", "a"), newStep("gap", "b"), newStep("free", "c")];
    expect(moved(steps, 0, 1).map((s) => s.step_id)).toEqual(["b", "a", "c"]);
    expect(moved(steps, 2, 3)).toBe(steps);
    expect(moved(steps, 0, -1)).toBe(steps);
  });
});

describe("lint", () => {
  const steps = [newStep("repeat", "a"), newStep("gap", "b")];
  const lint = [
    { level: "warn", message: "x", step_id: "b" },
    { level: "info", message: "y", step_id: "b" },
    { level: "warn", message: "z" },
  ];
  it("counts the warnings of a step", () => {
    expect(issuesOf(lint, "b")).toBe(2);
    expect(issuesOf(lint, "a")).toBe(0);
  });
  it("says where a warning points", () => {
    expect(whereOf(steps, lint[0]!)).toEqual({ at: 1, label: "Bước 2" });
    expect(whereOf(steps, lint[2]!)).toEqual({ at: -1, label: "Cả bài" });
    expect(whereOf(steps, { level: "warn", message: "", step_id: "gone" })).toEqual({ at: -1, label: "Cả bài" });
  });
});

describe("errorText", () => {
  it("uses the server's sentence, else the first field it refused", () => {
    expect(errorText({ detail: "bài học không tồn tại" })).toBe("Bài học không tồn tại");
    expect(errorText({ detail: [{ msg: "Value error, quá dài" }] })).toBe("quá dài");
    expect(errorText({ detail: [{}] })).toBe("Dữ liệu không hợp lệ.");
    expect(errorText({})).toBe("Không lưu được.");
    expect(errorText(null)).toBe("Không lưu được.");
  });
});
