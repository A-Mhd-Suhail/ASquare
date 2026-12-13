import type { Level } from '@/components/games/types';

export interface Pad {
  id: 'red' | 'green' | 'blue' | 'yellow';
  name: string;
  number: number;
}

/** Four pads. A sequence stores indexes into this list. */
export const PADS: Pad[] = [
  { id: 'red', name: 'Red', number: 1 },
  { id: 'green', name: 'Green', number: 2 },
  { id: 'blue', name: 'Blue', number: 3 },
  { id: 'yellow', name: 'Yellow', number: 4 },
];

export const LEAD_IN_MS = 300;
export const STEP_MS = 700;
export const LIGHT_MS = 450;

export function targetFor(level: Level): number {
  if (level === 'hard') return 10;
  if (level === 'medium') return 7;
  return 5;
}

export function randomPad(random: () => number): number {
  return Math.min(PADS.length - 1, Math.floor(random() * PADS.length));
}

/** Adds one more pad to the end of the sequence. */
export function extend(sequence: readonly number[], random: () => number): number[] {
  return [...sequence, randomPad(random)];
}

export interface Flash {
  pad: number;
  on: number;
  off: number;
}

/** When each pad lights up and goes dark, in milliseconds from the start of the showing phase. */
export function flashPlan(sequence: readonly number[]): Flash[] {
  return sequence.map((pad, i) => {
    const on = LEAD_IN_MS + i * STEP_MS;
    return { pad, on, off: on + LIGHT_MS };
  });
}

/** Milliseconds from the start of the showing phase until the player may tap. */
export function inputStartsAt(sequence: readonly number[]): number {
  return LEAD_IN_MS + sequence.length * STEP_MS;
}

export type Judgement = 'wrong' | 'continue' | 'round-complete';

/** Checks one tap against the sequence the player has entered so far. */
export function judgeTap(sequence: readonly number[], entered: readonly number[], pad: number): Judgement {
  if (pad !== sequence[entered.length]) return 'wrong';
  return entered.length + 1 === sequence.length ? 'round-complete' : 'continue';
}

export function scoreFor(steps: number): number {
  return steps * 10;
}
