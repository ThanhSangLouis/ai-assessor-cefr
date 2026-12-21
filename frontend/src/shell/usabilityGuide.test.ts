import { afterEach, describe, expect, it } from "vitest";
import { screenGuide } from "./usabilityGuide";

const lesson = "/practice/lessons/example";

afterEach(() => document.body.replaceChildren());

describe("usability task guidance", () => {
  it("keeps the original registration and returning-user goals distinct", () => {
    expect(screenGuide("/signup")).toMatchObject({ goal: "Tạo tài khoản bằng Google", target: ".figma-google-btn" });
    expect(screenGuide("/login")?.goal).toContain("Đăng nhập");
    expect(screenGuide("/my-classes")?.target).toBe("#code");
    expect(screenGuide("/my-progress")).toBeNull();
  });

  it("does not suggest recording while a topic is still being chosen", () => {
    document.body.innerHTML = '<main id="sb-page" data-phase="choose"><button id="sb-go" disabled></button><div id="rec" data-state="idle"></div></main>';
    expect(screenGuide("/")?.target).toBe(".task-grid");
    document.querySelector("button")!.disabled = false;
    expect(screenGuide("/")?.target).toBe("#sb-go");
  });

  it("keeps countdown, recording, and submission quiet", () => {
    document.body.innerHTML = '<div id="prep" data-state="running"></div><div id="rec" data-state="idle"></div>';
    expect(screenGuide("/")?.quiet).toBe(true);
    document.getElementById("prep")!.hidden = true;
    expect(screenGuide("/")?.target).toBe("#rec-button");
    for (const state of ["recording", "submitting"]) {
      document.getElementById("rec")!.dataset.state = state;
      expect(screenGuide("/")?.quiet).toBe(true);
      expect(!!screenGuide("/")?.recording).toBe(state === "recording");
      expect(screenGuide(lesson)?.quiet).toBe(true);
    }
  });

  it("distinguishes a lesson attempt from a graded submission and handles invalid recordings", () => {
    document.body.innerHTML = '<div id="rec" data-state="review"></div><button id="rec-submit"></button>';
    expect(screenGuide(lesson)?.hint).toContain("Nộp lượt này");
    expect(screenGuide("/")?.hint).toContain("Nộp bài và chấm");
    document.querySelector("button")!.disabled = true;
    expect(screenGuide("/")?.target).toBe("#rec-redo");
  });

  it("does not send the user to a non-existent third step on a short lesson", () => {
    document.body.innerHTML = '<ol id="step-rail"><li aria-current="step"></li><li></li></ol><div id="step-feedback"></div>';
    expect(screenGuide(lesson)?.target).toBe("#next-step");
    document.querySelector("li")!.remove();
    document.querySelector("li")!.setAttribute("aria-current", "step");
    expect(screenGuide(lesson)?.quiet).toBe(true);
  });

  it("distinguishes processing, a processing error, and a report", () => {
    expect(screenGuide("/responses/x/progress")?.goal).toContain("Đang chấm");
    document.body.innerHTML = '<div id="tb"><span class="error"></span></div>';
    expect(screenGuide("/responses/x/progress")?.goal).toContain("Kiểm tra");
    expect(screenGuide("/responses/x")?.goal).toContain("Xem kết quả");
  });

  it("shows the exact lesson activity and the study limit, not the full course length", () => {
    document.body.innerHTML = `
      <ol id="step-rail"><li></li><li></li><li aria-current="step"></li><li></li></ol>
      <div id="step-body" data-kind="starter"></div><div id="rec" data-state="idle"></div>`;
    expect(screenGuide(lesson)?.goal).toBe("Phần 3/3 · Trả lời theo khung câu");
    expect(screenGuide(lesson)?.hint).toContain("Bắt đầu ghi âm");
  });

  it("uses the retry control and minimum duration of the actual recording", () => {
    document.body.innerHTML = `
      <div id="rec" data-state="review" data-floor-seconds="6"></div>
      <div id="rec-review" class="is-short-take"></div>
      <button disabled id="rec-submit"></button><button id="rec-redo">Chọn file khác</button>`;
    expect(screenGuide("/")?.hint).toContain("6 giây");
    expect(screenGuide("/")?.hint).toContain("Chọn file khác");
    expect(screenGuide("/")?.target).toBe("#rec-redo");
  });

  it("offers a recovery path when microphone access is denied", () => {
    document.body.innerHTML = '<div id="rec" data-state="idle"><p id="rec-status">Không truy cập được micro.</p></div>';
    expect(screenGuide(lesson)?.goal).toContain("micro");
    expect(screenGuide(lesson)?.target).toBe("#sb-file-mode");
  });
});
