import { describe, expect, it } from 'vitest';
import { advance, choosePlacement, countedNumbers, overlapArea, pointAngle, spokenNumber, targetForNumber, type Box } from '@/lib/characters/placement';

const box = (left: number, top: number, w: number, h: number): Box => ({ left, top, right: left + w, bottom: top + h });
const bounds = box(0, 0, 1000, 500);

describe('spoken numbers', () => {
  it('reads words and digits, and nothing else', () => {
    expect(spokenNumber('Three,')).toBe(3);
    expect(spokenNumber('12')).toBe(12);
    expect(spokenNumber('apples')).toBeNull();
    expect(spokenNumber(undefined)).toBeNull();
  });
  it('finds a count only when numbers climb by one', () => {
    expect(countedNumbers('Let us count: one, two, three, four. Four apples.')).toEqual([1, 2, 3, 4]);
    expect(countedNumbers('Four. Four apples.')).toEqual([]);
    expect(countedNumbers('3 + 1 = 4')).toEqual([]);
    expect(countedNumbers('We have 4 apples. Count them: one two three four.')).toEqual([1, 2, 3, 4]);
    expect(countedNumbers('One, two, five')).toEqual([]);
  });
  it('maps a spoken number to the target that carries that number, and only moves forward', () => {
    const numbers = [1, 2, 3, 4, 5];
    expect(targetForNumber(numbers, 3)).toBe(2);
    expect(targetForNumber(numbers, 9)).toBeNull();
    expect(advance(1, 3)).toBe(3);
    expect(advance(3, 2)).toBe(3);
    expect(advance(3, null)).toBe(3);
    // The count begins at the first counted number, not at a number mentioned earlier.
    expect(advance(-1, 3)).toBe(-1);
    expect(advance(-1, 0)).toBe(0);
  });
});

describe('where the teacher stands', () => {
  it('stands beside the target, never on it', () => {
    const target = box(450, 200, 100, 100);
    const p = choosePlacement({ target, obstacles: [], bounds, h: 150 });
    expect(overlapArea({ left: p.left, top: p.top, right: p.left + p.w, bottom: p.top + p.h }, target)).toBe(0);
    expect(p.side === 'left' || p.side === 'right').toBe(true);
    expect(p.covered).toBe(0);
  });
  it('faces the target', () => {
    const onRight = choosePlacement({ target: box(100, 200, 60, 60), obstacles: [box(0, 0, 90, 500)], bounds, h: 150 });
    expect(onRight.side).toBe('right');
    expect(onRight.facing).toBe('left');
  });
  it('uses the free side when one side is full of lesson', () => {
    const target = box(450, 200, 100, 100);
    const p = choosePlacement({ target, obstacles: [box(560, 0, 440, 500)], bounds, h: 150 });
    expect(p.side).toBe('left');
    expect(p.covered).toBe(0);
  });
  it('shrinks the teacher when the board is crowded, and stays inside the board', () => {
    const target = box(480, 200, 40, 40);
    const p = choosePlacement({ target, obstacles: [box(0, 0, 470, 500), box(530, 0, 470, 500)], bounds, h: 170 });
    expect(p.h).toBeLessThan(170);
    expect(p.left).toBeGreaterThanOrEqual(0);
    expect(p.left + p.w).toBeLessThanOrEqual(1000);
    expect(p.top + p.h).toBeLessThanOrEqual(500);
  });
  it('rests in an empty bottom corner with no target', () => {
    const p = choosePlacement({ target: null, obstacles: [box(0, 300, 200, 200)], bounds, h: 140 });
    expect(p.side).toBe('rest');
    expect(p.left).toBeGreaterThan(500);
  });
  it('keeps a target near the edge fully inside the board', () => {
    const p = choosePlacement({ target: box(940, 20, 50, 50), obstacles: [], bounds, h: 150 });
    expect(p.left + p.w).toBeLessThanOrEqual(1000);
    expect(p.top).toBeGreaterThanOrEqual(0);
  });
});

describe('small things on the board', () => {
  it('does not stand on tick marks or labels, even though they are tiny', () => {
    const ticks = [1, 2, 3, 4, 5].map((i) => box(300 + i * 50, 240, 14, 30));
    const target = ticks[4]!;
    const p = choosePlacement({ target, obstacles: ticks.slice(0, 4), bounds, h: 140 });
    const figure = { left: p.left, top: p.top, right: p.left + p.w, bottom: p.top + p.h };
    for (const t of ticks) expect(overlapArea(figure, t)).toBe(0);
    expect(['below', 'above', 'right'].includes(p.side)).toBe(true);
  });
});

describe('the pointing arm', () => {
  it('points right, up and, mirrored, left in the figure’s own frame', () => {
    expect(pointAngle({ x: 0, y: 0 }, { x: 10, y: 0 }, 'right')).toBe(0);
    expect(pointAngle({ x: 0, y: 0 }, { x: 0, y: -10 }, 'right')).toBe(-90);
    expect(pointAngle({ x: 0, y: 0 }, { x: -10, y: 0 }, 'left')).toBe(0);
  });
});
