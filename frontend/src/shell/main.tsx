// The shell of every page (D136): the first module the document loads, before the
// screen's own entry (student, teacher, admin, public). It wires what every page shares
// (services.ts) and draws the frame into the three slots of the document, synchronously,
// so that a screen that looks at the sidebar when it mounts (the admin areas, the tour)
// finds it there.
import { StrictMode, type ReactNode } from "react";
import { flushSync } from "react-dom";
import { createRoot } from "react-dom/client";
import { propsOf, type Boot } from "./boot";
import { start } from "./services";
import { Bottom, Notices, Top } from "./Shell";

const boot = propsOf<Boot>("shell-boot");
start(boot.account !== null);

function mount(id: string, node: ReactNode) {
  const slot = document.getElementById(id);
  if (!slot) return;
  // The slot only holds the place: what it draws sits where the old page put it.
  slot.style.display = "contents";
  const root = createRoot(slot);
  flushSync(() => root.render(<StrictMode>{node}</StrictMode>));
}

if (boot.nav !== "usability") {
  mount("shell-top", <Top boot={boot} />);
  mount("shell-notices", <Notices boot={boot} />);
  mount("shell-bottom", <Bottom boot={boot} />);
}
