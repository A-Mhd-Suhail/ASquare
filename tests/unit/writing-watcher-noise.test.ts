import { describe, expect, it } from 'vitest';
import { WritingWatcher } from '@/lib/handwriting/changes';

// A real notebook held under a phone: the picture is never exactly the same twice.
const W = 40, H = 30;
/** Two short strokes and a ruled line, moved sideways by `dx` cells. */
function page(dx = 0, speckle: number[] = []): Uint8Array {
  const ink = new Uint8Array(W * H);
  for (let y = 5; y < 15; y++) { ink[y * W + 10 + dx] = 1; ink[y * W + 20 + dx] = 1; }
  for (let x = 2; x < 38; x++) ink[20 * W + x] = 1;
  for (const i of speckle) ink[i] = 1;
  return ink;
}
const run = (frames: (i: number) => Uint8Array, seconds: number, options = { settleMs: 1600, minChange: 6, stillCells: 3, maxWaitMs: 7000 }) => {
  const watcher = new WritingWatcher(options);
  const asked: number[] = [];
  for (let i = 0; i * 110 <= seconds * 1000; i++) if (watcher.push(frames(i), i * 110, true, W).analyse) asked.push(i * 110);
  return asked;
};

describe('a hand-held page', () => {
  it('is read once when only the picture wobbles by a cell', () => {
    const asked = run((i) => page(i % 2), 12);
    expect(asked).toHaveLength(1);
    expect(asked[0]).toBeLessThan(3000);
  });
  it('is still read when noise never lets the picture settle', () => {
    // Different stray cells in every frame, well apart from any ink.
    const asked = run((i) => page(0, [0, 1, 2, 3, 4, 5].map((k) => 25 * W + ((i % 3) * 12 + k * 2) % 40)), 8);
    expect(asked[0]).toBeGreaterThanOrEqual(7000);
  });
  it('does not ask about an empty page', () => {
    expect(run(() => new Uint8Array(W * H), 20)).toEqual([]);
  });
});
