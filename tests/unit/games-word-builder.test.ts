import { describe, expect, it } from 'vitest';
import type { Level } from '@/components/games/types';
import {
  ROUNDS,
  WIN_AT,
  WORDS,
  isSpelledCorrectly,
  outcome,
  pickWords,
  scrambleLetters,
} from '@/lib/games/word-builder';

const LEVELS: Level[] = ['easy', 'medium', 'hard'];
const LENGTHS: Record<Level, [number, number]> = {
  easy: [3, 4],
  medium: [5, 6],
  hard: [7, 9],
};

const fixed = (value: number) => () => value;

describe('word lists', () => {
  it.each(LEVELS)('%s has at least 30 unique words of the right length', (level) => {
    const words = WORDS[level].map((entry) => entry.word);
    const [min, max] = LENGTHS[level];
    expect(words.length).toBeGreaterThanOrEqual(30);
    expect(new Set(words).size).toBe(words.length);
    for (const word of words) {
      expect(word).toMatch(/^[a-z]+$/);
      expect(word.length).toBeGreaterThanOrEqual(min);
      expect(word.length).toBeLessThanOrEqual(max);
    }
  });

  it.each(LEVELS)('%s hints are filled in and never give the word away', (level) => {
    for (const { word, hint } of WORDS[level]) {
      expect(hint.trim().length).toBeGreaterThan(5);
      expect(new RegExp(`\\b${word}\\b`, 'i').test(hint)).toBe(false);
    }
  });

  it('every word uses at least two different letters so a shuffle can differ', () => {
    for (const level of LEVELS) {
      for (const { word } of WORDS[level]) {
        expect(new Set(word.split('')).size).toBeGreaterThan(1);
      }
    }
  });
});

describe('pickWords', () => {
  it.each(LEVELS)('returns %s rounds of distinct words from that level', (level) => {
    const picked = pickWords(level, fixed(0.37));
    expect(picked).toHaveLength(ROUNDS);
    expect(new Set(picked.map((p) => p.word)).size).toBe(ROUNDS);
    for (const entry of picked) {
      expect(WORDS[level]).toContainEqual(entry);
    }
  });

  it('is deterministic for a given random source', () => {
    const a = pickWords('easy', fixed(0.2)).map((p) => p.word);
    const b = pickWords('easy', fixed(0.2)).map((p) => p.word);
    expect(a).toEqual(b);
  });
});

describe('scrambleLetters', () => {
  const samples = [...WORDS.easy, ...WORDS.medium, ...WORDS.hard].map((e) => e.word);

  it.each([0, 0.25, 0.5, 0.999])('keeps the same letters and differs from the word (random %s)', (value) => {
    for (const word of samples) {
      const letters = scrambleLetters(word, fixed(value));
      expect(letters.join('')).not.toBe(word);
      expect([...letters].sort()).toEqual(word.split('').sort());
    }
  });

  it('shuffles with a varied random source', () => {
    let seed = 7;
    const rng = () => {
      seed = (seed * 16807) % 2147483647;
      return seed / 2147483647;
    };
    for (const word of samples) {
      const letters = scrambleLetters(word, rng);
      expect(letters.join('')).not.toBe(word);
      expect(letters).toHaveLength(word.length);
    }
  });
});

describe('isSpelledCorrectly', () => {
  it('accepts only the exact spelling', () => {
    expect(isSpelledCorrectly('apple', 'apple')).toBe(true);
    expect(isSpelledCorrectly('aplle', 'apple')).toBe(false);
    expect(isSpelledCorrectly('appl', 'apple')).toBe(false);
    expect(isSpelledCorrectly('APPLE', 'apple')).toBe(false);
  });
});

describe('outcome', () => {
  it('wins at 4 or more solved words', () => {
    expect(outcome(WIN_AT)).toEqual({ won: true, score: WIN_AT * 10 });
    expect(outcome(ROUNDS)).toEqual({ won: true, score: ROUNDS * 10 });
  });

  it('loses with 3 or fewer solved words', () => {
    expect(outcome(WIN_AT - 1).won).toBe(false);
    expect(outcome(0)).toEqual({ won: false, score: 0 });
  });
});
