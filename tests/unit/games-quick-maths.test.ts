import { describe, expect, it } from 'vitest';
import { CHOICE_COUNT, QUESTION_COUNT, isWon, makeQuestion, makeQuiz, scoreFor, type MathQuestion } from '@/lib/games/quick-maths';
import type { Level } from '@/components/games/types';

function seeded(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Recomputes the answer from the prompt text, so the test checks the arithmetic itself. */
function evaluate(prompt: string): number {
  const match = /^(\d+) ([+−×÷]) (\d+)$/.exec(prompt);
  if (!match) throw new Error(`Unexpected prompt ${prompt}`);
  const a = Number(match[1]);
  const b = Number(match[3]);
  switch (match[2]) {
    case '+':
      return a + b;
    case '−':
      return a - b;
    case '×':
      return a * b;
    default:
      return a / b;
  }
}

function checkQuestion(q: MathQuestion) {
  expect(q.choices).toHaveLength(CHOICE_COUNT);
  expect(new Set(q.choices).size).toBe(CHOICE_COUNT);
  expect(q.choices.every((c) => Number.isInteger(c) && c >= 0)).toBe(true);
  expect(q.choices.filter((c) => c === q.answer)).toHaveLength(1);
  expect(evaluate(q.prompt)).toBe(q.answer);
  expect(q.answer).toBeGreaterThanOrEqual(0);
}

describe('quick maths questions', () => {
  it.each(['easy', 'medium', 'hard'] as Level[])('%s questions are valid over many random seeds', (level) => {
    for (let seed = 1; seed <= 300; seed++) {
      checkQuestion(makeQuestion(level, seeded(seed)));
    }
  });

  it('easy stays within 20 with add and subtract only', () => {
    for (let seed = 1; seed <= 300; seed++) {
      const q = makeQuestion('easy', seeded(seed));
      expect(q.prompt).toMatch(/[+−]/);
      expect(q.answer).toBeLessThanOrEqual(20);
      const [a, b] = q.prompt.split(/ [+−] /).map(Number);
      expect(a).toBeLessThanOrEqual(20);
      expect(b).toBeLessThanOrEqual(20);
    }
  });

  it('medium stays within 100 for add and subtract, and uses tables to 5 for times', () => {
    let sawTimes = false;
    for (let seed = 1; seed <= 300; seed++) {
      const q = makeQuestion('medium', seeded(seed));
      if (q.prompt.includes('×')) {
        sawTimes = true;
        const [a, b] = q.prompt.split(' × ').map(Number);
        expect(a).toBeGreaterThanOrEqual(1);
        expect(a).toBeLessThanOrEqual(5);
        expect(b).toBeLessThanOrEqual(10);
      } else {
        expect(q.answer).toBeLessThanOrEqual(100);
      }
    }
    expect(sawTimes).toBe(true);
  });

  it('hard uses tables to 12 and exact division', () => {
    let sawDivision = false;
    for (let seed = 1; seed <= 300; seed++) {
      const q = makeQuestion('hard', seeded(seed));
      if (q.prompt.includes('÷')) {
        sawDivision = true;
        const [dividend, divisor] = q.prompt.split(' ÷ ').map(Number);
        expect(dividend % divisor).toBe(0);
        expect(divisor).toBeLessThanOrEqual(12);
      } else {
        const [a, b] = q.prompt.split(' × ').map(Number);
        expect(a).toBeLessThanOrEqual(12);
        expect(b).toBeLessThanOrEqual(12);
      }
    }
    expect(sawDivision).toBe(true);
  });

  it('is deterministic for the same random source', () => {
    expect(makeQuiz('hard', seeded(12))).toEqual(makeQuiz('hard', seeded(12)));
  });
});

describe('quick maths quiz rules', () => {
  it('has 10 questions', () => {
    expect(makeQuiz('easy', seeded(1))).toHaveLength(QUESTION_COUNT);
    expect(QUESTION_COUNT).toBe(10);
  });

  it('wins with 6 or more right and scores 10 per right answer', () => {
    expect(isWon(5)).toBe(false);
    expect(isWon(6)).toBe(true);
    expect(scoreFor(0)).toBe(0);
    expect(scoreFor(7)).toBe(70);
    expect(scoreFor(10)).toBe(100);
  });
});
