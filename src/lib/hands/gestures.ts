/**
 * What a hand means. Pure arithmetic on the 21 points a hand tracker gives, so it can be tested
 * without a camera. Points are as the camera sees them: x and y from 0 to 1, not mirrored.
 */
export interface Point { x: number; y: number; z?: number }
/** `world` is the same hand in metres, when the tracker gives it: it does not shrink as the hand turns. */
export type Hand = Point[] & { world?: Point[] };

const WRIST = 0, THUMB_TIP = 4, INDEX_KNUCKLE = 5, INDEX_TIP = 8, MIDDLE_KNUCKLE = 9;
/** Camera pictures are usually wider than tall (4:3), but a phone held upright gives a tall one. */
let aspect = 4 / 3;
export const setAspect = (next: number) => { if (next > 0.3 && next < 3) aspect = next; };
export const gap = (a: Point, b: Point) => Math.hypot((a.x - b.x) * aspect, a.y - b.y);
const size = (hand: Hand) => gap(hand[WRIST], hand[MIDDLE_KNUCKLE]) || 1e-6;
const deep = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.y - b.y, (a.z ?? 0) - (b.z ?? 0));

/** Thumb tip to index tip, measured against the size of the hand so distance from the camera does not matter. */
export function pinchRatio(hand: Hand): number {
  const flat = gap(hand[THUMB_TIP], hand[INDEX_TIP]) / size(hand);
  const w = hand.world;
  return w ? (flat + deep(w[THUMB_TIP], w[INDEX_TIP]) / (deep(w[WRIST], w[MIDDLE_KNUCKLE]) || 1e-6)) / 2 : flat;
}
/** Closer than this starts a pinch; it has to open wider than PINCH_OFF to end it. */
export const PINCH_ON = 0.42, PINCH_OFF = 0.6;

/** A fingertip folded back to no further from the wrist than its middle joint. */
const folded = (hand: Hand, tip: number, joint: number) => gap(hand[tip], hand[WRIST]) < gap(hand[joint], hand[WRIST]) * 1.05;
export const isFist = (hand: Hand) => [[8, 6], [12, 10], [16, 14], [20, 18]].every(([tip, joint]) => folded(hand, tip, joint));
/** One finger up and the others folded: how a child "writes with a finger". */
export const isPointing = (hand: Hand) => !folded(hand, 8, 6) && [[12, 10], [16, 14], [20, 18]].every(([tip, joint]) => folded(hand, tip, joint));

const clamp = (n: number) => Math.min(1, Math.max(0, n));
/**
 * The small part of the picture that covers the whole screen, so a little movement of the hand
 * goes a long way and the hand never has to near the edge of the picture.
 */
const REACH = { left: 0.31, width: 0.38, top: 0.4, height: 0.34 };
/** A camera point to a screen point (0 to 1), mirrored like a looking glass. */
export const toScreen = (p: Point) => ({ x: clamp((1 - p.x - REACH.left) / REACH.width), y: clamp((p.y - REACH.top) / REACH.height) });

/** The One Euro filter: steady when the hand is still, quick when it moves. */
class Smooth {
  private value: number | null = null;
  private speed = 0;
  private at = 0;
  /** `floor` is how steady a still hand is held, `quick` how fast it gives way to a moving one. */
  constructor(private floor: number, private quick: number) {}
  next(v: number, t: number): number {
    if (this.value === null) { this.value = v; this.at = t; return v; }
    const dt = Math.max(0.001, (t - this.at) / 1000);
    const alpha = (cutoff: number) => 1 / (1 + 1 / (2 * Math.PI * cutoff * dt));
    this.speed += alpha(1.5) * ((v - this.value) / dt - this.speed);
    this.value += alpha(this.floor + this.quick * Math.abs(this.speed)) * (v - this.value);
    this.at = t;
    return this.value;
  }
  reset() { this.value = null; this.speed = 0; }
}

export type PointerEventKind =
  | { type: 'click'; x: number; y: number }
  | { type: 'scroll'; x: number; y: number; dx: number; dy: number };
/**
 * `drawing` is true while the hand is writing (pinched, or one finger up), and `pen` is where it is
 * then. `edge` means the hand is about to leave the camera's picture.
 */
export interface PointerState { visible: boolean; pinching: boolean; drawing: boolean; edge: boolean; x: number; y: number; pen: { x: number; y: number }; events: PointerEventKind[] }

/** Screen movement, as a part of the screen, that turns a pinch into a drag, and how long it must have been held. */
const DRAG = 0.13, DRAG_AFTER = 250;
/** How far, as a part of the screen, the hand must move before a resting pointer follows. */
const STILL_WITHIN = 0.005;
/** A hand lost for less than this is a blur in the picture, not a hand taken away. */
const PATIENCE = 600;
/** Fingers moving together nudge the hand, so the aim is taken from just before they did. */
const BEFORE = 120;

/** One hand used as a mouse: point to move, pinch to click, pinch and pull to scroll. */
export class PointerMachine {
  private sx = new Smooth(1, 12);
  private sy = new Smooth(1, 12);
  // Writing shows every shake, so the pen is held much steadier than the pointer.
  private px = new Smooth(0.7, 2.5);
  private py = new Smooth(0.7, 2.5);
  private pinching = false;
  private seen = 0;
  private position = { x: 0.5, y: 0.5 };
  private trail: { x: number; y: number; at: number; open: boolean }[] = [];
  private start: { x: number; y: number; hand: { x: number; y: number }; at: number; dragged: boolean } | null = null;
  private lastSeen = -Infinity;
  private drawing = false;
  private idle = 0;
  private pen = { x: 0.5, y: 0.5 };

  update(hand: Hand | null, t: number): PointerState {
    const events: PointerEventKind[] = [];
    if (!hand) {
      const visible = t - this.lastSeen <= PATIENCE;
      if (!visible) this.reset();
      return { visible, pinching: this.pinching, drawing: this.drawing, edge: false, ...this.position, pen: this.pen, events };
    }
    if (t - this.lastSeen > PATIENCE) this.reset();
    this.lastSeen = t;
    const ratio = pinchRatio(hand);
    const want = this.pinching ? ratio < PINCH_OFF : ratio < PINCH_ON;
    this.seen = want === this.pinching ? 0 : this.seen + 1;
    // The knuckle, not the fingertip: it stays put while the finger bends to meet the thumb.
    const at = toScreen(hand[INDEX_KNUCKLE]);
    const smooth = { x: this.sx.next(at.x, t), y: this.sy.next(at.y, t) };
    // Two looks in a row, so one misread picture does nothing.
    if (want !== this.pinching && this.seen >= 2) {
      this.pinching = want;
      this.seen = 0;
      if (want) {
        const aim = [...this.trail].reverse().find((p) => p.open && t - p.at >= BEFORE) ?? this.trail.find((p) => p.open) ?? smooth;
        this.position = { x: aim.x, y: aim.y };
        this.start = { ...this.position, hand: smooth, at: t, dragged: false };
      } else {
        if (this.start && !this.start.dragged) events.push({ type: 'click', x: this.start.x, y: this.start.y });
        this.start = null;
      }
    }
    // Shaking smaller than this does not move a resting pointer.
    const still = (to: { x: number; y: number }) => (Math.hypot(to.x - this.position.x, to.y - this.position.y) < STILL_WITHIN ? this.position : to);
    if (this.pinching && this.start) {
      const next = { x: clamp(this.start.x + smooth.x - this.start.hand.x), y: clamp(this.start.y + smooth.y - this.start.hand.y) };
      if (t - this.start.at > DRAG_AFTER && Math.hypot(next.x - this.start.x, next.y - this.start.y) > DRAG) this.start.dragged = true;
      if (this.start.dragged) {
        events.push({ type: 'scroll', x: this.start.x, y: this.start.y, dx: next.x - this.position.x, dy: next.y - this.position.y });
        this.position = next;
      }
    } else if (!want) this.position = still(smooth);
    this.trail.push({ ...smooth, at: t, open: ratio > PINCH_OFF });
    if (this.trail.length > 12) this.trail.shift();

    // Writing starts at once and stops only after two looks, so one misread does not break a line.
    const writing = this.pinching || isPointing(hand);
    this.idle = writing ? 0 : this.idle + 1;
    this.drawing = writing || (this.drawing && this.idle < 2);
    const k = hand[INDEX_KNUCKLE];
    const edge = k.x < 0.08 || k.x > 0.92 || k.y < 0.08 || k.y > 0.92;
    // The pen follows even when a pinch has not moved far enough to be a drag. A new line starts
    // under the pointer, not where the last one was left.
    if (!this.drawing) { this.px.reset(); this.py.reset(); }
    this.pen = this.drawing ? { x: this.px.next(at.x, t), y: this.py.next(at.y, t) } : smooth;
    return { visible: true, pinching: this.pinching, drawing: this.drawing, edge, ...this.position, pen: this.pen, events };
  }

  reset() {
    this.pinching = false; this.drawing = false; this.seen = 0; this.idle = 0; this.start = null; this.trail = [];
    this.sx.reset(); this.sy.reset(); this.px.reset(); this.py.reset();
  }
}

export interface Change { yaw: number; pitch: number; zoom: number; panX: number; panY: number }
const STILL: Change = { yaw: 0, pitch: 0, zoom: 1, panX: 0, panY: 0 };
const mirrored = (p: Point) => ({ x: (1 - p.x) * aspect, y: p.y });
const pinchPoint = (h: Hand) => ({ x: (h[THUMB_TIP].x + h[INDEX_TIP].x) / 2, y: (h[THUMB_TIP].y + h[INDEX_TIP].y) / 2 });

/**
 * Holding a 3D picture: one pinched hand turns it, two pinched hands zoom and move it,
 * one closed fist moves it. Open hands do nothing, so it can be let go.
 */
export class Manipulator {
  private mode = '';
  private last: { at: { x: number; y: number }; spread: number } | null = null;
  private held = new Set<number>();

  update(hands: Hand[]): Change {
    const pinched = hands.filter((h, i) => pinchRatio(h) < (this.held.has(i) ? PINCH_OFF : PINCH_ON));
    this.held = new Set(hands.flatMap((h, i) => (pinched.includes(h) ? [i] : [])));
    let mode = '', at = { x: 0, y: 0 }, spread = 0;
    if (pinched.length >= 2) {
      const [a, b] = pinched.map((h) => mirrored(pinchPoint(h)));
      mode = 'two'; at = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }; spread = Math.hypot(a.x - b.x, a.y - b.y);
    } else if (pinched.length === 1) {
      mode = 'turn'; at = mirrored(pinchPoint(pinched[0]));
    } else {
      const fist = hands.find(isFist);
      if (fist) { mode = 'move'; at = mirrored(fist[MIDDLE_KNUCKLE]); }
    }
    const before = mode === this.mode ? this.last : null;
    this.mode = mode;
    this.last = mode ? { at, spread } : null;
    if (!before) return { ...STILL };
    const dx = at.x - before.at.x, dy = at.y - before.at.y;
    if (mode === 'turn') return { ...STILL, yaw: dx * 6, pitch: dy * 6 };
    if (mode === 'move') return { ...STILL, panX: dx * 1.6, panY: dy * 1.6 };
    return { ...STILL, zoom: before.spread > 0.02 && spread > 0.02 ? spread / before.spread : 1, panX: dx * 1.6, panY: dy * 1.6 };
  }
}
