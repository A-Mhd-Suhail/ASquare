/**
 * Writing with a hand in the air shakes, and catches little hooks where the fingers close and open.
 * This evens a stroke out before it is shown and read. Mouse and finger writing is left as it is.
 */
import type { Stroke } from './recognise';

type Point = Stroke[number];

/** All in board units (the board is 900 by 520). */
const STEP = 12;
const HOOK = 45;

const length = (stroke: Stroke) => stroke.reduce((sum, p, i) => sum + (i ? Math.hypot(p.x - stroke[i - 1].x, p.y - stroke[i - 1].y) : 0), 0);

/** The same line as points an even distance apart, so a slow part weighs no more than a quick one. */
function even(stroke: Stroke): Stroke {
  const out = [stroke[0]];
  let from = stroke[0], left = STEP;
  for (let i = 1; i < stroke.length; i++) {
    const to = stroke[i];
    let span = Math.hypot(to.x - from.x, to.y - from.y);
    while (span >= left) {
      from = { x: from.x + ((to.x - from.x) * left) / span, y: from.y + ((to.y - from.y) * left) / span };
      out.push(from);
      span -= left;
      left = STEP;
    }
    left -= span;
    from = to;
  }
  if (left < STEP) out.push(from);
  return out;
}

function soften(stroke: Stroke): Stroke {
  return stroke.map((p, i) => {
    const reach = Math.min(2, i, stroke.length - 1 - i);
    const near = stroke.slice(i - reach, i + reach + 1);
    const mean = (pick: (q: Point) => number) => near.reduce((sum, q) => sum + pick(q), 0) / near.length;
    return reach ? { x: mean((q) => q.x), y: mean((q) => q.y) } : p;
  });
}

/** Cuts a short tail at the start that doubles back against the way the line then goes. */
function unhook(stroke: Stroke): Stroke {
  if (length(stroke) < HOOK * 3) return stroke;
  const heading = (a: Point, b: Point) => Math.atan2(b.y - a.y, b.x - a.x);
  const look = Math.ceil(HOOK / STEP);
  let cut = 0;
  for (let i = 1; i <= look && i + look < stroke.length; i++) {
    const turn = Math.abs(Math.atan2(Math.sin(heading(stroke[i], stroke[i + look]) - heading(stroke[0], stroke[i])), Math.cos(heading(stroke[i], stroke[i + look]) - heading(stroke[0], stroke[i]))));
    if (turn > 1.9) cut = i;
  }
  return stroke.slice(cut);
}

/** Drops wiggles smaller than `within` (Ramer, Douglas and Peucker), keeping the corners. */
function straighten(stroke: Stroke, within: number): Stroke {
  if (stroke.length < 3) return stroke;
  const [a, b] = [stroke[0], stroke[stroke.length - 1]];
  const span = Math.hypot(b.x - a.x, b.y - a.y);
  let far = 0, at = 0;
  for (let i = 1; i < stroke.length - 1; i++) {
    const p = stroke[i];
    // From the line between the ends, or from the start when the stroke comes back round to it.
    const off = span > 1 ? Math.abs((b.x - a.x) * (a.y - p.y) - (a.x - p.x) * (b.y - a.y)) / span : Math.hypot(p.x - a.x, p.y - a.y);
    if (off > far) { far = off; at = i; }
  }
  return far <= within ? [a, b] : [...straighten(stroke.slice(0, at + 1), within), ...straighten(stroke.slice(at), within).slice(1)];
}

export function tidy(stroke: Stroke): Stroke {
  if (stroke.length < 3 || length(stroke) < STEP * 2) return stroke;
  const smooth = soften(soften(even(stroke)));
  const trimmed = unhook([...unhook(smooth)].reverse()).reverse();
  // Bigger writing shakes by more, so what counts as a wiggle grows with it.
  const across = Math.max(...trimmed.map((p) => p.x)) - Math.min(...trimmed.map((p) => p.x));
  const down = Math.max(...trimmed.map((p) => p.y)) - Math.min(...trimmed.map((p) => p.y));
  return soften(even(straighten(trimmed, Math.min(16, Math.max(6, Math.max(across, down) * 0.06)))));
}
