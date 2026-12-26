// The phrase book (D070, D104): the cards, the few due today, and the wording of a
// card's box. Pure functions, so the day wording is tested (model.test.ts).

export interface PhraseCard {
  key: string;
  phrase: string;
  ipa: string;
  meaning_vi: string;
  /** The sentence of the learner's upgraded answer that used the phrase. */
  example: string;
  example_ipa: string;
  /** 0 new … 5 furthest; 3 and up counts as learned (LEARNED_BOX). */
  box: number;
  /** A day, "2026-11-12". */
  due: string;
}

export interface PhraseBook {
  total: number;
  due_count: number;
  learned: number;
  per_day: number;
  due: PhraseCard[];
  cards: PhraseCard[];
}

/** Box -> words: where the card is on its way to being learned. */
export const BOX_TEXT = ["Mới", "Ôn sau 1 ngày", "Ôn sau 3 ngày", "Ôn sau 7 ngày", "Ôn sau 16 ngày", "Ôn sau 35 ngày"];

/**
 * When a card is due, in the learner's own day: "đến hạn" once the day has come,
 * otherwise "ôn lại dd/mm". `iso` is read as the learner's midnight (D104).
 */
export function dueDay(iso: string, now: Date = new Date()): string {
  const d = new Date(`${iso}T00:00:00`);
  if (Number.isNaN(d.getTime())) return "";
  if (d <= now) return "đến hạn";
  const two = (n: number) => String(n).padStart(2, "0");
  return `ôn lại ${two(d.getDate())}/${two(d.getMonth() + 1)}`;
}

/** The book after one self-judged review: the card is replaced and leaves today's list. */
export function applyReview(book: PhraseBook, card: PhraseCard): PhraseBook {
  const cards = book.cards.map((c) => (c.key === card.key ? card : c));
  return {
    ...book,
    due: book.due.filter((c) => c.key !== card.key),
    cards,
    learned: cards.filter((c) => c.box >= 3).length,
  };
}
