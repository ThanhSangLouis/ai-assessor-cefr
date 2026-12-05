import { createContext, use } from "react";

export type TabKey = "overview" | "accounts" | "orders" | "ai" | "models" | "config" | "erasure";

export interface AdminNav {
  open: (tab: TabKey) => void;
  /** Opens the Data tab with this learner's email filled in (from an account's sheet). */
  eraseFor: (email: string) => void;
  eraseEmail: string;
}

export const NavContext = createContext<AdminNav>({ open: () => {}, eraseFor: () => {}, eraseEmail: "" });
export const useNav = (): AdminNav => use(NavContext);
