import type { Role } from "./nav";

/** What the server tells the shell about the page (api/page.py, `shell_boot`). */
export interface Boot {
  role: Role;
  /** The navigation item this page is ("practice", "queue", "admin"…), or "login", "home". */
  nav: string;
  /** D053: runs are counted on this deployment. */
  metered: boolean;
  /** SCRUM-221: the metering banner, off on the account, submit, lesson and receipt pages. */
  meteringNotice: boolean;
  /** SCRUM-211: a student who may use the app gets the first-visit tour. */
  tour: boolean;
  /** SCRUM-209: this browser takes part in the usability test. */
  usability: boolean;
  account: {
    id: string;
    displayName: string;
    email: string | null;
    avatarColor: string | null;
    avatarIcon: string | null;
    avatarImage: string | null;
    mustChangePassword: boolean;
  } | null;
}

/** A JSON block of the page, by element id, read once. */
export const propsOf = <T,>(id: string): T => JSON.parse(document.getElementById(id)?.textContent ?? "{}") as T;
