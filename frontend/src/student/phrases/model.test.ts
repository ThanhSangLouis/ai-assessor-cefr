import { describe, expect, it } from "vitest";
import { applyReview, dueDay, type PhraseBook, type PhraseCard } from "./model";

const card = (key: string, box: number, due: string): PhraseCard => ({
  key,
  phrase: key,
  ipa: "",
  meaning_vi: "",
  example: "",
  example_ipa: "",
  box,
  due,
});

describe("dueDay", () => {
  const now = new Date(2026, 10, 12, 9, 0); // 12/11/2026, 09:00 local

  it("says a card is due once its day has come", () => {
    expect(dueDay("2026-11-12", now)).toBe("đến hạn");
    expect(dueDay("2026-11-01", now)).toBe("đến hạn");
  });

  it("says when a later card comes back, as day and month", () => {
    expect(dueDay("2026-11-15", now)).toBe("ôn lại 15/11");
    expect(dueDay("2026-12-03", now)).toBe("ôn lại 03/12");
  });

  it("says nothing for a date it cannot read", () => {
    expect(dueDay("không phải ngày", now)).toBe("");
  });
});

describe("applyReview", () => {
  const book: PhraseBook = {
    total: 3,
    due_count: 2,
    learned: 0,
    per_day: 5,
    due: [card("a", 0, "2026-11-12"), card("b", 1, "2026-11-12")],
    cards: [card("a", 0, "2026-11-12"), card("b", 1, "2026-11-12"), card("c", 3, "2026-12-01")],
  };

  it("takes the reviewed card off today's list and replaces it in the book", () => {
    const next = applyReview(book, card("a", 1, "2026-11-15"));
    expect(next.due.map((c) => c.key)).toEqual(["b"]);
    expect(next.cards.find((c) => c.key === "a")?.box).toBe(1);
  });

  it("counts the learned cards again: a box of 3 or more is learned", () => {
    expect(applyReview(book, card("a", 3, "2026-12-01")).learned).toBe(2);
    expect(applyReview(book, card("a", 1, "2026-11-15")).learned).toBe(1);
  });

  it("leaves the book it was given unchanged", () => {
    applyReview(book, card("a", 1, "2026-11-15"));
    expect(book.due).toHaveLength(2);
  });
});
