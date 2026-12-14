import { describe, expect, it } from 'vitest';
import { recognise } from '@/lib/airwrite/recognise';
import { evaluateWork } from '@/lib/handwriting/evaluate';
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
