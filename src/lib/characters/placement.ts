/**
 * Where the cartoon teacher stands and what it points at. Pure functions: no DOM, no timers, so
 * every rule here is unit tested. The teacher actor measures the real board and passes in boxes.
 */
export interface Box { left: number; top: number; right: number; bottom: number }

export const width = (b: Box) => b.right - b.left;
export const height = (b: Box) => b.bottom - b.top;
export const centre = (b: Box) => ({ x: (b.left + b.right) / 2, y: (b.top + b.bottom) / 2 });

export function union(boxes: Box[]): Box | null {
  if (!boxes.length) return null;
  return {
    left: Math.min(...boxes.map((b) => b.left)), top: Math.min(...boxes.map((b) => b.top)),
    right: Math.max(...boxes.map((b) => b.right)), bottom: Math.max(...boxes.map((b) => b.bottom)),
  };
}

export function overlapArea(a: Box, b: Box): number {
  const w = Math.min(a.right, b.right) - Math.max(a.left, b.left);
  const h = Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top);
  return w > 0 && h > 0 ? w * h : 0;
}

// ---------------------------------------------------------------- spoken numbers

const WORDS = ['zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve', 'thirteen', 'fourteen', 'fifteen', 'sixteen', 'seventeen', 'eighteen', 'nineteen', 'twenty'];

/** A word the voice just said, as a number: "Three", "3". Null for anything else. */
export function spokenNumber(word: string | undefined): number | null {
  const w = (word ?? '').toLowerCase().replace(/[^a-z0-9]/g, '');
  if (/^\d{1,2}$/.test(w)) return Number(w);
  const at = WORDS.indexOf(w);
  return at >= 0 ? at : null;
}

/**
 * The numbers a sentence counts through, in the order they are said: "One, two, three, four. Four
 * apples." gives [1, 2, 3, 4]. It must climb by one at least three numbers long to count as a count,
 * so "Four apples." and "3 + 1 = 4" are not counts. Only the first climbing run is used.
 */
export function countedNumbers(say: string): number[] {
  const tokens = (say.toLowerCase().match(/\b(?:\d{1,2}|[a-z]+)\b/g) ?? []).map((w) => spokenNumber(w));
  let run: number[] = [];
  for (const n of tokens) {
    if (n !== null && run.length && n === run[run.length - 1]! + 1) run.push(n);
    else {
      if (run.length >= 3) return run;
      run = n === null ? [] : [n];
    }
  }
  return run.length >= 3 ? run : [];
}

/** Which of the step's targets a spoken number means, by each target's own number; null when none. */
export function targetForNumber(numbers: (number | null)[], spoken: number | null): number | null {
  if (spoken === null) return null;
  const at = numbers.indexOf(spoken);
  return at >= 0 ? at : null;
}

/**
 * The next target when the voice has said a number. The count starts only when the first counted
 * number is said (so the "4" in "We have 4 apples" does not point at the fourth one) and then
 * only ever moves forward.
 */
export function advance(current: number, wanted: number | null): number {
  if (wanted === null) return current;
  if (current < 0) return wanted === 0 ? 0 : current;
  return wanted > current ? wanted : current;
}

// ---------------------------------------------------------------- standing place

export type Side = 'left' | 'right' | 'above' | 'below' | 'rest';

export interface Placement {
  /** Top-left of the figure's box, in the same coordinates as the boxes given. */
  left: number;
  top: number;
  /** The figure's height and width after any shrinking. */
  h: number;
  w: number;
  side: Side;
  /** Which way the teacher faces: towards the target. */
  facing: 'left' | 'right';
  /** Share of the figure that still covers lesson content (0 = none). */
  covered: number;
}

interface Input {
  /** What is being taught now; null when the teacher has nothing to stand beside. */
  target: Box | null;
  /** Everything on the board that must stay readable, not including the target itself. */
  obstacles: Box[];
  bounds: Box;
  /** The figure's biggest height; it is shrunk in steps when the board is crowded. */
  h: number;
  /** Shoulder height as a share of the figure's height (the pointing arm's pivot). */
  shoulder?: number;
  gap?: number;
}

const ASPECT = 2 / 3;
const SCALES = [1, 0.85, 0.7, 0.58];

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));

/**
 * How much lesson the figure would hide: its share of the figure's own area, and (more strongly)
 * how much of each small thing it would hide. Covering half a tick mark or a label is bad even
 * though it is a tiny part of the figure.
 */
function covered(box: Box, obstacles: Box[]): number {
  const area = width(box) * height(box);
  if (area <= 0) return 0;
  let share = 0;
  let hidden = 0;
  for (const o of obstacles) {
    const hit = overlapArea(box, o);
    if (!hit) continue;
    share += hit / area;
    const own = width(o) * height(o);
    // Only small things (marks, labels, words) count by how much of them is hidden; a whole drawing's empty margin does not.
    if (own > 0 && own < 9000) hidden += hit / own;
  }
  return Math.min(1, share + hidden * 0.6);
}

/**
 * The nearest spot beside the target that does not cover the lesson. It tries the right, left, below
 * and above of the target at full size, then smaller, and keeps the first position that covers
 * almost nothing; if the board is too crowded it keeps the least covering one. With no target the
 * teacher rests in the emptiest bottom corner.
 */
export function choosePlacement({ target, obstacles, bounds, h: fullHeight, shoulder = 0.57, gap = 8 }: Input): Placement {
  let best: Placement | null = null;
  let bestCost = Infinity;
  const consider = (p: Placement, penalty: number) => {
    const cost = p.covered * 1000 + penalty;
    if (cost < bestCost) { bestCost = cost; best = { ...p }; }
  };
  for (const scale of SCALES) {
    const h = Math.round(fullHeight * scale);
    const w = Math.round(h * ASPECT);
    const place = (left: number, top: number, side: Side, facing: 'left' | 'right'): Placement => {
      const l = clamp(left, bounds.left, Math.max(bounds.left, bounds.right - w));
      const t = clamp(top, bounds.top, Math.max(bounds.top, bounds.bottom - h));
      return { left: l, top: t, h, w, side, facing, covered: 0 };
    };
    const candidates: Placement[] = [];
    if (target) {
      const c = centre(target);
      const shoulderTop = c.y - h * shoulder;
      candidates.push(place(target.left - gap - w, shoulderTop, 'left', 'right'));
      candidates.push(place(target.right + gap, shoulderTop, 'right', 'left'));
      candidates.push(place(c.x - w / 2, target.bottom + gap, 'below', c.x >= (bounds.left + bounds.right) / 2 ? 'left' : 'right'));
      candidates.push(place(c.x - w / 2, target.top - gap - h, 'above', c.x >= (bounds.left + bounds.right) / 2 ? 'left' : 'right'));
    }
    candidates.push(place(bounds.left + gap, bounds.bottom - h - gap, 'rest', 'right'));
    candidates.push(place(bounds.right - w - gap, bounds.bottom - h - gap, 'rest', 'left'));
    for (const cand of candidates) {
      const box: Box = { left: cand.left, top: cand.top, right: cand.left + cand.w, bottom: cand.top + cand.h };
      // The figure must never sit on the thing it is teaching.
      const onTarget = target ? overlapArea(box, target) / Math.max(1, width(target) * height(target)) : 0;
      cand.covered = Math.min(1, covered(box, obstacles) + onTarget * 2);
      const distance = target ? Math.hypot(centre(box).x - centre(target).x, centre(box).y - centre(target).y) : 0;
      // A smaller figure is a small cost; a far one a bit more; resting corners are the last resort beside a target.
      consider(cand, (1 - scale) * 60 + distance * 0.04 + (cand.side === 'rest' && target ? 25 : 0) + (cand.side === 'above' ? 4 : 0));
    }
    const chosen = best as Placement | null;
    if (chosen && chosen.covered < 0.03 && !(chosen.side === 'rest' && target)) break;
  }
  return best as unknown as Placement;
}

/**
 * The angle, in degrees, of the pointing arm for CharacterFigure: from the shoulder to the target,
 * measured in the figure's own (possibly mirrored) frame.
 */
export function pointAngle(shoulder: { x: number; y: number }, target: { x: number; y: number }, facing: 'left' | 'right'): number {
  const dx = facing === 'left' ? -(target.x - shoulder.x) : target.x - shoulder.x;
  return (Math.atan2(target.y - shoulder.y, dx) * 180) / Math.PI;
}
