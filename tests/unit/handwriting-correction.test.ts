import { describe, expect, it } from 'vitest';
import { evaluateWork } from '@/lib/handwriting/evaluate';
import { START, step } from '@/lib/handwriting/flow';
import { inkRows, pickRows } from '@/lib/handwriting/rows';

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

describe('finding the written line on a ruled notebook', () => {
  const W = 800, H = 800;
  /** Ruled paper, slightly tilted, darker towards one corner, with one line of writing. */
  function notebook(): Uint8Array {
    const g = new Uint8Array(W * H);
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) g[y * W + x] = x + y < 500 ? 90 + Math.round((x + y) * 0.24) : 210;
    for (let line = 280; line < 800; line += 75) for (let x = 0; x < W; x++) for (let t = 0; t < 3; t++) { const y = line - Math.round(x * 0.06) + t; if (y >= 0 && y < H) g[y * W + x] = 90; }
    // Digits: upright strokes 45 pixels tall with a short bar across each.
    for (const left of [260, 340, 420, 520, 620]) {
      for (let y = 450; y < 495; y++) for (let x = left; x < left + 6; x++) g[y * W + x] = 30;
      for (let y = 470; y < 474; y++) for (let x = left - 12; x < left + 18; x++) g[y * W + x] = 30;
    }
    return g;
  }
  it('ignores the ruled lines and the shadow', () => {
    const rows = inkRows(notebook(), W, H);
    expect(rows).toHaveLength(1);
    const [x, y, w, h] = rows[0];
    expect(y * H).toBeLessThanOrEqual(455);
    expect((y + h) * H).toBeGreaterThanOrEqual(490);
    expect(h * H).toBeLessThan(75);
    expect(x * W).toBeLessThanOrEqual(265);
    expect((x + w) * W).toBeGreaterThanOrEqual(620);
  });
});

describe('a box that cannot be one written line', () => {
  it('is left out, so no huge ring is drawn over the page', () => {
    // One stack of dark strokes running most of the way down the page.
    const p = page(...Array.from({ length: 12 }, (_, i): [number, number, number, number] => [90, 30 + i * 20, 8, 19]));
    expect(inkRows(p.grey, p.width, p.height)).toEqual([]);
  });
});

describe('matching the rows to the lines that were read', () => {
  const smudge: [number, number, number, number] = [0.03, 0.03, 0.1, 0.1];
  const first: [number, number, number, number] = [0.1, 0.3, 0.6, 0.1];
  const second: [number, number, number, number] = [0.1, 0.55, 0.4, 0.1];
  it('keeps the widest rows, top to bottom, when a smudge was found too', () => {
    expect(pickRows([smudge, first, second], 2)).toEqual([first, second]);
  });
  it('gives no places when there are fewer rows than lines', () => {
    expect(pickRows([first], 2)).toEqual([]);
  });
});

describe('a sum of the student’s own, while another sum is on the board', () => {
  const judge = (line: string) => evaluateWork({ lines: [{ text: line, confidence: 0.9 }], question: '47 + 38' });

  it('marks a wrong answer as a wrong answer, not as a badly copied question', () => {
    const result = judge('9-3 = 5');
    expect(result.status).toBe('has_mistakes');
    expect(result.mistakes[0]).toMatchObject({ category: 'calculation', correction: '9 - 3 = 6' });
  });

  it('does not call a right answer wrong', () => {
    expect(judge('9 - 3 = 6').status).toBe('correct');
  });

  it('still catches the board sum copied with a slip', () => {
    expect(judge('47 + 83 = 130').mistakes[0]?.category).toBe('copying');
  });
});
