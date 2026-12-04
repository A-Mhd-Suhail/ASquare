import { describe, expect, it } from 'vitest';
import { apply, containRect, frameToPage, invert, isConvex, orderCorners, pageAspect, pageToFrame, pageToScreen, solveHomography, UNIT_SQUARE, type Quad } from '@/lib/handwriting/geometry';
import { detectPaper, otsu, PaperTracker, type Detection } from '@/lib/handwriting/paper';
import { difference, inkMap, WritingWatcher } from '@/lib/handwriting/changes';
import { AnalysisJobs } from '@/lib/handwriting/jobs';
import { START, step } from '@/lib/handwriting/flow';
import { evaluateWork } from '@/lib/handwriting/evaluate';

const W = 160, H = 120;
/** A synthetic picture: a bright paper (a quad) on a dark desk, with optional dark ink dots on it. */
function scene(quad: Quad, ink: [number, number][] = []): Uint8Array {
  const g = new Uint8Array(W * H).fill(40);
  const inside = (px: number, py: number) => {
    let s = 0;
    for (let i = 0; i < 4; i++) { const a = quad[i], b = quad[(i + 1) % 4]; const c = (b.x - a.x) * (py - a.y) - (b.y - a.y) * (px - a.x); if (Math.sign(c) !== (s ||= Math.sign(c))) return false; }
    return true;
  };
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (inside((x + 0.5) / W, (y + 0.5) / H)) g[y * W + x] = 225;
  for (const [x, y] of ink) for (let dy = 0; dy < 2; dy++) for (let dx = 0; dx < 2; dx++) g[(y + dy) * W + x + dx] = 20;
  return g;
}
const rect = (x0: number, y0: number, x1: number, y1: number): Quad => [{ x: x0, y: y0 }, { x: x1, y: y0 }, { x: x1, y: y1 }, { x: x0, y: y1 }];
const tilted: Quad = [{ x: 0.22, y: 0.14 }, { x: 0.78, y: 0.2 }, { x: 0.74, y: 0.9 }, { x: 0.18, y: 0.82 }];

describe('coordinate transforms', () => {
  it('maps the unit square onto a quad and back', () => {
    const m = pageToFrame(tilted)!;
    UNIT_SQUARE.forEach((p, i) => { const q = apply(m, p); expect(q.x).toBeCloseTo(tilted[i].x, 9); expect(q.y).toBeCloseTo(tilted[i].y, 9); });
    const inv = invert(m)!;
    const p = apply(inv, apply(m, { x: 0.3, y: 0.7 }));
    expect(p.x).toBeCloseTo(0.3, 9); expect(p.y).toBeCloseTo(0.7, 9);
    const back = apply(frameToPage(tilted)!, { x: 0.5, y: 0.5 });
    expect(apply(m, back).x).toBeCloseTo(0.5, 9);
  });
  it('keeps an annotation on the same word when the paper moves', () => {
    const word = { x: 0.4, y: 0.25 };
    const a = apply(pageToFrame(tilted)!, word);
    const shifted = tilted.map((p) => ({ x: p.x + 0.05, y: p.y - 0.03 })) as Quad;
    const b = apply(pageToFrame(shifted)!, word);
    // Shifting the paper by (0.05, -0.03) shifts the word by about the same.
    expect(b.x - a.x).toBeCloseTo(0.05, 2); expect(b.y - a.y).toBeCloseTo(-0.03, 2);
  });
  it('returns null for degenerate corners', () => {
    expect(solveHomography(UNIT_SQUARE, [{ x: 0, y: 0 }, { x: 0, y: 0 }, { x: 0, y: 0 }, { x: 0, y: 0 }])).toBeNull();
  });
  it('fits video into a box with bars and maps page points to screen pixels', () => {
    const r = containRect(800, 600, 1920, 1080);
    expect(r).toEqual({ x: 0, y: (600 - 450) / 2, w: 800, h: 450 });
    const m = pageToFrame(rect(0, 0, 1, 1))!;
    expect(pageToScreen(m, { x: 0.5, y: 0.5 }, r)).toEqual({ x: 400, y: 300 });
  });
  it('orders corners, tests convexity and measures real paper aspect', () => {
    expect(orderCorners([tilted[2], tilted[0], tilted[3], tilted[1]])).toEqual(tilted);
    expect(isConvex(tilted)).toBe(true);
    expect(isConvex([tilted[0], tilted[2], tilted[1], tilted[3]])).toBe(false);
    expect(pageAspect(rect(0.1, 0.1, 0.6, 0.9), 4 / 3)).toBeCloseTo((0.5 * 4 / 3) / 0.8, 5);
  });
});

describe('paper detection', () => {
  it('splits desk from paper', () => { const t = otsu(scene(rect(0.2, 0.2, 0.8, 0.8))); expect(t).toBeGreaterThanOrEqual(40); expect(t).toBeLessThan(225); });
  it('finds the four corners of a tilted sheet within a few percent', () => {
    const d = detectPaper(scene(tilted), W, H)!;
    expect(d).not.toBeNull();
    d.quad.forEach((p, i) => { expect(Math.abs(p.x - tilted[i].x)).toBeLessThan(0.03); expect(Math.abs(p.y - tilted[i].y)).toBeLessThan(0.03); });
    expect(d.confidence).toBeGreaterThan(0.6);
  });
  it('is not thrown by writing on the paper', () => {
    const marks: [number, number][] = Array.from({ length: 40 }, (_, i) => [50 + (i % 10) * 6, 40 + Math.floor(i / 10) * 8]);
    expect(detectPaper(scene(tilted, marks), W, H)!.confidence).toBeGreaterThan(0.6);
  });
  it('finds nothing in an empty desk or a picture with no edge', () => {
    expect(detectPaper(new Uint8Array(W * H).fill(60), W, H)).toBeNull();
    const flat = detectPaper(new Uint8Array(W * H).fill(200), W, H);
    expect(flat === null || flat.confidence < 0.5).toBe(true);
  });
});

describe('the tracker', () => {
  const det = (quad: Quad, confidence = 0.9): Detection => ({ quad, confidence, coverage: 0.4 });
  it('needs three good frames to lock, then smooths jitter', () => {
    const t = new PaperTracker();
    expect(t.update(det(tilted)).state).toBe('searching');
    t.update(det(tilted));
    const locked = t.update(det(tilted));
    expect(locked.state).toBe('tracking');
    expect(locked.phase).toBe('found');
    let last = locked.quad!;
    for (let i = 0; i < 12; i++) last = t.update(det(tilted.map((p) => ({ x: p.x + (i % 2 ? 0.002 : -0.002), y: p.y })) as Quad)).quad!;
    last.forEach((p, i) => expect(Math.abs(p.x - tilted[i].x)).toBeLessThan(0.0015));
    expect(t.update(det(tilted)).steady).toBe(true);
  });
  it('ignores one wild frame but follows a real move', () => {
    const t = new PaperTracker();
    for (let i = 0; i < 3; i++) t.update(det(tilted));
    const far = rect(0.0, 0.0, 0.3, 0.3);
    const wild = t.update(det(far));
    expect(Math.abs(wild.quad![0].x - tilted[0].x)).toBeLessThan(0.01);
    t.update(det(far)); t.update(det(far));
    const moved = t.update(det(far));
    expect(moved.quad![0].x).toBeLessThan(0.15);
  });
  it('is lost after about a second without paper, then finds it again', () => {
    const t = new PaperTracker();
    for (let i = 0; i < 3; i++) t.update(det(tilted));
    for (let i = 0; i < 7; i++) expect(t.update(null).state).toBe('tracking');
    const lost = t.update(null);
    expect(lost.state).toBe('lost');
    expect(lost.phase).toBe('lost');
    expect(lost.quad).not.toBeNull();
    t.update(det(tilted)); t.update(det(tilted));
    const back = t.update(det(tilted));
    expect(back.state).toBe('tracking');
    expect(back.phase).toBe('reacquired');
  });
  it('does not lock on a weak detection', () => {
    const t = new PaperTracker();
    for (let i = 0; i < 10; i++) expect(t.update(det(tilted, 0.3)).state).toBe('searching');
  });
});

describe('writing change detection', () => {
  const blank = () => new Uint8Array(1000);
  const written = (cells: number) => { const a = blank(); for (let i = 0; i < cells; i++) a[i] = 1; return a; };
  it('waits for the pen to stop, then asks for one analysis', () => {
    const w = new WritingWatcher({ settleMs: 1000, minChange: 6, stillCells: 3 });
    let t = 0;
    const out: boolean[] = [];
    out.push(w.push(blank(), t).analyse);
    for (const n of [10, 20, 30, 40]) { t += 200; out.push(w.push(written(n), t).analyse); } // still writing
    expect(out.some(Boolean)).toBe(false);
    t += 500; expect(w.push(written(40), t)).toEqual({ phase: 'writing', analyse: false });
    t += 600; expect(w.push(written(40), t).analyse).toBe(true);
    t += 2000; expect(w.push(written(40), t).analyse).toBe(false); // nothing new
  });
  it('does not analyse while the paper itself is moving', () => {
    const w = new WritingWatcher({ settleMs: 500, minChange: 6, stillCells: 3 });
    w.push(blank(), 0); w.push(written(30), 100, false);
    expect(w.push(written(30), 700, false).analyse).toBe(false);
    expect(w.push(written(30), 1300, true).analyse).toBe(true);
  });
  it('finds ink and counts differences', () => {
    const grey = new Uint8Array(100).fill(230); grey[5] = 20; grey[6] = 30;
    expect(Array.from(inkMap(grey).slice(4, 8))).toEqual([0, 1, 1, 0]);
    expect(difference(inkMap(grey), new Uint8Array(100)).changed).toBe(2);
  });
});

describe('one analysis at a time', () => {
  it('runs a newer request after the running one, and drops the stale result', async () => {
    const got: [number, string][] = [], stale: number[] = [];
    const jobs = new AnalysisJobs<string>({ onResult: (v, r) => got.push([v, r]), onStale: (v) => stale.push(v) });
    const gates: (() => void)[] = [];
    const slow = (name: string) => () => new Promise<string>((res) => { gates.push(() => res(name)); });
    jobs.request(slow('a')); jobs.request(slow('b')); jobs.request(slow('c'));
    expect(jobs.busy).toBe(true);
    expect(gates).toHaveLength(1);
    gates[0]();
    await new Promise((r) => setTimeout(r));
    expect(stale).toEqual([1]);
    expect(gates).toHaveLength(2); // only the newest waited: version 3
    gates[1]();
    await new Promise((r) => setTimeout(r));
    expect(got).toEqual([[3, 'c']]);
    expect(jobs.busy).toBe(false);
  });
  it('delivers nothing after cancel', async () => {
    const got: unknown[] = [];
    const jobs = new AnalysisJobs<string>({ onResult: (v, r) => got.push(r) });
    jobs.request(async () => 'x'); jobs.cancel();
    await new Promise((r) => setTimeout(r));
    expect(got).toEqual([]);
  });
});

describe('the teacher flow', () => {
  const lines = (...t: string[]) => t.map((text) => ({ text, confidence: 1, confirmed: true }));
  it('notices, asks, listens, teaches, lets the student retry, re-checks and moves on', () => {
    const bad = evaluateWork({ lines: lines('47 + 38 = 75'), segment: false });
    const m = bad.mistakes[0];
    let o = step(START, { type: 'confirmed', mistake: m });
    expect(o.state.phase).toBe('asking');
    expect(o.say).toContain('85');
    expect(o.say).toContain(m.question.prompt);
    expect(o.focus).toBe(m);
    o = step(o.state, { type: 'answer', said: '14' });
    expect(o.say).toContain('Not quite');
    o = step(o.state, { type: 'answer', said: '15' });
    expect(o.state.phase).toBe('retry');
    expect(o.say).toContain('Yes, that is right');
    expect(o.say).toContain('carry 1');
    const same = step(o.state, { type: 'evaluation', evaluation: bad });
    expect(same.state.phase).toBe('retry');
    const good = evaluateWork({ lines: lines('47 + 38 = 85'), segment: false });
    o = step(o.state, { type: 'evaluation', evaluation: good });
    expect(o.state.phase).toBe('watching');
    expect(o.say).toContain('Now it is right');
    // The same mistake is not announced again once handled.
    expect(step(o.state, { type: 'confirmed', mistake: m }).say).toBeUndefined();
  });
});

import { stretchContrast, toGrey, warpToPage } from '@/lib/handwriting/rectify';
import { evaluateWithKey, mergeEvaluations } from '@/lib/handwriting/evaluate';

describe('straightening the page', () => {
  it('re-draws a tilted sheet upright: a mark at a page position lands at that position', () => {
    const sw = 160, sh = 120;
    const src = new Uint8ClampedArray(sw * sh * 4).fill(255);
    const m = pageToFrame(tilted)!;
    const spot = apply(m, { x: 0.25, y: 0.5 });
    const cx = Math.round(spot.x * sw), cy = Math.round(spot.y * sh);
    for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) { const i = ((cy + dy) * sw + cx + dx) * 4; src[i] = src[i + 1] = src[i + 2] = 0; }
    const out = warpToPage(src, sw, sh, m, 100, 100);
    const g = toGrey(out);
    let sx = 0, sy = 0, n = 0;
    g.forEach((v, i) => { if (v < 100) { sx += i % 100; sy += Math.floor(i / 100); n++; } });
    expect(n).toBeGreaterThan(0);
    expect(sx / n).toBeGreaterThan(20); expect(sx / n).toBeLessThan(30);
    expect(sy / n).toBeGreaterThan(45); expect(sy / n).toBeLessThan(55);
  });
  it('stretches dim, low-contrast writing without changing the original', () => {
    const px = new Uint8ClampedArray(400);
    for (let i = 0; i < 100; i++) { const v = i < 50 ? 100 : 160; px.set([v, v, v, 255], i * 4); }
    const copy = px.slice();
    const out = stretchContrast(px);
    expect(Array.from(px)).toEqual(Array.from(copy));
    expect(out[0]).toBeLessThan(10); expect(out[4 * 99]).toBeGreaterThan(245);
  });
});

describe('several pages', () => {
  it('adds up counts and takes the most serious page status', () => {
    const lines = (t: string) => [{ text: t, confidence: 1, confirmed: true, page: 0 }];
    const a = evaluateWork({ lines: lines('1 + 1 = 2'), segment: false });
    const b = evaluateWork({ lines: [{ text: '2 + 2 = 5', confidence: 1, confirmed: true, page: 1 }], segment: false });
    const merged = mergeEvaluations([a, b]);
    expect(merged.status).toBe('has_mistakes');
    expect(merged.counts).toMatchObject({ correct: 1, wrong: 1 });
    expect(merged.mistakes[0].page).toBe(1);
    expect(evaluateWithKey({ lines: [], key: ['a'] }).status).toBe('unreadable');
  });
});
