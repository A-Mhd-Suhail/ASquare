/**
 * The reported bug: an addition lesson for Class 4 showed a stock "3 + 2 = 5" picture while the
 * teacher spoke about 23, 45 and 12 apples, and then asked "How many apples in total?" with 70 or 80.
 */
import { describe, expect, it } from 'vitest';
import { storyboard } from '@/lib/animation/storyboard';
import { answerableFromStep } from '@/lib/scene/validate';
import { StepSchema, type Step } from '@/lib/scene/schema';

const step = (say: string, extra: Record<string, unknown> = {}): Step => StepSchema.parse({ say, actions: [], ...extra });

const lesson = [
  step('Show 23 apples as two groups: 20 and 3.'),
  step('Show 45 apples as four tens and five ones.'),
  step('Show 12 apples as one ten and two ones.'),
  step('Now add them together and count all the apples.'),
];

describe('a stock example never contradicts the teacher', () => {
  it('draws no 3 + 2 picture over a lesson about 23, 45 and 12', () => {
    const cards = storyboard({ request: 'addition', grade: 'c4', steps: lesson, cursor: 3, source: 'ai' });
    expect(cards.filter((c) => c.params.numbers?.join() === '3,2')).toEqual([]);
  });

  it('still draws 3 + 2 when the teacher is teaching 3 + 2', () => {
    const steps = [step('Here are 3 apples.'), step('Add 2 more apples.'), step('Now count: 3 + 2 = 5.')];
    const cards = storyboard({ request: 'addition', grade: 'c1', steps, cursor: 2, source: 'ai' });
    expect(cards.some((c) => c.params.numbers?.join() === '3,2')).toBe(true);
  });
});

describe('a check question must be answerable from the step', () => {
  const asking = (say: string, choices: string[], answerIndex: number) =>
    step(say, { check: { question: 'How many apples in total?', choices, answerIndex } });

  it('rejects the reported question: 80 cannot come from "12 as one ten and two ones"', () => {
    expect(answerableFromStep(asking('Show 12 apples as one ten and two ones.', ['70', '80'], 1))).toBe(false);
  });

  it('accepts a total that is the sum of numbers taught in the step', () => {
    expect(answerableFromStep(asking('We have 5 apples and 3 more apples.', ['7', '8'], 1))).toBe(true);
  });

  it('ignores questions that name their own numbers', () => {
    const named = step('Add them.', { check: { question: 'What is 23 + 45 in total?', choices: ['68', '70'], answerIndex: 0 } });
    expect(answerableFromStep(named)).toBe(true);
  });
});
