import { describe, expect, it } from 'vitest';
import { evaluateWork } from '@/lib/handwriting/evaluate';

const mistakes = (question: string, ...lines: string[]) => evaluateWork({ question, lines: lines.map((text) => ({ text, confidence: 0.99 })) }).mistakes.length;

describe('marking upper-class working', () => {
  it.each([
    ['2x + 3 = 11', '2x + 3 = 11', '2x = 8', 'x = 4'],
    ['x^2 - 5x + 6 = 0', '(x - 2)(x - 3) = 0', 'x = 2 or x = 3'],
    ['3x(x + 1) = 6', '3x^2 + 3x = 6', 'x = 1, -2'],
    ['x^2 - 4x + 4 = 0', '(x - 2)^2 = 0', 'x = 2'],
    ['x^2 = 9', 'x = ±3'],
    ['(a+b)^2', '= a^2 + 2ab + b^2'],
    ['2^5', '2^5 = 32'],
  ])('finds nothing wrong with right work for %s', (question, ...lines) => {
    expect(mistakes(question, ...lines)).toBe(0);
  });

  it.each([
    ['2x + 3 = 11', '2x = 14'],
    ['x^2 - 5x + 6 = 0', 'x = -2 or x = -3'],
    ['(a+b)^2', '= a^2 + b^2'],
    ['2^5', '2^5 = 10'],
    ['√144', '√144 = 14'],
  ])('finds the mistake in %s', (question, line) => {
    expect(mistakes(question, line)).toBe(1);
  });
});
