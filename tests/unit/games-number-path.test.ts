import { describe, expect, it } from 'vitest';
import {
  generateNumberPath,
  hasMove,
  isComplete,
  isValidPath,
  neighbours,
  scoreFor,
  startPath,
  stepPath,
  undoPath,
  type NumberPathPuzzle,
} from '@/lib/games/number-path';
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

/** Plays the stored solution step by step through stepPath. */
function playSolution(puzzle: NumberPathPuzzle): number[] | null {
  let path = startPath(puzzle);
  for (const square of puzzle.order.slice(1)) {
    const result = stepPath(puzzle, path, square);
    if (!result.ok) return null;
    path = result.path;
  }
  return path;
}

/** Every Hamiltonian path that starts on the square holding 1. */
function allPaths(puzzle: NumberPathPuzzle): number[][] {
  const total = puzzle.size * puzzle.size;
  const out: number[][] = [];
  const walk = (path: number[]) => {
    if (path.length === total) {
      out.push([...path]);
      return;
    }
    for (const next of neighbours(puzzle.size, path[path.length - 1])) {
      if (path.includes(next)) continue;
      path.push(next);
      walk(path);
      path.pop();
    }
  };
  walk([puzzle.order[0]]);
  return out;
}

const SNAKE: NumberPathPuzzle = {
  size: 3,
  order: [0, 1, 2, 5, 4, 3, 6, 7, 8],
  shown: [1, 0, 0, 0, 0, 0, 0, 0, 9],
};

describe('number path generation', () => {
  const sizes: Record<Level, number> = { easy: 3, medium: 4, hard: 5 };

  it.each(['easy', 'medium', 'hard'] as Level[])('%s builds a full connected path with numbers in order', (level) => {
    const puzzle = generateNumberPath(level, seeded(4));
    expect(puzzle.size).toBe(sizes[level]);
    const total = puzzle.size * puzzle.size;
    expect(new Set(puzzle.order).size).toBe(total);
    for (let i = 1; i < total; i++) {
      expect(neighbours(puzzle.size, puzzle.order[i - 1])).toContain(puzzle.order[i]);
    }
    expect(isValidPath(puzzle, puzzle.order)).toBe(true);
  });

  it.each(['easy', 'medium', 'hard'] as Level[])('%s shows 1 and N plus a few other numbers', (level) => {
    const puzzle = generateNumberPath(level, seeded(8));
    const total = puzzle.size * puzzle.size;
    const shownNumbers = puzzle.shown.filter((n) => n !== 0);
    expect(shownNumbers).toContain(1);
    expect(shownNumbers).toContain(total);
    expect(shownNumbers.length).toBeGreaterThan(1);
    expect(shownNumbers.length).toBeLessThan(total / 2);
  });

  it('is deterministic for the same random source', () => {
    expect(generateNumberPath('hard', seeded(2))).toEqual(generateNumberPath('hard', seeded(2)));
  });
});

describe('number path stepping', () => {
  it('accepts the stored solution step by step', () => {
    const puzzle = generateNumberPath('medium', seeded(6));
    const played = playSolution(puzzle);
    expect(played).not.toBeNull();
    expect(isComplete(puzzle, played as number[])).toBe(true);
  });

  it('accepts every valid path that keeps the shown numbers in place', () => {
    const valid = allPaths(SNAKE).filter((path) => isValidPath(SNAKE, path));
    expect(valid.length).toBeGreaterThan(1);
    for (const path of valid) {
      let current = startPath(SNAKE);
      for (const square of path.slice(1)) {
        const result = stepPath(SNAKE, current, square);
        expect(result.ok).toBe(true);
        if (result.ok) current = result.path;
      }
      expect(current).toEqual(path);
    }
  });

  it('rejects non-neighbour squares', () => {
    expect(stepPath(SNAKE, [0], 8).ok).toBe(false);
  });

  it('rejects a shown square whose number is not the next one', () => {
    // Head is square 7; square 8 shows 9 but the next number after 4 squares is 5.
    expect(stepPath(SNAKE, [0, 3, 6, 7], 8).ok).toBe(false);
    // With 8 squares already placed, the next number is 9 and square 8 shows it.
    expect(stepPath(SNAKE, [0, 1, 2, 5, 4, 3, 6, 7], 8).ok).toBe(true);
  });

  it('rejects an empty square when the next number is shown elsewhere', () => {
    const puzzle: NumberPathPuzzle = { ...SNAKE, shown: [1, 0, 0, 0, 0, 0, 0, 0, 3] };
    // Path has 2 squares, so the next number is 3, which is shown on square 8.
    const result = stepPath(puzzle, [0, 1], 2);
    expect(result.ok).toBe(false);
    expect(stepPath(puzzle, [0, 1], 4).ok).toBe(false);
  });

  it('detects a dead end and undo never removes the start', () => {
    // Head is corner 0 with both neighbours (1 and 3) already on the path.
    const trapped = [1, 2, 5, 4, 3, 0];
    expect(hasMove(SNAKE, trapped)).toBe(false);
    expect(hasMove(SNAKE, [0])).toBe(true);
    expect(undoPath([0, 1, 2])).toEqual([0, 1]);
    expect(undoPath([0])).toEqual([0]);
  });
});

describe('number path score', () => {
  it('scores 100 minus 5 per undo, never below 10', () => {
    expect(scoreFor(0)).toBe(100);
    expect(scoreFor(4)).toBe(80);
    expect(scoreFor(40)).toBe(10);
  });
});
