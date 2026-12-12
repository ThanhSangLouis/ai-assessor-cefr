import { describe, expect, it } from "vitest";
import { canRetry, creditNote, groupDots, isPlain, resultKey, summaryOf, titleOf, unitOf, withFacts } from "./result";
import { illustrationLayouts, resultLayouts } from "./resultLayout";

describe("resultKey", () => {
  it("keeps a known state and shows an unknown one as invalid", () => {
    expect(resultKey("paid")).toBe("paid");
    expect(resultKey("not_found")).toBe("invalid");
    expect(resultKey("")).toBe("invalid");
  });
});

describe("the heading", () => {
  it("says the outcome in two parts", () => {
    expect(titleOf("paid", "payOS")).toEqual({ first: "Thanh toán", second: "thành công" });
    expect(titleOf("failed", "payOS")).toEqual({ first: "Thanh toán", second: "không thành công" });
  });

  it("names the gateway the payment was not confirmed with", () => {
    expect(titleOf("unconfirmed", "payOS")).toEqual({ first: "Chưa xác nhận", second: "được với payOS" });
  });

  it("says nothing in the second part for the plain states", () => {
    expect(titleOf("left", "payOS").second).toBe("");
    expect(titleOf("amount", "payOS").first).toBe("Không xác nhận được kết quả thanh toán");
  });
});

describe("the summary line", () => {
  it("names the order while it waits for the gateway", () => {
    expect(summaryOf("pending", "payOS", "DL1")).toBe("Đơn DL1 sẽ tự cập nhật khi cổng báo về.");
  });

  it("says the wallet did not change when nothing was paid", () => {
    expect(summaryOf("cancelled", "payOS", "DL1")).toBe("Ví lượt không thay đổi.");
    expect(summaryOf("expired", "payOS", "DL1")).toBe("Ví lượt không thay đổi.");
  });

  it("says the amount the gateway sent did not match the order", () => {
    expect(summaryOf("amount", "payOS", "DL1")).toBe("Số tiền cổng báo về không khớp với đơn. Không có gì thay đổi.");
  });
});

describe("which actions and facts a state shows", () => {
  it("offers to buy again for the states that did not pay, and the wallet otherwise", () => {
    expect(canRetry("failed")).toBe(true);
    expect(canRetry("left")).toBe(true);
    expect(canRetry("pending")).toBe(false);
    expect(canRetry("paid")).toBe(false);
  });

  it("shows the amount and order as facts for the three closed states", () => {
    expect(withFacts("cancelled")).toBe(true);
    expect(withFacts("left")).toBe(false);
    expect(withFacts("paid")).toBe(false);
  });

  it("sets the title plain for the simple states, and the failed one on a dark phone", () => {
    expect(isPlain("left", false, false)).toBe(true);
    expect(isPlain("failed", true, true)).toBe(true);
    expect(isPlain("failed", false, true)).toBe(false);
    expect(isPlain("paid", true, true)).toBe(false);
  });
});

describe("the credit wording", () => {
  it("counts a pack in runs, added to the wallet", () => {
    expect(unitOf(null)).toBe("lượt");
    expect(unitOf("pack")).toBe("lượt");
    expect(creditNote("lượt", true)).toBe("Đã vào ví");
    expect(creditNote("lượt", false)).toBe("Đang vào ví");
  });

  it("counts an assessment's order in assessments, added to the monthly plan", () => {
    expect(unitOf("assessment")).toBe("bài");
    expect(creditNote("bài", true)).toBe("Đã vào gói tháng");
    expect(creditNote("bài", false)).toBe("Đang được cộng");
  });
});

describe("numbers", () => {
  it("groups thousands with dots, as Vietnamese writes them", () => {
    expect(groupDots(12)).toBe("12");
    expect(groupDots(1200)).toBe("1.200");
    expect(groupDots(12000000)).toBe("12.000.000");
  });
});

describe("the art bounds", () => {
  it("has a layout for every viewport and theme, and every state", () => {
    const states = ["paid", "pending", "cancelled", "failed", "expired", "left", "unconfirmed", "invalid", "amount"];
    for (const env of ["desktop-light", "desktop-dark", "mobile-light", "mobile-dark"]) {
      for (const state of states) {
        expect(resultLayouts[env]?.[state], `${env} ${state}`).toBeDefined();
        expect(illustrationLayouts[env]?.[state], `${env} ${state}`).toBeDefined();
      }
    }
  });
});
