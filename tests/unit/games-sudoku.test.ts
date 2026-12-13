import { describe, expect, it } from 'vitest';
import { countSolutions, generateSudoku, givenCount, isSolved, scoreFor, solve, type Grid } from '@/lib/games/sudoku';
import type { Level } from '@/components/games/types';

/** Small seeded generator so every test run builds the same puzzles. */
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

function isValidComplete(grid: Grid, size: number, boxRows: number, boxCols: number): boolean {
  const ok = (cells: number[]) => [...cells].sort((a, b) => a - b).join(',') === Array.from({ length: size }, (_, i) => i + 1).join(',');
  for (let i = 0; i < size; i++) {
    if (!ok(grid[i])) return false;
    if (!ok(grid.map((row) => row[i]))) return false;
  }
  for (let br = 0; br < size; br += boxRows) {
    for (let bc = 0; bc < size; bc += boxCols) {
      const cells: number[] = [];
      for (let r = br; r < br + boxRows; r++) for (let c = bc; c < bc + boxCols; c++) cells.push(grid[r][c]);
      if (!ok(cells)) return false;
    }
  }
  return true;
}

describe('sudoku generation', () => {
  const levels: Level[] = ['easy', 'medium', 'hard'];

  it.each(levels)('%s puzzle has exactly one solution', (level) => {
    for (const seed of [1, 7, 42]) {
      const { spec, puzzle } = generateSudoku(level, seeded(seed));
      expect(countSolutions(puzzle, spec, 2)).toBe(1);
      const solved = solve(puzzle, spec);
      expect(solved).not.toBeNull();
    }
  });

  it.each(levels)('%s solution is a valid complete grid that agrees with the givens', (level) => {
    const { spec, puzzle, solution } = generateSudoku(level, seeded(3));
    expect(isValidComplete(solution, spec.size, spec.boxRows, spec.boxCols)).toBe(true);
    puzzle.forEach((row, r) => row.forEach((v, c) => {
      if (v !== 0) expect(v).toBe(solution[r][c]);
    }));
    expect(solve(puzzle, spec)).toEqual(solution);
  });

  it('uses 4x4 for easy and 6x6 with 2x3 boxes for medium and hard', () => {
    expect(generateSudoku('easy', seeded(5)).spec).toEqual({ size: 4, boxRows: 2, boxCols: 2 });
    expect(generateSudoku('medium', seeded(5)).spec).toEqual({ size: 6, boxRows: 2, boxCols: 3 });
    expect(generateSudoku('hard', seeded(5)).spec).toEqual({ size: 6, boxRows: 2, boxCols: 3 });
  });

  it('hard has fewer givens than medium', () => {
    const medium = givenCount(generateSudoku('medium', seeded(11)).puzzle);
    const hard = givenCount(generateSudoku('hard', seeded(11)).puzzle);
    expect(hard).toBeLessThan(medium);
  });

  it('is deterministic for the same random source', () => {
    expect(generateSudoku('medium', seeded(9))).toEqual(generateSudoku('medium', seeded(9)));
  });
});

describe('sudoku helpers', () => {
  it('detects a solved board and ignores a wrong one', () => {
    const { puzzle, solution } = generateSudoku('easy', seeded(2));
    expect(isSolved(solution, solution)).toBe(true);
    expect(isSolved(puzzle, solution)).toBe(false);
  });

  it('scores 100 minus 5 per mistake, never below 10', () => {
    expect(scoreFor(0)).toBe(100);
    expect(scoreFor(3)).toBe(85);
    expect(scoreFor(18)).toBe(10);
    expect(scoreFor(50)).toBe(10);
  });
});
