/**
 * Plane geometry for paper tracking: a 3x3 homography between the paper (page coordinates,
 * 0 to 1 each way) and the camera picture (frame coordinates, also 0 to 1 each way),
 * and the mapping from a frame to where it is drawn on screen.
 */
export interface Pt { x: number; y: number }
export type Quad = [Pt, Pt, Pt, Pt]; // top-left, top-right, bottom-right, bottom-left
export type Matrix = number[]; // 9 numbers, row by row

export const UNIT_SQUARE: Quad = [{ x: 0, y: 0 }, { x: 1, y: 0 }, { x: 1, y: 1 }, { x: 0, y: 1 }];

/** Solves for the homography taking four points to four others, or null when the points are degenerate. */
export function solveHomography(from: Quad, to: Quad): Matrix | null {
  const A: number[][] = [];
  for (let i = 0; i < 4; i++) {
    const { x, y } = from[i];
    const { x: u, y: v } = to[i];
    A.push([x, y, 1, 0, 0, 0, -u * x, -u * y, u]);
    A.push([0, 0, 0, x, y, 1, -v * x, -v * y, v]);
  }
  for (let c = 0; c < 8; c++) {
    let best = c;
    for (let r = c + 1; r < 8; r++) if (Math.abs(A[r][c]) > Math.abs(A[best][c])) best = r;
    if (Math.abs(A[best][c]) < 1e-12) return null;
    [A[c], A[best]] = [A[best], A[c]];
    for (let r = 0; r < 8; r++) {
      if (r === c) continue;
      const f = A[r][c] / A[c][c];
      for (let k = c; k < 9; k++) A[r][k] -= f * A[c][k];
    }
  }
  return [...Array.from({ length: 8 }, (_, i) => A[i][8] / A[i][i]), 1];
}

export function apply(m: Matrix, p: Pt): Pt {
  const w = m[6] * p.x + m[7] * p.y + m[8];
  return { x: (m[0] * p.x + m[1] * p.y + m[2]) / w, y: (m[3] * p.x + m[4] * p.y + m[5]) / w };
}

export function invert(m: Matrix): Matrix | null {
  const [a, b, c, d, e, f, g, h, i] = m;
  const det = a * (e * i - f * h) - b * (d * i - f * g) + c * (d * h - e * g);
  if (Math.abs(det) < 1e-14) return null;
  return [(e * i - f * h) / det, (c * h - b * i) / det, (b * f - c * e) / det, (f * g - d * i) / det, (a * i - c * g) / det, (c * d - a * f) / det, (d * h - e * g) / det, (b * g - a * h) / det, (a * e - b * d) / det];
}

/** The map from page coordinates to frame coordinates, for a paper seen as this quad. */
export const pageToFrame = (quad: Quad): Matrix | null => solveHomography(UNIT_SQUARE, quad);
export const frameToPage = (quad: Quad): Matrix | null => solveHomography(quad, UNIT_SQUARE);

export const dist = (a: Pt, b: Pt) => Math.hypot(a.x - b.x, a.y - b.y);

export function polygonArea(points: Pt[]): number {
  let sum = 0;
  for (let i = 0; i < points.length; i++) { const p = points[i]; const q = points[(i + 1) % points.length]; sum += p.x * q.y - q.x * p.y; }
  return Math.abs(sum) / 2;
}

/** Whether the corners turn the same way all round, which a real piece of paper always does. */
export function isConvex(quad: Quad): boolean {
  let sign = 0;
  for (let i = 0; i < 4; i++) {
    const a = quad[i], b = quad[(i + 1) % 4], c = quad[(i + 2) % 4];
    const cross = (b.x - a.x) * (c.y - b.y) - (b.y - a.y) * (c.x - b.x);
    if (Math.abs(cross) < 1e-9) return false;
    const s = Math.sign(cross);
    if (sign && s !== sign) return false;
    sign = s;
  }
  return true;
}

/** Paper's width over its height, as it really is, from a quad seen in a frame of this width over height. */
export function pageAspect(quad: Quad, frameAspect: number): number {
  const px = (a: Pt, b: Pt) => Math.hypot((a.x - b.x) * frameAspect, a.y - b.y);
  const width = (px(quad[0], quad[1]) + px(quad[3], quad[2])) / 2;
  const height = (px(quad[0], quad[3]) + px(quad[1], quad[2])) / 2;
  return Math.min(2, Math.max(0.5, width / Math.max(1e-6, height)));
}

/** Where a picture of this shape lands in a box when it is scaled to fit whole ("object-fit: contain"). */
export function containRect(boxW: number, boxH: number, contentW: number, contentH: number): { x: number; y: number; w: number; h: number } {
  if (!contentW || !contentH || !boxW || !boxH) return { x: 0, y: 0, w: boxW, h: boxH };
  const scale = Math.min(boxW / contentW, boxH / contentH);
  const w = contentW * scale;
  const h = contentH * scale;
  return { x: (boxW - w) / 2, y: (boxH - h) / 2, w, h };
}

/** Frame coordinates (0 to 1) to pixels in the box that shows the frame. */
export function frameToScreen(p: Pt, rect: { x: number; y: number; w: number; h: number }): Pt {
  return { x: rect.x + p.x * rect.w, y: rect.y + p.y * rect.h };
}

/** A point of the page as a point on screen, through the paper's current place in the picture. */
export function pageToScreen(m: Matrix, p: Pt, rect: { x: number; y: number; w: number; h: number }): Pt {
  return frameToScreen(apply(m, p), rect);
}

/** Corners of a page box in order, as page points. */
export const boxCorners = (b: { x: number; y: number; w: number; h: number }): Quad => [
  { x: b.x, y: b.y }, { x: b.x + b.w, y: b.y }, { x: b.x + b.w, y: b.y + b.h }, { x: b.x, y: b.y + b.h },
];

/** Puts four corners found in any order into top-left, top-right, bottom-right, bottom-left. */
export function orderCorners(points: Pt[]): Quad {
  const sum = (p: Pt) => p.x + p.y;
  const diff = (p: Pt) => p.x - p.y;
  const tl = points.reduce((a, b) => (sum(b) < sum(a) ? b : a));
  const br = points.reduce((a, b) => (sum(b) > sum(a) ? b : a));
  const tr = points.reduce((a, b) => (diff(b) > diff(a) ? b : a));
  const bl = points.reduce((a, b) => (diff(b) < diff(a) ? b : a));
  return [tl, tr, br, bl];
}
