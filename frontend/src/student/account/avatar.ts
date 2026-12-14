// The avatar outside React's tree, and the photo before it leaves the machine
// (SCRUM-172). The photo is cut to a small square here, in the browser: the server
// never holds the original, and what a camera writes into a file (place, time,
// device) does not leave the machine.
import { spriteUrl } from "../../lib/shell";

export const AVATAR_SIDE = 256;
export const AVATAR_SOURCE_LIMIT = 15 * 1024 * 1024;

/** The photo's address: it changes when the photo does, so a browser may cache it. */
export const avatarUrl = (version: string): string => `/api/v1/me/avatar?v=${encodeURIComponent(version)}`;

/** The middle square of the picture, at 256 px, as a JPEG; null when it is no picture. */
export async function squareJpeg(file: Blob): Promise<Blob | null> {
  let bitmap: ImageBitmap;
  try {
    bitmap = await createImageBitmap(file);
  } catch {
    return null;
  }
  const side = Math.min(bitmap.width, bitmap.height);
  const canvas = document.createElement("canvas");
  canvas.width = AVATAR_SIDE;
  canvas.height = AVATAR_SIDE;
  const ctx = canvas.getContext("2d");
  if (!ctx) return null;
  // A PNG may be see-through; JPEG is not, so it gets a white ground.
  ctx.fillStyle = "#fff";
  ctx.fillRect(0, 0, AVATAR_SIDE, AVATAR_SIDE);
  ctx.drawImage(bitmap, (bitmap.width - side) / 2, (bitmap.height - side) / 2, side, side, 0, 0, AVATAR_SIDE, AVATAR_SIDE);
  bitmap.close();
  return new Promise((resolve) => canvas.toBlob(resolve, "image/jpeg", 0.86));
}

// Both halves of the icon's address come from the page (the sprite's URL from
// <body data-icons>, the symbol from the saved profile), and here they are written
// into an href by hand, not through React. So only a path of this site and a
// plain symbol name get there; anything else falls back to the default.
const SPRITE = "/static/icons.svg";

function spritePath(): string {
  const url = spriteUrl();
  return /^\/(?!\/)[\w./-]*(\?[\w.=&-]*)?$/.test(url) ? url : SPRITE;
}

const symbolName = (icon: string): string => (/^[a-z0-9-]+$/.test(icon) ? icon : "user");

/**
 * The sidebar's own small avatar (shell/Shell.tsx, another React root) shows the same thing
 * as the big one at once, not at the next page load.
 */
export function paintShellAvatar(icon: string, color: string | null, image: string | null): void {
  const small = document.querySelector(".account-button .avatar");
  if (!small) return;
  small.className = `avatar avatar-${color || "none"}`;
  if (image) {
    const img = document.createElement("img");
    img.src = avatarUrl(image);
    img.alt = "";
    small.replaceChildren(img);
    return;
  }
  const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  svg.setAttribute("class", "icon");
  svg.setAttribute("aria-hidden", "true");
  svg.setAttribute("focusable", "false");
  const use = document.createElementNS("http://www.w3.org/2000/svg", "use");
  use.setAttribute("href", `${spritePath()}#i-${symbolName(icon)}`);
  svg.append(use);
  small.replaceChildren(svg);
}

/** The sidebar says the person's name once they have given one. */
export function paintShellName(fullName: string | null | undefined): void {
  const who = document.querySelector(".account-button .who-name");
  if (who && fullName) who.textContent = fullName;
}
