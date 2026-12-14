/**
 * Which button the hand means. A hand cannot aim like a mouse, so the pointer takes hold of the
 * nearest thing that can be pressed, and keeps it until the pointer is clearly somewhere else.
 */
export const CLICKABLE = 'button, a[href], summary, label, input, select, textarea, [role="button"], [role="radio"], [role="tab"], [role="checkbox"]';
/** Areas that read the hand themselves (the 3D pictures and the writing board). */
export const OWN = '[data-hand-own], [data-hand-draw]';

/** How far away a button may be and still be taken, and how far to wander before it is let go. */
const NEAR = [22, 44, 64];
const KEEP = 34;
const ROUND = [0, 45, 90, 135, 180, 225, 270, 315].map((d) => [Math.cos((d * Math.PI) / 180), Math.sin((d * Math.PI) / 180)]);

const usable = (element: Element | null | undefined): Element | null =>
  element && !(element as HTMLButtonElement).disabled && element.getAttribute('aria-disabled') !== 'true' ? element : null;
const at = (x: number, y: number) => {
  const under = document.elementFromPoint(x, y);
  return usable(under?.closest(CLICKABLE));
};

export function findTarget(x: number, y: number, held: Element | null): Element | null {
  const under = document.elementFromPoint(x, y);
  if (under?.closest(OWN)) return null;
  const direct = usable(under?.closest(CLICKABLE));
  if (direct) return direct;
  if (held?.isConnected && usable(held)) {
    const r = held.getBoundingClientRect();
    if (x > r.left - KEEP && x < r.right + KEEP && y > r.top - KEEP && y < r.bottom + KEEP && at(r.left + r.width / 2, r.top + r.height / 2) === held) return held;
  }
  for (const radius of NEAR) for (const [dx, dy] of ROUND) {
    const found = at(x + dx * radius, y + dy * radius);
    if (found) return found;
  }
  return null;
}

/** A place on the button, as near to where the hand pointed as possible, that a click can land on. */
export function spotOn(element: Element, x: number, y: number): { x: number; y: number } {
  const r = element.getBoundingClientRect();
  const within = (n: number, low: number, high: number) => Math.min(Math.max(n, low), Math.max(low, high));
  return { x: within(x, r.left + 2, r.right - 2), y: within(y, r.top + 2, r.bottom - 2) };
}

/** Holding still over these does nothing: they are too easy to regret. A pinch still works. */
export const mayDwell = (element: Element) => !element.closest('[data-no-dwell], .btn-danger, input, textarea, select, label');
