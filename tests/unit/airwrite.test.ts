import { describe, expect, it } from 'vitest';
import { recognise } from '@/lib/airwrite/recognise';
import { tidy } from '@/lib/airwrite/tidy';
import { answerOnly, evaluateWork } from '@/lib/handwriting/evaluate';
import { ink } from '../fixtures/ink';

const text = (strokes: ReturnType<typeof ink>) => recognise(strokes).map((l) => l.text.replace(/\s+/g, '')).join('\n');

describe('reading air writing on the device', () => {
  it.each('0123456789'.split(''))('reads the digit %s in several sizes and slants', (digit) => {
    for (const options of [{}, { tall: 60 }, { tall: 260, slant: -0.1 }, { slant: 0.2, wide: 1.25 }, { wide: 0.8, wobble: 0.035 }]) expect(text(ink(digit, options))).toBe(digit);
  });
  it.each(['47+38=85', '90-26=64', '6×7=42', '12÷4=3', '105+9=114'])('reads the sum %s', (sum) => {
    expect(text(ink(sum))).toBe(sum);
  });
  it('keeps rows apart, top to bottom, each with its place', () => {
    const lines = recognise(ink('25+17\n=42'));
    expect(lines.map((l) => l.text.replace(/\s+/g, ''))).toEqual(['25+17', '=42']);
    expect(lines[0].box[1]).toBeLessThan(lines[1].box[1]);
  });
  it('says so instead of guessing at a scribble', () => {
    const scribble = [Array.from({ length: 80 }, (_, i) => ({ x: 100 + 60 * Math.sin(i * 1.7), y: 100 + 60 * Math.cos(i * 2.9) }))];
    const [line] = recognise(scribble);
    expect(line.text).toBe('?');
    expect(line.confidence).toBeLessThan(0.5);
  });
  it('returns nothing for an empty board or a stray tap', () => {
    expect(recognise([])).toEqual([]);
    expect(recognise([[{ x: 1, y: 1 }]])).toEqual([]);
  });
  it('feeds the same marking as paper, so a wrong sum is corrected', () => {
    const raw = recognise(ink('47+38=75')).map((l) => ({ text: l.text, confidence: l.confidence, confirmed: true }));
    const result = evaluateWork({ lines: raw, question: '47 + 38', language: 'en' });
    expect(result.status).toBe('has_mistakes');
    expect(result.mistakes[0].correction).toContain('85');
  });
});

describe('evening out writing made by hand in the air', () => {
  const shaky = Array.from({ length: 41 }, (_, i) => ({ x: 200 + (i % 2 ? 7 : -7), y: 100 + i * 7 }));
  it('turns a shaking line into a line that reads as a one', () => {
    expect(recognise([shaky])[0].text).not.toBe('1');
    expect(recognise([tidy(shaky)])[0].text).toBe('1');
  });
  it('keeps the ends and the corners', () => {
    const seven = [...Array.from({ length: 11 }, (_, i) => ({ x: 100 + i * 20, y: 100 })), ...Array.from({ length: 11 }, (_, i) => ({ x: 300 - i * 12, y: 100 + i * 28 }))];
    const even = tidy(seven);
    expect(Math.hypot(even[0].x - 100, even[0].y - 100)).toBeLessThan(20);
    expect(Math.hypot(even.at(-1)!.x - 180, even.at(-1)!.y - 380)).toBeLessThan(20);
    expect(recognise([even])[0].text).toBe('7');
  });
});

describe('an answer written on its own', () => {
  const judged = (text: string, question = '47 + 38') => evaluateWork({ lines: answerOnly([{ text, confidence: 1, confirmed: true }], question), question, language: 'en', version: 0, segment: false }).status;
  it('finishes a one-step sum, right or wrong', () => {
    expect(judged('85')).toBe('correct');
    expect(judged('= 85')).toBe('correct');
    expect(judged('= 75')).toBe('has_mistakes');
  });
  it('leaves longer sums and longer working as they are', () => {
    expect(answerOnly([{ text: '15' }], '(12 + 3) × 2')[0].text).toBe('15');
    expect(answerOnly([{ text: '1' }, { text: '2' }], '1 + 1')).toHaveLength(2);
  });
});
