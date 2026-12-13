import { describe, expect, it } from 'vitest';
import {
  CLEAR_POINTS,
  SHAPE_LABELS,
  SHAPE_NAMES,
  SIZE,
  TRAY_SIZE,
  type Grid,
  type ShapeName,
  anyFits,
  canPlaceAnywhere,
  emptyGrid,
  fits,
  place,
  randomShapes,
  targetFor,
} from '@/lib/games/block-fit';

const fixed = (value: number) => () => value;

/** Fills every cell except the ones listed as [row, col]. */
function fullExcept(open: [number, number][]): Grid {
  const grid = Array.from({ length: SIZE * SIZE }, () => true);
  for (const [r, c] of open) grid[r * SIZE + c] = false;
  return grid;
}

/** Builds a grid with only the listed cells filled. */
function gridWith(filled: [number, number][]): Grid {
  const grid = emptyGrid();
  for (const [r, c] of filled) grid[r * SIZE + c] = true;
  return grid;
}

function countFilled(grid: Grid): number {
  return grid.filter(Boolean).length;
}

describe('targets', () => {
  it('needs 100, 200 and 300 points', () => {
    expect(targetFor('easy')).toBe(100);
    expect(targetFor('medium')).toBe(200);
    expect(targetFor('hard')).toBe(300);
  });
});

describe('shapes', () => {
  it('has a readable label for every shape', () => {
    for (const shape of SHAPE_NAMES) {
      expect(SHAPE_LABELS[shape].length).toBeGreaterThan(3);
    }
  });

  it('randomShapes gives the tray size and only known shapes', () => {
    const shapes = randomShapes(fixed(0.5));
    expect(shapes).toHaveLength(TRAY_SIZE);
    for (const shape of shapes) expect(SHAPE_NAMES).toContain(shape);
  });

  it('randomShapes is deterministic for a given random source', () => {
    expect(randomShapes(fixed(0.3))).toEqual(randomShapes(fixed(0.3)));
  });
});

describe('fits', () => {
  it('accepts a shape inside the board on empty cells', () => {
    expect(fits(emptyGrid(), 'tee', 0, 0)).toBe(true);
    expect(fits(emptyGrid(), 'square', SIZE - 2, SIZE - 2)).toBe(true);
  });

  it('rejects a shape that runs off the right or bottom edge', () => {
    expect(fits(emptyGrid(), 'bar3', 0, SIZE - 2)).toBe(false);
    expect(fits(emptyGrid(), 'column3', SIZE - 2, 0)).toBe(false);
  });

  it('rejects a shape that overlaps a filled cell', () => {
    const grid = emptyGrid();
    grid[1 * SIZE + 1] = true;
    expect(fits(grid, 'dot', 1, 1)).toBe(false);
    expect(fits(grid, 'bar2', 1, 0)).toBe(false);
  });
});

describe('anyFits', () => {
  it('is true on an empty board for every shape', () => {
    for (const shape of SHAPE_NAMES) {
      expect(canPlaceAnywhere(emptyGrid(), shape)).toBe(true);
    }
  });

  it('is false when only one single cell is open and no single-cell shape is offered', () => {
    const grid = fullExcept([[3, 3]]);
    expect(anyFits(grid, ['bar2', 'square', 'tee'])).toBe(false);
    expect(anyFits(grid, ['dot', 'bar2'])).toBe(true);
  });

  it('is false for an empty tray', () => {
    expect(anyFits(emptyGrid(), [])).toBe(false);
  });
});

describe('place', () => {
  it('returns null when the shape does not fit', () => {
    expect(place(emptyGrid(), 'bar3', 0, SIZE - 1)).toBeNull();
  });

  it('fills exactly the shape cells and scores one point per block', () => {
    const result = place(emptyGrid(), 'corner', 2, 3);
    expect(result).not.toBeNull();
    expect(countFilled(result?.grid ?? [])).toBe(3);
    expect(result?.grid[2 * SIZE + 3]).toBe(true);
    expect(result?.grid[3 * SIZE + 3]).toBe(true);
    expect(result?.grid[3 * SIZE + 4]).toBe(true);
    expect(result?.linesCleared).toBe(0);
    expect(result?.points).toBe(3);
  });

  it('clears a row that becomes full and scores the bonus', () => {
    // Only row 0 is filled, except the last cell, which a single square fills.
    const filled: [number, number][] = [];
    for (let c = 0; c < SIZE - 1; c++) filled.push([0, c]);
    const result = place(gridWith(filled), 'dot', 0, SIZE - 1);
    expect(result?.linesCleared).toBe(1);
    expect(result?.points).toBe(1 + CLEAR_POINTS);
    expect(countFilled(result?.grid ?? [])).toBe(0);
  });

  it('clears a column that becomes full', () => {
    const filled: [number, number][] = [];
    for (let r = 0; r < SIZE - 1; r++) filled.push([r, 4]);
    const result = place(gridWith(filled), 'dot', SIZE - 1, 4);
    expect(result?.linesCleared).toBe(1);
    expect(countFilled(result?.grid ?? [])).toBe(0);
  });

  it('clears a row and a column together when both complete', () => {
    // Row 0 and column 0 are filled except cell (0,0), which one square fills.
    const filled: [number, number][] = [];
    for (let i = 1; i < SIZE; i++) {
      filled.push([0, i]);
      filled.push([i, 0]);
    }
    const result = place(gridWith(filled), 'dot', 0, 0);
    expect(result?.linesCleared).toBe(2);
    expect(result?.points).toBe(1 + 2 * CLEAR_POINTS);
    expect(countFilled(result?.grid ?? [])).toBe(0);
  });

  it('keeps lines that are not full', () => {
    const filled: [number, number][] = [];
    for (let c = 0; c < SIZE - 2; c++) filled.push([0, c]);
    const result = place(gridWith(filled), 'dot', 0, SIZE - 1);
    expect(result?.linesCleared).toBe(0);
    expect(countFilled(result?.grid ?? [])).toBe(SIZE - 1);
  });

  it('does not change the input grid', () => {
    const grid = emptyGrid();
    place(grid, 'square', 0, 0);
    expect(countFilled(grid)).toBe(0);
  });
});

describe('a full game of greedy placements', () => {
  it('always ends with a loss or a win and never loops forever', () => {
    let grid = emptyGrid();
    let points = 0;
    let steps = 0;
    let tray: ShapeName[] = randomShapes(fixed(0.77));
    while (steps < 500 && anyFits(grid, tray)) {
      steps++;
      const shape = tray.find((s) => canPlaceAnywhere(grid, s));
      if (!shape) break;
      let placed: ReturnType<typeof place> = null;
      for (let r = 0; r < SIZE && !placed; r++) {
        for (let c = 0; c < SIZE && !placed; c++) placed = place(grid, shape, r, c);
      }
      if (!placed) break;
      grid = placed.grid;
      points += placed.points;
      tray = tray.filter((s) => s !== shape);
      if (tray.length === 0) tray = randomShapes(fixed(0.77 + steps * 0.01));
    }
    expect(steps).toBeLessThan(500);
    expect(points).toBeGreaterThan(0);
  });
});
