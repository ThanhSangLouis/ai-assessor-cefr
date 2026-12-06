// What account.html hands the React page (a JSON block the server writes): who is
// signed in and the fixed lists the pickers offer. Nothing typed into the URL is in
// it; the Google note is one of the server's fixed sentences (google.MESSAGES).
export interface AccountProps {
  role: "student" | "teacher" | "admin";
  roleName: string;
  displayName: string;
  /** The name the person gave; empty until they give one (D071). */
  fullName: string | null;
  avatarIcon: string | null;
  avatarColor: string | null;
  /** The version of the uploaded photo, null when the avatar is an icon (SCRUM-172). */
  avatarImage: string | null;
  /** On a temporary password (D028): only the password form until it is changed. */
  firstTime: boolean;
  minLength: number;
  home: string;
  googleEnabled: boolean;
  googleNote: string | null;
  googleOk: boolean;
  avatarIcons: string[];
  avatarColors: string[];
}
