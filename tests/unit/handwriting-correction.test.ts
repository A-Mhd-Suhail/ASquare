import { describe, expect, it } from 'vitest';
import { evaluateWork } from '@/lib/handwriting/evaluate';
import { START, step } from '@/lib/handwriting/flow';
import { inkRows } from '@/lib/handwriting/rows';

const lines = (...texts: string[]) => texts.map((text) => ({ text, confidence: 1, confirmed: true }));
const first = (question: string, ...texts: string[]) => evaluateWork({ lines: lines(...texts), question, segment: false }).mistakes[0]!;

describe('what should have been written', () => {
  it('is the same line with the right number', () => {
    expect(first('47 + 38', '47 + 38', '= 75').correction).toBe('= 85');
    expect(first('47 + 38', '47 + 38 = 75').correction).toBe('47 + 38 = 85');
  });
  it('is the question itself when it was copied wrongly', () => {
    expect(first('47 + 38', '47 + 33 = 80').correction).toBe('47 + 38');
  });
  it('is said aloud as "not this, but this"', () => {
    const said = step(START, { type: 'confirmed', mistake: first('47 + 38', '47 + 38', '= 75') }).say!;
    expect(said).toContain('You made a mistake here');
    expect(said).toContain('not “= 75”');
    expect(said).toContain('“= 85”');
    const tamil = step(START, { type: 'confirmed', mistake: evaluateWork({ lines: lines('47 + 38', '= 75'), question: '47 + 38', language: 'ta', segment: false }).mistakes[0]! }, 'ta').say!;
    expect(tamil).toContain('“= 75” இப்படி வராது');
    expect(tamil).toContain('“= 85” இப்படி வரணும்');
  });
});

/** A white page with dark bars where writing would be: [x, y, w, h] in pixels. */
function page(...bars: [number, number, number, number][]) {
  const width = 200, height = 300;
  const grey = new Uint8Array(width * height).fill(240);
  for (const [x, y, w, h] of bars) for (let j = y; j < y + h; j++) for (let i = x; i < x + w; i++) grey[j * width + i] = 20;
  return { grey, width, height };
}

describe('finding the written lines on the page, for a reader that gives no places', () => {
  it('gives one box for each line, top to bottom, leaving out a ruled line', () => {
    const p = page([40, 30, 100, 24], [30, 80, 110, 24], [30, 120, 120, 2], [60, 140, 60, 24]);
    const rows = inkRows(p.grey, p.width, p.height);
    expect(rows).toHaveLength(3);
    expect(rows[0][0]).toBeCloseTo(40 / 200, 2);
    expect(rows[0][1]).toBeCloseTo(30 / 300, 2);
    expect(rows[2][2]).toBeCloseTo(60 / 200, 2);
  });
  it('finds nothing on a blank page, and ignores the dark desk at the very edge', () => {
    const blank = page();
    expect(inkRows(blank.grey, blank.width, blank.height)).toEqual([]);
    const edged = page([0, 0, 200, 4], [0, 0, 3, 300]);
    expect(inkRows(edged.grey, edged.width, edged.height)).toEqual([]);
  });
});
