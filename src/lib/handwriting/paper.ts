/**
 * Finding and following a sheet of paper in the camera picture, in the browser, with no
 * network and no model: the bright region is found by thresholding a small grey copy,
 * its four corners are taken, and a tracker keeps them steady from frame to frame.
 */
import { isConvex, orderCorners, polygonArea, type Pt, type Quad } from './geometry';

/** Otsu's threshold: the grey level that best splits the picture into dark and bright. */
export function otsu(grey: Uint8Array): number {
  const hist = new Array<number>(256).fill(0);
  for (const g of grey) hist[g]++;
  const total = grey.length;
  let sum = 0;
  for (let i = 0; i < 256; i++) sum += i * hist[i];
  let sumB = 0, wB = 0, best = 0, threshold = 127;
  for (let t = 0; t < 256; t++) {
    wB += hist[t];
    if (!wB) continue;
    const wF = total - wB;
    if (!wF) break;
    sumB += t * hist[t];
    const between = wB * wF * (sumB / wB - (sum - sumB) / wF) ** 2;
    if (between > best) { best = between; threshold = t; }
  }
  return threshold;
}

export interface Detection {
  /** Corners in frame coordinates, 0 to 1. */
  quad: Quad;
  /** 0 to 1: how much this looks like one sheet of paper with clear edges. */
  confidence: number;
  /** Share of the picture the paper covers. */
  coverage: number;
}

/** Finds the largest bright, paper-shaped region in a grey picture. Null if there is none. */
export function detectPaper(grey: Uint8Array, width: number, height: number): Detection | null {
  const threshold = otsu(grey);
  const mask = new Uint8Array(grey.length);
  for (let i = 0; i < grey.length; i++) mask[i] = grey[i] > threshold ? 1 : 0;
  const label = new Int32Array(grey.length);
  let bestLabel = 0, bestSize = 0, next = 0;
  const stack: number[] = [];
  for (let start = 0; start < mask.length; start++) {
    if (!mask[start] || label[start]) continue;
    next++;
    let size = 0;
    stack.push(start);
    label[start] = next;
    while (stack.length) {
      const i = stack.pop()!;
      size++;
      const x = i % width;
      const y = (i - x) / width;
      if (x > 0 && mask[i - 1] && !label[i - 1]) { label[i - 1] = next; stack.push(i - 1); }
      if (x < width - 1 && mask[i + 1] && !label[i + 1]) { label[i + 1] = next; stack.push(i + 1); }
      if (y > 0 && mask[i - width] && !label[i - width]) { label[i - width] = next; stack.push(i - width); }
      if (y < height - 1 && mask[i + width] && !label[i + width]) { label[i + width] = next; stack.push(i + width); }
    }
    if (size > bestSize) { bestSize = size; bestLabel = next; }
  }
  const coverage = bestSize / grey.length;
  if (!bestLabel || coverage < 0.08) return null;

  // Extreme points along the diagonals are the corners.
  let tl = Infinity, br = -Infinity, tr = -Infinity, bl = Infinity;
  const pts: Pt[] = [{ x: 0, y: 0 }, { x: 0, y: 0 }, { x: 0, y: 0 }, { x: 0, y: 0 }];
  let touching = 0, edgeCells = 0, inSum = 0, outSum = 0, outCount = 0;
  for (let i = 0; i < label.length; i++) {
    const x = i % width;
    const y = (i - x) / width;
    if (label[i] !== bestLabel) { outSum += grey[i]; outCount++; continue; }
    inSum += grey[i];
    const s = x + y, d = x - y;
    if (s < tl) { tl = s; pts[0] = { x, y }; }
    if (s > br) { br = s; pts[2] = { x, y }; }
    if (d > tr) { tr = d; pts[1] = { x, y }; }
    if (d < bl) { bl = d; pts[3] = { x, y }; }
    if (x === 0 || y === 0 || x === width - 1 || y === height - 1) touching++;
    edgeCells++;
  }
  const quad = orderCorners(pts.map((p) => ({ x: (p.x + 0.5) / width, y: (p.y + 0.5) / height }))) as Quad;
  if (!isConvex(quad)) return null;
  const aspect = width / height;
  const area = polygonArea(quad.map((p) => ({ x: p.x * aspect, y: p.y })));
  const fill = Math.min(1, bestSize / (area * width * height / aspect));
  // The paper's edges against what is behind it: no difference means no edge to follow.
  const contrast = outCount ? Math.min(1, (inSum / edgeCells - outSum / outCount) / 70) : 0.3;
  const cut = Math.min(1, (touching / Math.max(1, 2 * (width + height))) * 6);
  const sizeScore = Math.min(1, coverage / 0.25);
  const confidence = Math.max(0, Math.min(1, (fill ** 2) * 0.55 * 1 + sizeScore * 0.25 + (1 - cut) * 0.2)) * Math.max(0, contrast);
  return { quad, confidence, coverage };
}

export type TrackState = 'searching' | 'tracking' | 'lost';
/** What to tell a young child, in plain words. */
export type TrackPhase = 'searching' | 'found' | 'steady' | 'moving' | 'lost' | 'reacquired';

export const PHASE_WORDS: Record<TrackPhase, string> = {
  searching: 'Show me your paper',
  found: 'I can see your paper',
  steady: 'I can see your paper',
  moving: 'Hold still, please',
  lost: 'I lost your paper. Show it again',
  reacquired: 'I found your paper again',
};

export interface Snapshot {
  state: TrackState;
  phase: TrackPhase;
  quad: Quad | null;
  confidence: number;
  /** The paper has not moved for a few frames: safe to read. */
  steady: boolean;
}

const GOOD = 0.5;
const LOCK_AFTER = 3;
const LOSE_AFTER = 8;
const JUMP = 0.25;
const maxMove = (a: Quad, b: Quad) => Math.max(...a.map((p, i) => Math.hypot(p.x - b[i].x, p.y - b[i].y)));

/**
 * Turns noisy per-frame detections into one steady paper. It needs a few good frames to lock,
 * smooths each corner (more when still, less when the paper really moves), ignores a single
 * wild frame, keeps the last place for a moment when the paper is hidden, and says it is lost
 * only after about a second.
 */
export class PaperTracker {
  private quad: Quad | null = null;
  private state: TrackState = 'searching';
  private good = 0;
  private bad = 0;
  private jumps = 0;
  private confidence = 0;
  private recent: number[] = [];
  private cameFromLost = false;
  private announced: TrackPhase = 'searching';

  update(detection: Detection | null): Snapshot {
    const ok = detection !== null && detection.confidence >= GOOD;
    if (ok) { this.good++; this.bad = 0; } else { this.bad++; this.good = 0; }

    if (this.state !== 'tracking') {
      if (ok && this.good >= LOCK_AFTER) {
        this.quad = detection.quad;
        this.confidence = detection.confidence;
        this.state = 'tracking';
        this.announced = this.cameFromLost ? 'reacquired' : 'found';
        this.recent = [];
        this.jumps = 0;
      }
    } else if (ok) {
      const moved = maxMove(this.quad!, detection.quad);
      if (moved > JUMP && this.jumps < 2) {
        this.jumps++; // one wild frame is not trusted yet
      } else {
        this.jumps = 0;
        const alpha = moved < 0.004 ? 0.06 : moved < 0.02 ? 0.25 : 0.65;
        this.quad = this.quad!.map((p, i) => ({ x: p.x + (detection.quad[i].x - p.x) * alpha, y: p.y + (detection.quad[i].y - p.y) * alpha })) as Quad;
        this.confidence += (detection.confidence - this.confidence) * 0.4;
        this.recent.push(moved);
        if (this.recent.length > 6) this.recent.shift();
        if (this.announced === 'found' || this.announced === 'reacquired' || this.announced === 'moving') this.announced = 'steady';
      }
    } else {
      this.confidence *= 0.92;
      if (this.bad >= LOSE_AFTER) { this.state = 'lost'; this.cameFromLost = true; this.announced = 'lost'; this.good = 0; }
    }

    const motion = this.recent.length ? this.recent.reduce((a, b) => a + b, 0) / this.recent.length : 0;
    const steady = this.state === 'tracking' && this.recent.length >= 4 && motion < 0.012;
    let phase: TrackPhase = this.state === 'searching' ? 'searching' : this.state === 'lost' ? 'lost' : this.announced;
    if (this.state === 'tracking' && this.recent.length >= 4 && !steady) phase = 'moving';
    return { state: this.state, phase, quad: this.state === 'searching' ? null : this.quad, confidence: this.state === 'searching' ? 0 : this.confidence, steady };
  }

  reset() { this.quad = null; this.state = 'searching'; this.good = 0; this.bad = 0; this.jumps = 0; this.confidence = 0; this.recent = []; this.cameFromLost = false; this.announced = 'searching'; }
}
