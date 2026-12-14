import { describe, expect, it } from 'vitest';
import { isFist, Manipulator, PointerMachine, pinchRatio, toScreen, type Hand } from '@/lib/hands/gestures';
import { hand } from '../fixtures/hands';

/** Runs the pointer over several frames at the same place, 40 ms apart, and returns every event. */
function run(machine: PointerMachine, frames: (Hand | null)[], from = 0) {
  return frames.flatMap((h, i) => machine.update(h, from + i * 40).events);
}
const times = <T,>(n: number, value: T): T[] => Array.from({ length: n }, () => value);

describe('reading a hand', () => {
  it('tells an open hand, a pinch and a fist apart', () => {
    expect(pinchRatio(hand({ x: 0.5, y: 0.5 }))).toBeGreaterThan(0.6);
    expect(pinchRatio(hand({ x: 0.5, y: 0.5, pinch: true }))).toBeLessThan(0.3);
    expect(isFist(hand({ x: 0.5, y: 0.5, fist: true }))).toBe(true);
    expect(isFist(hand({ x: 0.5, y: 0.5 }))).toBe(false);
  });
  it('mirrors the picture and lets a small movement reach the screen edges', () => {
    expect(toScreen({ x: 0.5, y: 0.5 }).x).toBeCloseTo(0.5);
    expect(toScreen({ x: 0.2, y: 0.5 }).x).toBe(1);
    expect(toScreen({ x: 0.8, y: 0.5 }).x).toBe(0);
    expect(toScreen({ x: 0.5, y: 0.05 }).y).toBe(0);
    expect(toScreen({ x: 0.5, y: 0.95 }).y).toBe(1);
  });
});

describe('pointing and pinching', () => {
  const open = hand({ x: 0.5, y: 0.5 });
  const pinched = hand({ x: 0.5, y: 0.5, pinch: true });

  it('clicks once for one pinch, where the finger pointed', () => {
    const machine = new PointerMachine();
    const events = run(machine, [...times(5, open), ...times(5, pinched), ...times(5, open)]);
    expect(events.filter((e) => e.type === 'click')).toHaveLength(1);
    const click = events.find((e) => e.type === 'click')!;
    const pointed = new PointerMachine().update(open, 0);
    expect(click.x).toBeCloseTo(pointed.x, 1);
    expect(click.y).toBeCloseTo(pointed.y, 1);
  });
  it('ignores a single misread frame', () => {
    const events = run(new PointerMachine(), [...times(5, open), pinched, ...times(5, open)]);
    expect(events.filter((e) => e.type === 'click')).toHaveLength(0);
  });
  it('scrolls instead of clicking when the pinched hand moves', () => {
    const moving = [0, 1, 2, 3, 4, 5, 6].map((i) => hand({ x: 0.5, y: 0.5 + i * 0.03, pinch: true }));
    const events = run(new PointerMachine(), [...times(5, open), ...moving, ...times(4, hand({ x: 0.5, y: 0.68 }))]);
    expect(events.filter((e) => e.type === 'click')).toHaveLength(0);
    const scrolled = events.filter((e) => e.type === 'scroll');
    expect(scrolled.length).toBeGreaterThan(0);
    expect(scrolled.reduce((sum, e) => sum + e.dy, 0)).toBeGreaterThan(0);
  });
  it('follows even a small movement of a pinched hand with the pen', () => {
    const machine = new PointerMachine();
    run(machine, [...times(5, open), ...times(3, pinched)]);
    const before = machine.update(pinched, 400).pen;
    const after = machine.update(hand({ x: 0.5, y: 0.51, pinch: true }), 440).pen;
    expect(after.y).toBeGreaterThan(before.y);
  });
  it('does not click when the hand leaves the picture while pinched', () => {
    const events = run(new PointerMachine(), [...times(5, open), ...times(4, pinched), ...times(10, null)]);
    expect(events.filter((e) => e.type === 'click')).toHaveLength(0);
  });
});

describe('handling a 3D picture', () => {
  const pinch = (x: number, y = 0.5) => hand({ x, y, pinch: true });
  it('turns it with one pinched hand, following the mirror', () => {
    const m = new Manipulator();
    m.update([pinch(0.5)]);
    const moved = m.update([pinch(0.45)]);
    expect(moved.yaw).toBeGreaterThan(0);
    expect(moved.zoom).toBe(1);
  });
  it('zooms in when two pinched hands move apart', () => {
    const m = new Manipulator();
    m.update([pinch(0.4), pinch(0.6)]);
    expect(m.update([pinch(0.3), pinch(0.7)]).zoom).toBeGreaterThan(1.2);
    expect(m.update([pinch(0.45), pinch(0.55)]).zoom).toBeLessThan(0.8);
  });
  it('moves it with a fist', () => {
    const m = new Manipulator();
    m.update([hand({ x: 0.5, y: 0.5, fist: true })]);
    const moved = m.update([hand({ x: 0.45, y: 0.55, fist: true })]);
    expect(moved.panX).toBeGreaterThan(0);
    expect(moved.panY).toBeGreaterThan(0);
    expect(moved.yaw).toBe(0);
  });
  it('does nothing for open hands, and does not jump when the gesture changes', () => {
    const m = new Manipulator();
    expect(m.update([hand({ x: 0.2, y: 0.2 })])).toEqual({ yaw: 0, pitch: 0, zoom: 1, panX: 0, panY: 0 });
    expect(m.update([pinch(0.8)])).toEqual({ yaw: 0, pitch: 0, zoom: 1, panX: 0, panY: 0 });
  });
});
