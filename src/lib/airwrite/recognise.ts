/**
 * Reads numbers and sums written with a finger, on the device, from the pen strokes themselves.
 * Nothing is sent anywhere. It knows digits and + - × ÷ =; anything it is unsure of comes back
 * as "?" for the student to correct, never as a guess.
 */
export interface Dot { x: number; y: number }
export type Stroke = Dot[];
/** One written row. The box is [x, y, width, height] in the same units as the strokes. */
export interface InkLine { text: string; confidence: number; box: [number, number, number, number] }

interface Box { x0: number; y0: number; x1: number; y1: number }
function boxOf(strokes: Stroke[]): Box {
  const all = strokes.flat();
  return { x0: Math.min(...all.map((p) => p.x)), y0: Math.min(...all.map((p) => p.y)), x1: Math.max(...all.map((p) => p.x)), y1: Math.max(...all.map((p) => p.y)) };
}
const wide = (b: Box) => b.x1 - b.x0;
const high = (b: Box) => b.y1 - b.y0;
const length = (s: Stroke) => s.reduce((sum, p, i) => (i ? sum + Math.hypot(p.x - s[i - 1].x, p.y - s[i - 1].y) : 0), 0);

type P = [number, number];
const arc = (cx: number, cy: number, rx: number, ry: number, from: number, sweep: number): P[] =>
  Array.from({ length: 13 }, (_, i) => { const a = ((from + (sweep * i) / 12) * Math.PI) / 180; return [cx + rx * Math.cos(a), cy + ry * Math.sin(a)] as P; });

/** The common ways each character is written. Units are free; only the shape is compared. */
const SHAPES: [string, P[][]][] = [
  ['0', [arc(0.33, 0.5, 0.33, 0.5, -90, 360)]],
  ['1', [[[0.1, 0.22], [0.35, 0], [0.35, 1]]]],
  ['2', [[...arc(0.33, 0.27, 0.31, 0.27, 180, 210), [0, 1], [0.66, 1]]]],
  ['3', [[...arc(0.3, 0.25, 0.3, 0.25, 210, 240), ...arc(0.3, 0.74, 0.33, 0.26, 270, 240)]]],
  // A three with a pointed waist, and one drawn with a short waist that stays on the right.
  ['3', [[[0.05, 0.1], [0.35, 0], [0.62, 0.2], [0.45, 0.42], [0.22, 0.49], [0.47, 0.56], [0.64, 0.77], [0.4, 0.99], [0.02, 0.9]]]],
  ['3', [[...arc(0.3, 0.25, 0.3, 0.25, 200, 250), ...arc(0.3, 0.75, 0.32, 0.25, 270, 250)]]],
  ['4', [[[0.5, 0], [0, 0.66], [0.68, 0.66]], [[0.5, 0.3], [0.5, 1]]]],
  ['4', [[[0.52, 1], [0.52, 0], [0, 0.66], [0.68, 0.66]]]],
  ['4', [[[0.12, 0], [0, 0.6], [0.66, 0.6]], [[0.5, 0.2], [0.5, 1]]]],
  ['5', [[[0.6, 0], [0.08, 0], [0.04, 0.46], ...arc(0.3, 0.69, 0.33, 0.31, 250, 260)]]],
  ['6', [[[0.55, 0], [0.22, 0.22], [0.03, 0.6], ...arc(0.32, 0.72, 0.3, 0.28, 180, -360)]]],
  ['7', [[[0, 0], [0.64, 0], [0.22, 1]]]],
  ['7', [[[0, 0], [0.64, 0], [0.22, 1]], [[0.14, 0.52], [0.56, 0.52]]]],
  ['8', [[...arc(0.33, 0.25, 0.27, 0.25, 90, 360), ...arc(0.33, 0.75, 0.31, 0.25, -90, 360)]]],
  ['9', [[...arc(0.32, 0.27, 0.3, 0.27, 0, 360), [0.62, 0.27], [0.56, 1]]]],
  ['9', [[...arc(0.32, 0.27, 0.3, 0.27, 0, 360), [0.62, 0.3], [0.6, 0.78], ...arc(0.33, 0.76, 0.27, 0.24, 0, 140)]]],
  ['+', [[[0, 0.5], [1, 0.5]], [[0.5, 0], [0.5, 1]]]],
  ['×', [[[0, 0], [1, 1]], [[1, 0], [0, 1]]]],
];

const GRID = 5;
const WAYS = 4;
/**
 * What a shape looks like, whatever its size or thinness: how much line runs in each of four
 * directions in each part of a 5 by 5 square. Which end it was started from does not matter.
 */
function picture(strokes: Stroke[]): number[] {
  const box = boxOf(strokes);
  // Each way is stretched to the same size, so broad and thin writing match; a very narrow shape is not blown up.
  const longer = Math.max(wide(box), high(box)) || 1;
  const sx = Math.max(wide(box), longer * 0.3), sy = Math.max(high(box), longer * 0.3);
  const at = (p: Dot) => ({ x: (p.x - (box.x0 + box.x1) / 2) / sx + 0.5, y: (p.y - (box.y0 + box.y1) / 2) / sy + 0.5 });
  const out = new Array<number>(GRID * GRID * WAYS).fill(0);
  /** Shares an amount between the two nearest of `count` places, so a small shift changes little. */
  const share = (v: number, count: number): [number, number][] => { const low = Math.floor(v), f = v - low; return [[Math.min(count - 1, Math.max(0, low)), 1 - f], [Math.min(count - 1, Math.max(0, low + 1)), f]]; };
  for (const s of strokes) {
    for (let i = 1; i < s.length; i++) {
      const a = at(s[i - 1]), b = at(s[i]);
      const dx = b.x - a.x, dy = b.y - a.y, run = Math.hypot(dx, dy);
      const way = (((Math.atan2(dy, dx) / Math.PI) * WAYS) % WAYS + WAYS) % WAYS;
      const low = Math.floor(way), f = way - low;
      const pieces = Math.ceil(run / 0.04);
      for (let k = 0; k < pieces; k++) {
        const x = a.x + (dx * (k + 0.5)) / pieces, y = a.y + (dy * (k + 0.5)) / pieces;
        for (const [cx, wx] of share(x * (GRID - 1), GRID)) for (const [cy, wy] of share(y * (GRID - 1), GRID)) for (const [d, wd] of [[low % WAYS, 1 - f], [(low + 1) % WAYS, f]]) {
          out[(cy * GRID + cx) * WAYS + d] += (run / pieces) * wx * wy * wd;
        }
      }
    }
  }
  const norm = Math.hypot(...out) || 1;
  return out.map((v) => v / norm);
}
const unlike = (a: number[], b: number[]) => Math.hypot(...a.map((v, i) => v - b[i]));

const TEMPLATES = SHAPES.map(([name, strokes]) => ({ name, picture: picture(strokes.map((s) => s.map(([x, y]) => ({ x, y })))) }));
/** Further than this from every shape is not a character. */
const TOO_FAR = 0.8;

/** An eight has line down its left side both above and below the middle; a three has none there. */
function closedOnTheLeft(strokes: Stroke[]): boolean {
  const box = boxOf(strokes);
  const has = (from: number, to: number) => strokes.some((s) => s.some((p) => { const y = (p.y - box.y0) / (high(box) || 1); return y > from && y < to && (p.x - box.x0) / (wide(box) || 1) < 0.38; }));
  return has(0.18, 0.36) && has(0.64, 0.82);
}

/** `tall` is the usual height of a digit in this row. */
function character(strokes: Stroke[], tall: number): { text: string; confidence: number } {
  const box = boxOf(strokes);
  if (wide(box) < tall * 0.16 && high(box) < tall * 0.16) return { text: '.', confidence: 0.7 };
  const long = strokes.filter((s) => { const b = boxOf([s]); return Math.max(wide(b), high(b)) >= tall * 0.16; });
  const flat = long.every((s) => { const b = boxOf([s]); return high(b) < wide(b) * 0.35; });
  if (flat && long.length === 2 && strokes.length === 2) return { text: '=', confidence: 0.95 };
  if (flat && long.length === 1) return { text: strokes.length >= 3 ? '÷' : '-', confidence: 0.95 };
  // A single straight line standing up, however much it leans, is a one.
  if (strokes.length === 1) {
    const s = strokes[0], rise = Math.abs(s[s.length - 1].y - s[0].y), run = Math.abs(s[s.length - 1].x - s[0].x);
    if (rise > run * 2.2 && length(s) < Math.hypot(rise, run) * 1.15) return { text: '1', confidence: 0.95 };
  }
  const written = picture(strokes);
  let best = Infinity, name = '?';
  for (const t of TEMPLATES) {
    const d = unlike(written, t.picture);
    if (d < best) { best = d; name = t.name; }
  }
  if (name === '3' || name === '8') name = closedOnTheLeft(strokes) ? '8' : '3';
  return best > TOO_FAR ? { text: '?', confidence: 0.2 } : { text: name, confidence: Math.min(0.95, 1 - best * 0.6) };
}

/** Strokes that sit above one another belong to one character; strokes side by side do not. */
function characters(strokes: Stroke[]): Stroke[][] {
  const groups: { strokes: Stroke[]; box: Box }[] = [];
  for (const stroke of [...strokes].sort((a, b) => boxOf([a]).x0 - boxOf([b]).x0)) {
    const box = boxOf([stroke]);
    const last = groups.at(-1);
    const shared = last ? Math.min(last.box.x1, box.x1) - Math.max(last.box.x0, box.x0) : -1;
    const narrower = last ? Math.min(wide(last.box), wide(box)) : 0;
    if (last && shared > 0 && shared >= narrower * 0.4) { last.strokes.push(stroke); last.box = boxOf(last.strokes); }
    else groups.push({ strokes: [stroke], box });
  }
  return groups.map((g) => g.strokes);
}

/** Rows are found from the tall strokes; bars and dots then join the row they are nearest to. */
function rows(strokes: Stroke[]): Stroke[][] {
  const tallest = Math.max(...strokes.map((s) => high(boxOf([s]))));
  const isTall = (s: Stroke) => high(boxOf([s])) >= tallest * 0.45;
  const found: { strokes: Stroke[]; y0: number; y1: number }[] = [];
  for (const s of strokes.filter(isTall).sort((a, b) => boxOf([a]).y0 - boxOf([b]).y0)) {
    const b = boxOf([s]);
    const row = found.find((r) => Math.min(r.y1, b.y1) - Math.max(r.y0, b.y0) > Math.min(r.y1 - r.y0, high(b)) * 0.35);
    if (row) { row.strokes.push(s); row.y0 = Math.min(row.y0, b.y0); row.y1 = Math.max(row.y1, b.y1); }
    else found.push({ strokes: [s], y0: b.y0, y1: b.y1 });
  }
  for (const s of strokes.filter((x) => !isTall(x))) {
    const b = boxOf([s]);
    const middle = (b.y0 + b.y1) / 2;
    const distance = (r: { y0: number; y1: number }) => Math.abs((r.y0 + r.y1) / 2 - middle);
    const row = [...found].sort((a, c) => distance(a) - distance(c))[0];
    if (row && distance(row) < tallest) row.strokes.push(s);
    else found.push({ strokes: [s], y0: b.y0, y1: b.y1 });
  }
  return found.sort((a, b) => a.y0 - b.y0).map((r) => r.strokes);
}

export function recognise(strokes: Stroke[]): InkLine[] {
  // A tap leaves a point or two; unless it sits with other writing it means nothing.
  const written = strokes.filter((s) => s.length > 1);
  if (!written.length) return [];
  return rows(written).map((row) => {
    const rowBox = boxOf(row);
    const tall = high(rowBox) > wide(rowBox) * 0.12 ? high(rowBox) : wide(rowBox);
    const found = characters(row).map((c) => character(c, tall));
    const text = found.map((f) => f.text).join('').replace(/([+\-×÷=])/g, ' $1 ').replace(/\s+/g, ' ').trim();
    return { text, confidence: Math.min(...found.map((f) => f.confidence)), box: [rowBox.x0, rowBox.y0, wide(rowBox), high(rowBox)] };
  });
}
