import { describe, expect, it } from 'vitest';
import {
  emptyIndex,
  isSolved,
  movableTiles,
  neighbours,
  scoreFor,
  scramble,
  shuffleMovesFor,
  sizeFor,
  slide,
  solvedBoard,
} from '@/lib/games/slide-puzzle';

/** Solvability rule: odd widths need even inversions; even widths depend on the blank row. */
function isSolvable(board: number[], size: number): boolean {
  const tiles = board.filter((v) => v !== 0);
  let inversions = 0;
  for (let i = 0; i < tiles.length; i++) {
    for (let j = i + 1; j < tiles.length; j++) {
      if ((tiles[i] ?? 0) > (tiles[j] ?? 0)) inversions++;
    }
  }
  if (size % 2 === 1) return inversions % 2 === 0;
  const blankRowFromBottom = size - Math.floor(emptyIndex(board) / size);
  return (inversions + blankRowFromBottom) % 2 === 1;
}

function seeded(seed: number) {
  let s = seed;
  return () => {
    s = (s * 16807) % 2147483647;
    return s / 2147483647;
  };
}

describe('board basics', () => {
  it('uses 3x3 for easy and medium, 4x4 for hard', () => {
    expect(sizeFor('easy')).toBe(3);
    expect(sizeFor('medium')).toBe(3);
    expect(sizeFor('hard')).toBe(4);
  });

  it('gives medium a longer shuffle than easy', () => {
    expect(shuffleMovesFor('medium')).toBeGreaterThan(shuffleMovesFor('easy'));
    expect(shuffleMovesFor('hard')).toBeGreaterThan(shuffleMovesFor('medium'));
  });

  it('solved board ends with the empty square', () => {
    expect(solvedBoard(3)).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 0]);
    expect(isSolved(solvedBoard(4))).toBe(true);
    expect(isSolved([2, 1, 3, 4, 5, 6, 7, 8, 0])).toBe(false);
  });

  it('counts neighbours at corners, edges and the middle', () => {
    expect(neighbours(0, 3)).toHaveLength(2);
    expect(neighbours(1, 3)).toHaveLength(3);
    expect(neighbours(4, 3)).toHaveLength(4);
  });
});

describe('slide', () => {
  it('moves a neighbouring tile into the empty square', () => {
    const board = solvedBoard(3);
    expect(movableTiles(board, 3)).toEqual([5, 7]);
    expect(slide(board, 3, 7)).toEqual([1, 2, 3, 4, 5, 6, 7, 0, 8]);
  });

  it('refuses tiles that are not next to the empty square', () => {
    expect(slide(solvedBoard(3), 3, 0)).toBeNull();
  });
});

describe('scramble', () => {
  it.each([
    ['easy', 3],
    ['medium', 3],
    ['hard', 4],
  ] as const)('%s board is a permutation of the tiles', (level, size) => {
    const board = scramble(size, shuffleMovesFor(level), seeded(11));
    expect([...board].sort((a, b) => a - b)).toEqual(solvedBoard(size).sort((a, b) => a - b));
  });

  it('is never already solved', () => {
    for (let seed = 1; seed <= 40; seed++) {
      expect(isSolved(scramble(3, 0, seeded(seed)))).toBe(false);
      expect(isSolved(scramble(4, 20, seeded(seed)))).toBe(false);
    }
  });

  it('always produces a solvable board', () => {
    for (let seed = 1; seed <= 60; seed++) {
      expect(isSolvable(scramble(3, 20, seeded(seed)), 3)).toBe(true);
      expect(isSolvable(scramble(3, 60, seeded(seed)), 3)).toBe(true);
      expect(isSolvable(scramble(4, 120, seeded(seed)), 4)).toBe(true);
    }
  });

  it('is solvable even with a constant random source', () => {
    expect(isSolvable(scramble(3, 60, () => 0), 3)).toBe(true);
    expect(isSolvable(scramble(4, 120, () => 0.99), 4)).toBe(true);
  });
});

describe('scoreFor', () => {
  it('gives fewer points for more moves, with a floor', () => {
    expect(scoreFor(10)).toBeGreaterThan(scoreFor(40));
    expect(scoreFor(1000)).toBe(10);
  });
});
