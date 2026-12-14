/**
 * What a hand means. Pure arithmetic on the 21 points a hand tracker gives, so it can be tested
 * without a camera. Points are as the camera sees them: x and y from 0 to 1, not mirrored.
 */
export interface Point { x: number; y: number; z?: number }
export type Hand = Point[];

const WRIST = 0, THUMB_TIP = 4, INDEX_KNUCKLE = 5, INDEX_TIP = 8, MIDDLE_KNUCKLE = 9;
/** Camera pictures are wider than they are tall, so a step across counts for more than a step down. */
const ASPECT = 4 / 3;
export const gap = (a: Point, b: Point) => Math.hypot((a.x - b.x) * ASPECT, a.y - b.y);
const size = (hand: Hand) => gap(hand[WRIST], hand[MIDDLE_KNUCKLE]) || 1e-6;

/** Thumb tip to index tip, measured against the size of the hand so distance from the camera does not matter. */
export const pinchRatio = (hand: Hand) => gap(hand[THUMB_TIP], hand[INDEX_TIP]) / size(hand);
/** Closer than this starts a pinch; it has to open wider than PINCH_OFF to end it. */
export const PINCH_ON = 0.32, PINCH_OFF = 0.48;

export function isFist(hand: Hand): boolean {
  // All four fingertips are folded back to no further from the wrist than their middle joints.
  return [[8, 6], [12, 10], [16, 14], [20, 18]].every(([tip, joint]) => gap(hand[tip], hand[WRIST]) < gap(hand[joint], hand[WRIST]) * 1.05);
}

const clamp = (n: number) => Math.min(1, Math.max(0, n));
/** The part of the picture that covers the whole screen, so nobody has to reach to the corners. */
const REACH = { left: 0.2, width: 0.6, top: 0.18, height: 0.55 };
/** A camera point to a screen point (0 to 1), mirrored like a looking glass. */
export const toScreen = (p: Point) => ({ x: clamp((1 - p.x - REACH.left) / REACH.width), y: clamp((p.y - REACH.top) / REACH.height) });

/** The One Euro filter: steady when the hand is still, quick when it moves. */
class Smooth {
  private value: number | null = null;
  private speed = 0;
  private at = 0;
  next(v: number, t: number): number {
    if (this.value === null) { this.value = v; this.at = t; return v; }
    const dt = Math.max(0.001, (t - this.at) / 1000);
    const alpha = (cutoff: number) => 1 / (1 + 1 / (2 * Math.PI * cutoff * dt));
    this.speed += alpha(1) * ((v - this.value) / dt - this.speed);
    this.value += alpha(1.4 + 6 * Math.abs(this.speed)) * (v - this.value);
    this.at = t;
    return this.value;
  }
  reset() { this.value = null; this.speed = 0; }
}

export type PointerEventKind =
  | { type: 'click'; x: number; y: number }
  | { type: 'scroll'; x: number; y: number; dx: number; dy: number };
/** `pen` is where a pinched hand is now, followed closely: used for writing, where small movements count. */
export interface PointerState { visible: boolean; pinching: boolean; x: number; y: number; pen: { x: number; y: number }; events: PointerEventKind[] }

/** Frames a gesture must be seen before it counts, so one misread frame does nothing. */
const HOLD = 2;
/** Screen movement, as a part of the screen, that turns a pinch into a drag. */
const DRAG = 0.05;

/** One hand used as a mouse: point to move, pinch to click, pinch and move to scroll. */
export class PointerMachine {
  private sx = new Smooth();
  private sy = new Smooth();
  private pinching = false;
  private seen = 0;
  private position = { x: 0.5, y: 0.5 };
  /** Where the finger pointed just before the fingers began to close, which moves the fingertip. */
  private aim = { x: 0.5, y: 0.5 };
  private start: { x: number; y: number; knuckle: { x: number; y: number }; dragged: boolean } | null = null;
  private missing = 0;
  private pen = { x: 0.5, y: 0.5 };

  update(hand: Hand | null, t: number): PointerState {
    const events: PointerEventKind[] = [];
    if (!hand) {
      // A short gap is a dropped frame; a longer one means the hand has gone, and nothing is clicked.
      if (++this.missing > 3) this.reset();
      return { visible: this.missing <= 3, pinching: this.pinching, ...this.position, pen: this.pen, events };
    }
    this.missing = 0;
    const ratio = pinchRatio(hand);
    const want = this.pinching ? ratio < PINCH_OFF : ratio < PINCH_ON;
    this.seen = want === this.pinching ? 0 : this.seen + 1;
    const knuckle = toScreen(hand[INDEX_KNUCKLE]);
    if (this.seen >= HOLD) {
      this.pinching = want;
      this.seen = 0;
      if (want) this.start = { ...this.aim, knuckle, dragged: false };
      else {
        if (this.start && !this.start.dragged) events.push({ type: 'click', x: this.start.x, y: this.start.y });
        this.start = null;
        this.sx.reset(); this.sy.reset();
      }
    }
    if (this.pinching && this.start) {
      // While pinched the knuckle leads: it stays put when the fingertips close.
      const next = { x: clamp(this.start.x + knuckle.x - this.start.knuckle.x), y: clamp(this.start.y + knuckle.y - this.start.knuckle.y) };
      this.pen = next;
      if (Math.hypot(next.x - this.start.x, next.y - this.start.y) > DRAG) this.start.dragged = true;
      if (this.start.dragged) {
        events.push({ type: 'scroll', x: this.start.x, y: this.start.y, dx: next.x - this.position.x, dy: next.y - this.position.y });
        this.position = next;
      }
    } else if (!want) {
      const at = toScreen(hand[INDEX_TIP]);
      this.position = { x: this.sx.next(at.x, t), y: this.sy.next(at.y, t) };
      if (ratio > PINCH_OFF) this.aim = this.position;
    }
    if (!this.pinching) this.pen = this.position;
    return { visible: true, pinching: this.pinching, ...this.position, pen: this.pen, events };
  }

  reset() {
    this.pinching = false; this.seen = 0; this.start = null;
    this.sx.reset(); this.sy.reset();
  }
}

export interface Change { yaw: number; pitch: number; zoom: number; panX: number; panY: number }
const STILL: Change = { yaw: 0, pitch: 0, zoom: 1, panX: 0, panY: 0 };
const mirrored = (p: Point) => ({ x: (1 - p.x) * ASPECT, y: p.y });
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
