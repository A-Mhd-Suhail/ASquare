import type { Level } from '@/components/games/types';

/** Row and column offsets from the top-left cell of a shape. */
export type Offset = readonly [number, number];

export const SHAPES = {
  dot: [[0, 0]],
  bar2: [[0, 0], [0, 1]],
  bar3: [[0, 0], [0, 1], [0, 2]],
  column3: [[0, 0], [1, 0], [2, 0]],
  square: [[0, 0], [0, 1], [1, 0], [1, 1]],
  corner: [[0, 0], [1, 0], [1, 1]],
  tee: [[0, 0], [0, 1], [0, 2], [1, 1]],
} satisfies Record<string, Offset[]>;

export type ShapeName = keyof typeof SHAPES;

export const SHAPE_NAMES = Object.keys(SHAPES) as ShapeName[];

export const SHAPE_LABELS: Record<ShapeName, string> = {
  dot: 'single square',
  bar2: 'two squares in a row',
  bar3: 'three squares in a row',
  column3: 'three squares in a column',
  square: 'two by two square',
  corner: 'corner of three',
  tee: 'T shape of four',
};
export const SIZE = 8;
export const TRAY_SIZE = 3;
export const CLEAR_POINTS = 10;

/** A flat board in reading order. true means the cell is filled. */
export type Grid = boolean[];

export function targetFor(level: Level): number {
  if (level === 'hard') return 300;
  if (level === 'medium') return 200;
  return 100;
}

export function emptyGrid(): Grid {
  return Array.from({ length: SIZE * SIZE }, () => false);
}

export function randomShapes(random: () => number, count = TRAY_SIZE): ShapeName[] {
  return Array.from({ length: count }, () => {
    const index = Math.min(SHAPE_NAMES.length - 1, Math.floor(random() * SHAPE_NAMES.length));
    return SHAPE_NAMES[index] ?? SHAPE_NAMES[0] ?? 'dot';
  });
}

/** True when every cell of the shape lands on an empty square with its top-left at (row, col). */
export function fits(grid: Grid, shape: ShapeName, row: number, col: number): boolean {
  return SHAPES[shape].every(([dr, dc]) => {
    const r = row + dr;
    const c = col + dc;
    if (r < 0 || c < 0 || r >= SIZE || c >= SIZE) return false;
    return !grid[r * SIZE + c];
  });
}

export function canPlaceAnywhere(grid: Grid, shape: ShapeName): boolean {
  for (let row = 0; row < SIZE; row++) {
    for (let col = 0; col < SIZE; col++) {
      if (fits(grid, shape, row, col)) return true;
    }
  }
  return false;
}

/** True when at least one of the given shapes can still be placed. */
export function anyFits(grid: Grid, shapes: readonly ShapeName[]): boolean {
  return shapes.some((shape) => canPlaceAnywhere(grid, shape));
}

export interface Placement {
  grid: Grid;
  linesCleared: number;
  points: number;
}

/**
 * Places a shape and clears any rows and columns that became full.
 * Returns null if the shape does not fit at that position.
 */
export function place(grid: Grid, shape: ShapeName, row: number, col: number): Placement | null {
  if (!fits(grid, shape, row, col)) return null;

  const next = [...grid];
  for (const [dr, dc] of SHAPES[shape]) {
    next[(row + dr) * SIZE + (col + dc)] = true;
  }

  const fullRows: number[] = [];
  const fullCols: number[] = [];
  for (let r = 0; r < SIZE; r++) {
    if (Array.from({ length: SIZE }, (_, c) => next[r * SIZE + c]).every(Boolean)) fullRows.push(r);
  }
  for (let c = 0; c < SIZE; c++) {
    if (Array.from({ length: SIZE }, (_, r) => next[r * SIZE + c]).every(Boolean)) fullCols.push(c);
  }

  for (const r of fullRows) {
    for (let c = 0; c < SIZE; c++) next[r * SIZE + c] = false;
  }
  for (const c of fullCols) {
    for (let r = 0; r < SIZE; r++) next[r * SIZE + c] = false;
  }

  const linesCleared = fullRows.length + fullCols.length;
  return {
    grid: next,
    linesCleared,
    points: SHAPES[shape].length + linesCleared * CLEAR_POINTS,
  };
}
