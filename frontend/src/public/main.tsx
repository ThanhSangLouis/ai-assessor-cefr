// The pages a visitor sees (D136): the product page, the band scale, signing in, signing
// up, a forgotten password and the usability test's start. The server gives a
// <div id="public-root" data-screen="…"> and this file mounts that screen, its code
// loaded on demand. The frame around it is the shell's (shell/main.tsx).
import { StrictMode, type ReactNode } from "react";
import { createRoot } from "react-dom/client";
import { propsOf } from "../shell/boot";
import type { AuthProps } from "./signin";
import type { BandsProps } from "./Bands";

async function screen(root: HTMLElement): Promise<ReactNode> {
  const d = root.dataset;
  switch (d.screen) {
    case "landing": {
      const { Landing } = await import("./Landing");
      return <Landing minDuration={Number(d.minDurationS)} maxDuration={Number(d.maxDurationS)} maxMib={d.maxSizeMib ?? ""} />;
    }
    case "bands": {
      const { Bands } = await import("./Bands");
      return <Bands props={propsOf<BandsProps>("bands-props")} />;
    }
    case "login": {
      const { Login } = await import("./Login");
      return <Login props={propsOf<AuthProps>("auth-props")} />;
    }
    case "signup": {
      const { Signup } = await import("./Signup");
      return <Signup props={propsOf<AuthProps>("auth-props")} />;
    }
    case "forgot": {
      const { Forgot } = await import("./Forgot");
      return <Forgot props={propsOf<AuthProps>("auth-props")} />;
    }
    case "usability": {
      const { UsabilityStart } = await import("./Usability");
      return (
        <UsabilityStart
          round={Number(d.round) || 1}
          tasks={Number(d.tasks) || 0}
          minutes={Number(d.minutes) || 15}
          steps={(d.steps ?? "").split("|").filter(Boolean)}
          signedIn={document.body.classList.contains("has-sidebar")}
          staff={d.role === "teacher" || d.role === "admin"}
        />
      );
    }
    default:
      return null;
  }
}

const root = document.getElementById("public-root");
if (root) {
  void screen(root).then((node) => {
    root.removeAttribute("aria-busy");
    createRoot(root).render(<StrictMode>{node}</StrictMode>);
  });
}
