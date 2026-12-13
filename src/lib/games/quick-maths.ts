import type { Level } from '@/components/games/types';

export type Random = () => number;

export interface MathQuestion {
  prompt: string;
  answer: number;
  /** Four different non-negative numbers; exactly one equals `answer`. */
  choices: number[];
}

export const QUESTION_COUNT = 10;
export const CHOICE_COUNT = 4;
const WIN_AT = 6;

function int(random: Random, min: number, max: number): number {
  return min + Math.min(Math.floor(random() * (max - min + 1)), max - min);
}

function shuffle<T>(items: readonly T[], random: Random): T[] {
  const out = [...items];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.min(Math.floor(random() * (i + 1)), i);
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

interface Sum {
  prompt: string;
  answer: number;
}

function easySum(random: Random): Sum {
  if (random() < 0.5) {
    const a = int(random, 1, 19);
    const b = int(random, 1, 20 - a);
    return { prompt: `${a} + ${b}`, answer: a + b };
  }
  const a = int(random, 2, 20);
  const b = int(random, 1, a);
  return { prompt: `${a} − ${b}`, answer: a - b };
}

function mediumSum(random: Random): Sum {
  const kind = random();
  if (kind < 0.35) {
    const a = int(random, 1, 99);
    const b = int(random, 1, 100 - a);
    return { prompt: `${a} + ${b}`, answer: a + b };
  }
  if (kind < 0.6) {
    const a = int(random, 2, 100);
    const b = int(random, 1, a);
    return { prompt: `${a} − ${b}`, answer: a - b };
  }
  const a = int(random, 1, 5);
  const b = int(random, 1, 10);
  return { prompt: `${a} × ${b}`, answer: a * b };
}

function hardSum(random: Random): Sum {
  if (random() < 0.5) {
    const a = int(random, 1, 12);
    const b = int(random, 1, 12);
    return { prompt: `${a} × ${b}`, answer: a * b };
  }
  const divisor = int(random, 1, 12);
  const quotient = int(random, 1, 12);
  return { prompt: `${divisor * quotient} ÷ ${divisor}`, answer: quotient };
}

const GENERATORS: Record<Level, (random: Random) => Sum> = {
  easy: easySum,
  medium: mediumSum,
  hard: hardSum,
};

/** Three wrong answers near the right one, never negative and never repeated. */
function wrongChoices(answer: number, random: Random): number[] {
  const deltas: number[] = [];
  for (let d = 1; d <= 12; d++) {
    if (answer - d >= 0) deltas.push(-d);
    deltas.push(d);
  }
  return shuffle(deltas, random)
    .slice(0, CHOICE_COUNT - 1)
    .map((d) => answer + d);
}

export function makeQuestion(level: Level, random: Random = Math.random): MathQuestion {
  const sum = GENERATORS[level](random);
  const choices = shuffle([sum.answer, ...wrongChoices(sum.answer, random)], random);
  return { prompt: sum.prompt, answer: sum.answer, choices };
}

export function makeQuiz(level: Level, random: Random = Math.random): MathQuestion[] {
  return Array.from({ length: QUESTION_COUNT }, () => makeQuestion(level, random));
}

export function scoreFor(right: number): number {
  return right * 10;
}

export function isWon(right: number): boolean {
  return right >= WIN_AT;
}
