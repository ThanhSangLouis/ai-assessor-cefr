// Measurements of the drawn trail, kept out of React: where a companion can stand
// beside the lessons without covering them, how the scenery's strips fill the part,
// and where the lesson card opens beside its coin. React draws the elements; these
// functions only set their positions, so nothing here re-renders anything.
import { terrainTiles } from "./model";

/** Fills the scenery of one part with terrain strips, as many as its height needs. */
function fillScenery(path: HTMLElement): void {
  const scenery = path.querySelector<HTMLElement>(".rm-adventure-scenery");
  const ratio = Number(getComputedStyle(path).getPropertyValue("--scene-ratio")) || 3;
  const tiles = terrainTiles(path.clientHeight, path.clientWidth, ratio);
  if (!scenery || scenery.childElementCount === tiles.length) return;
  scenery.replaceChildren(
    ...tiles.map((tile) => {
      const span = document.createElement("span");
      span.className = "rm-terrain-tile";
      span.style.setProperty("--tile-index", String(tile.index));
      return span;
    }),
  );
}

/**
 * Places the companion of one part in the clearing beside the nearby lessons: the spot
 * that covers the fewest coins and the least of the art, on the companion's own side.
 */
export function placeCompanion(path: HTMLElement): void {
  fillScenery(path);
  const mascot = path.querySelector<HTMLElement>(".rm-mascot");
  if (!mascot) return;
  const bounds = path.getBoundingClientRect();
  const size = mascot.getBoundingClientRect().width;
  const bubbleWidth = Math.min(bounds.width <= 400 ? 112 : 180, size + 30);
  const footprint = Math.max(size, bubbleWidth);
  const nodes = [...path.querySelectorAll<HTMLElement>(".node-coin")].map((node) => {
    const r = node.getBoundingClientRect();
    return { left: r.left - bounds.left - 10, right: r.right - bounds.left + 10, top: r.top - bounds.top - 32, bottom: r.bottom - bounds.top + 12 };
  });
  const middle = bounds.height / 2;
  let best: { x: number; y: number; score: number } | null = null;
  const reach = Math.max(220, size);
  const start = Math.max(64 + size / 2, middle - reach);
  const end = Math.min(bounds.height - size / 2 - 8, middle + reach);
  const preferredLeft = mascot.classList.contains("rm-mascot-left");
  for (let y = start; y <= end; y += 8) {
    for (let x = footprint / 2 + 12; x <= bounds.width - footprint / 2 - 12; x += 8) {
      const box = { left: x - footprint / 2, right: x + footprint / 2, top: y - size / 2 - 60, bottom: y + size / 2 + 6 };
      const overlap = nodes.reduce(
        (sum, n) => sum + Math.max(0, Math.min(box.right, n.right) - Math.max(box.left, n.left)) * Math.max(0, Math.min(box.bottom, n.bottom) - Math.max(box.top, n.top)),
        0,
      );
      const wrongSide = preferredLeft ? x > bounds.width / 2 : x < bounds.width / 2;
      const artOverlap = nodes.reduce(
        (sum, n) =>
          sum +
          Math.max(0, Math.min(x + size / 2, n.right) - Math.max(x - size / 2, n.left)) *
            Math.max(0, Math.min(y + size / 2, n.bottom) - Math.max(y - size / 2, n.top + 32)),
        0,
      );
      const score = artOverlap * 1000000 + overlap * 10000 + Math.abs(x - bounds.width / 2) + Math.abs(y - middle) * 0.45 + (wrongSide ? 24 : 0);
      if (!best || score < best.score) best = { x, y, score };
    }
  }
  if (!best) return;
  mascot.style.left = `${best.x - size / 2}px`;
  mascot.style.right = "auto";
  mascot.style.top = `${best.y}px`;
  mascot.style.setProperty("--companion-bubble-width", `${bubbleWidth}px`);
}

/**
 * Opens the lesson card under or beside its coin, inside the part's box: the right
 * side first, then the left, and floating over the page when neither fits. It never
 * changes the trail.
 */
export function placeLessonCard(box: HTMLElement, coin: HTMLElement, card: HTMLElement): void {
  const node = coin.closest<HTMLElement>(".lesson-node");
  if (!node) return;
  const points = [...box.querySelectorAll<HTMLElement>(".lesson-node")];
  const rightEdge = Math.max(...points.map((item) => item.offsetLeft)) + 60;
  const leftEdge = Math.min(...points.map((item) => item.offsetLeft)) - 60;
  const bounds = box.getBoundingClientRect();
  const obstacles = [...box.querySelectorAll<HTMLElement>(".rm-mascot, .rm-bubble, .node-coin")];
  let placed = false;
  for (const side of ["right", "left"] as const) {
    const space = side === "right" ? box.clientWidth - rightEdge - 12 : leftEdge - 12;
    if (space < 230) continue;
    const width = Math.min(270, space);
    card.style.width = `${width}px`;
    const left = side === "right" ? rightEdge : leftEdge - width;
    const top = Math.max(8, Math.min(node.offsetTop - card.offsetHeight / 2, box.clientHeight - card.offsetHeight - 12));
    const rect = { left: bounds.left + left, right: bounds.left + left + width, top: bounds.top + top, bottom: bounds.top + top + card.offsetHeight };
    const collides = obstacles.some((item) => {
      const r = item.getBoundingClientRect();
      return rect.left < r.right + 12 && rect.right > r.left - 12 && rect.top < r.bottom + 12 && rect.bottom > r.top - 12;
    });
    if (collides || card.offsetHeight > box.clientHeight - 20) continue;
    card.style.left = `${left}px`;
    card.style.top = `${top}px`;
    card.classList.add("rm-node-card-side");
    placed = true;
    break;
  }
  if (!placed) {
    const width = Math.min(270, box.clientWidth - 24);
    card.style.width = `${width}px`;
    card.style.left = `${Math.max(12, Math.min(box.clientWidth - width - 12, node.offsetLeft - width / 2))}px`;
    const below = node.offsetTop + coin.offsetHeight / 2 + 20;
    const top = below + card.offsetHeight <= box.clientHeight ? below : Math.max(8, node.offsetTop - coin.offsetHeight / 2 - card.offsetHeight - 20);
    card.style.top = `${top}px`;
    card.classList.add("rm-node-card-floating");
  }
}

/** A companion hops and says its tip for a moment when clicked (decoration only). */
export function hop(mascot: HTMLElement): void {
  mascot.classList.remove("is-hopping");
  void mascot.offsetWidth;
  mascot.classList.add("is-hopping", "is-saying");
  window.setTimeout(() => mascot.classList.remove("is-saying"), 3000);
}
