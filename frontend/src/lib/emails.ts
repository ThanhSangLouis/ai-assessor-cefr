const EMAIL = /^[^\s@,;]+@[^\s@,;]+\.[^\s@,;]+$/;

export interface Taken {
  /** Whole addresses, lower case, in the order typed. */
  emails: string[];
  /** What is not an address yet: the piece still being typed and pieces that are not an email. */
  rest: string;
}

/**
 * Typed or pasted text cut at spaces, line breaks, commas and semicolons. The last piece is still
 * being typed unless `done` (Enter, blur, paste, submit) says the text is complete.
 */
export function takeEmails(text: string, done = false): Taken {
  const parts = text.split(/[\s,;]+/);
  const emails: string[] = [];
  const bad: string[] = [];
  const open = done ? [] : [parts.pop() ?? ""];
  for (const part of parts) {
    if (!part) continue;
    if (EMAIL.test(part)) emails.push(part.toLowerCase());
    else bad.push(part);
  }
  return { emails, rest: [...bad, ...open].join(" ") };
}

/** `more` added to `tags`, each address once. */
export function addEmails(tags: string[], more: string[]): string[] {
  return [...new Set([...tags, ...more])];
}
