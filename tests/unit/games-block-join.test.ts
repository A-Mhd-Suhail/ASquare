import { describe, expect, it } from 'vitest';
import {
  addTile,
  canMove,
  emptyBoard,
  goalFor,
  hasGoal,
  newBoard,
  slide,
  swipeDirection,
  type Board,
} from '@/lib/games/block-join';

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

/** Builds a board from four rows of values. */
function board(rows: number[][]): Board {
  return rows.flat();
}

describe('block join slide', () => {
  it('slides tiles left and merges equal neighbours once', () => {
    const start = board([
      [2, 2, 2, 2],
      [0, 0, 0, 0],
      [0, 0, 0, 0],
      [0, 0, 0, 0],
    ]);
    const result = slide(start, 'left');
    expect(result.board.slice(0, 4)).toEqual([4, 4, 0, 0]);
    expect(result.gained).toBe(8);
    expect(result.moved).toBe(true);
  });

  it('does not merge a tile that already merged in the same move', () => {
    const result = slide(board([[2, 2, 4, 0], [0, 0, 0, 0], [0, 0, 0, 0], [0, 0, 0, 0]]), 'left');
    expect(result.board.slice(0, 4)).toEqual([4, 4, 0, 0]);
    expect(result.gained).toBe(4);
  });

  it('slides right, up and down', () => {
    const start = board([
      [2, 0, 0, 0],
      [2, 0, 0, 0],
      [0, 0, 0, 0],
      [4, 0, 0, 0],
    ]);
    expect(slide(start, 'right').board.filter((_, k) => k % 4 === 3)).toEqual([2, 2, 0, 4]);
    expect(slide(start, 'up').board.filter((_, k) => k % 4 === 0)).toEqual([4, 4, 0, 0]);
    expect(slide(start, 'down').board.filter((_, k) => k % 4 === 0)).toEqual([0, 0, 4, 4]);
  });

  it('reports no movement when nothing can slide or merge', () => {
    const packed = board([
      [2, 4, 8, 16],
      [4, 8, 16, 32],
      [8, 16, 32, 64],
      [16, 32, 64, 128],
    ]);
    const result = slide(packed, 'left');
    expect(result.moved).toBe(false);
    expect(result.gained).toBe(0);
  });
});

describe('block join spawning and end state', () => {
  it('starts with two tiles and spawns one more after a move', () => {
    const start = newBoard(seeded(1));
    expect(start.filter((v) => v !== 0)).toHaveLength(2);
    const after = addTile(emptyBoard(), seeded(2));
    expect(after.filter((v) => v !== 0)).toEqual([expect.any(Number)]);
    expect([2, 4]).toContain(after.find((v) => v !== 0));
  });

  it('is deterministic for the same random source', () => {
    expect(newBoard(seeded(5))).toEqual(newBoard(seeded(5)));
  });

  it('detects when no move is possible and when a merge is still available', () => {
    const stuck = board([
      [2, 4, 2, 4],
      [4, 2, 4, 2],
      [2, 4, 2, 4],
      [4, 2, 4, 2],
    ]);
    expect(canMove(stuck)).toBe(false);
    const merge = stuck.slice();
    merge[1] = 2;
    expect(canMove(merge)).toBe(true);
  });

  it('uses the goal for each level', () => {
    expect(goalFor('easy')).toBe(64);
    expect(goalFor('medium')).toBe(128);
    expect(goalFor('hard')).toBe(256);
    expect(hasGoal(board([[64, 0, 0, 0], [0, 0, 0, 0], [0, 0, 0, 0], [0, 0, 0, 0]]), 64)).toBe(true);
    expect(hasGoal(board([[32, 0, 0, 0], [0, 0, 0, 0], [0, 0, 0, 0], [0, 0, 0, 0]]), 64)).toBe(false);
  });
});

describe('block join swipes', () => {
  it('turns a long enough drag into the dominant direction', () => {
    expect(swipeDirection(-60, 5)).toBe('left');
    expect(swipeDirection(60, -5)).toBe('right');
    expect(swipeDirection(3, -50)).toBe('up');
    expect(swipeDirection(-4, 40)).toBe('down');
  });

  it('ignores short drags', () => {
    expect(swipeDirection(10, 10)).toBeNull();
  });
});
