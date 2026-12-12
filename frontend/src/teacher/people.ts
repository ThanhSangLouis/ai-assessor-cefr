// SCRUM-182: a person is picked, not typed. An administrator searches the accounts of one
// role by name or email and each pick becomes a tag; an email typed or pasted in full
// becomes a tag too, at a comma or Enter, so a class list still pastes in one go. A teacher
// has no directory of accounts: for them only the typed emails. Pure, so vitest reads it.

export const EMAIL = /^[^\s@,;]+@[^\s@,;]+\.[^\s@,;]+$/;

export interface Person {
  id: string;
  email: string;
  name: string;
}

/** Lower case without accents, so "dang" finds "Đặng". */
export const fold = (text: string): string =>
  String(text || "")
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/đ/gi, "d")
    .toLowerCase();

/** What the box suggests: the people not yet picked that the text names, at most eight. */
export function suggestions(people: readonly Person[], chosen: readonly { email: string }[], text: string): Person[] {
  const q = fold(text.trim());
  const taken = new Set(chosen.map((c) => c.email.toLowerCase()));
  const left = people.filter((p) => !taken.has(p.email.toLowerCase()));
  return (q ? left.filter((p) => fold(p.name).includes(q) || fold(p.email).includes(q)) : left).slice(0, 8);
}

/**
 * Every full email in `text` becomes a tag; what is left stays in the box. With `free` off,
 * an email nobody was found for stays too: only accounts that exist may be picked.
 */
export function takeEmails(text: string, people: readonly Person[], free: boolean): { tags: Person[]; rest: string } {
  const tags: Person[] = [];
  const rest: string[] = [];
  for (const token of text.split(/[,;\s]+/).filter(Boolean)) {
    if (!EMAIL.test(token)) {
      rest.push(token);
      continue;
    }
    const known = people.find((p) => p.email.toLowerCase() === token.toLowerCase());
    if (!known && !free) {
      rest.push(token);
      continue;
    }
    tags.push(known ?? { id: token, email: token, name: token });
  }
  return { tags, rest: rest.join(" ") };
}
