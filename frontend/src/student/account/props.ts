// What account.html hands the React page (a JSON block the server writes): who is
// signed in and the fixed lists the pickers offer. Nothing typed into the URL is in
// it; the Google note is one of the server's fixed sentences (google.MESSAGES).
export interface AccountProps {
  role: "student" | "teacher" | "admin";
  roleName: string;
  displayName: string;
  avatarIcon: string | null;
  avatarColor: string | null;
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
