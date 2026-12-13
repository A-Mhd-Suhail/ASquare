import type { Level } from '@/components/games/types';

/** 0 means an empty square. Rows and columns are zero-based. */
export type Grid = number[][];
export interface SudokuSpec {
  size: number;
  boxRows: number;
  boxCols: number;
}
export interface SudokuPuzzle {
  spec: SudokuSpec;
  puzzle: Grid;
  solution: Grid;
}
export type Random = () => number;

const CONFIG: Record<Level, { spec: SudokuSpec; givens: number }> = {
  easy: { spec: { size: 4, boxRows: 2, boxCols: 2 }, givens: 8 },
  medium: { spec: { size: 6, boxRows: 2, boxCols: 3 }, givens: 16 },
  hard: { spec: { size: 6, boxRows: 2, boxCols: 3 }, givens: 10 },
};

export function specFor(level: Level): SudokuSpec {
  return CONFIG[level].spec;
}

export function emptyGrid(size: number): Grid {
  return Array.from({ length: size }, () => Array<number>(size).fill(0));
}

function shuffle<T>(items: readonly T[], random: Random): T[] {
  const out = [...items];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.min(Math.floor(random() * (i + 1)), i);
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

function candidates(grid: Grid, spec: SudokuSpec, row: number, col: number): number[] {
  const used = new Set<number>();
  const boxTop = Math.floor(row / spec.boxRows) * spec.boxRows;
  const boxLeft = Math.floor(col / spec.boxCols) * spec.boxCols;
  for (let i = 0; i < spec.size; i++) {
    used.add(grid[row][i]);
    used.add(grid[i][col]);
  }
  for (let r = boxTop; r < boxTop + spec.boxRows; r++) {
    for (let c = boxLeft; c < boxLeft + spec.boxCols; c++) used.add(grid[r][c]);
  }
  const out: number[] = [];
  for (let v = 1; v <= spec.size; v++) if (!used.has(v)) out.push(v);
  return out;
}

/**
 * Depth-first search that always fills the most constrained empty square next.
 * Calls `visit` with each complete grid; stops early when `visit` returns true.
 */
function search(grid: Grid, spec: SudokuSpec, visit: (complete: Grid) => boolean, random?: Random): boolean {
  let best: { row: number; col: number; options: number[] } | null = null;
  for (let r = 0; r < spec.size; r++) {
    for (let c = 0; c < spec.size; c++) {
      if (grid[r][c] !== 0) continue;
      const options = candidates(grid, spec, r, c);
      if (options.length === 0) return false;
      if (!best || options.length < best.options.length) best = { row: r, col: c, options };
    }
  }
  if (!best) return visit(grid);
  const { row, col, options } = best;
  const order = random ? shuffle(options, random) : options;
  for (const v of order) {
    grid[row][col] = v;
    const stop = search(grid, spec, visit, random);
    grid[row][col] = 0;
    if (stop) return true;
  }
  return false;
}

function copy(grid: Grid): Grid {
  return grid.map((row) => [...row]);
}

/** Counts solutions, stopping once `limit` have been found. */
export function countSolutions(grid: Grid, spec: SudokuSpec, limit = 2): number {
  let count = 0;
  search(copy(grid), spec, () => {
    count++;
    return count >= limit;
  });
  return count;
}

/** Returns the first solution found, or null when the grid cannot be completed. */
export function solve(grid: Grid, spec: SudokuSpec): Grid | null {
  let found: Grid | null = null;
  search(copy(grid), spec, (complete) => {
    found = copy(complete);
    return true;
  });
  return found;
}

export function generateSudoku(level: Level, random: Random = Math.random): SudokuPuzzle {
  const { spec, givens } = CONFIG[level];
  let solution: Grid | null = null;
  search(
    emptyGrid(spec.size),
    spec,
    (complete) => {
      solution = copy(complete);
      return true;
    },
    random,
  );
  if (!solution) throw new Error('Could not build a sudoku grid');
  const full: Grid = solution;

  const puzzle = copy(full);
  let shown = spec.size * spec.size;
  for (const index of shuffle(
    Array.from({ length: spec.size * spec.size }, (_, i) => i),
    random,
  )) {
    if (shown <= givens) break;
    const row = Math.floor(index / spec.size);
    const col = index % spec.size;
    const value = puzzle[row][col];
    puzzle[row][col] = 0;
    if (countSolutions(puzzle, spec, 2) === 1) shown--;
    else puzzle[row][col] = value;
  }
  return { spec, puzzle, solution: full };
}

export function givenCount(grid: Grid): number {
  return grid.reduce((total, row) => total + row.filter((v) => v !== 0).length, 0);
}

export function isSolved(board: Grid, solution: Grid): boolean {
  return board.every((row, r) => row.every((v, c) => v === solution[r][c]));
}

/** 100 points, minus 5 per wrong entry, never below 10. */
export function scoreFor(mistakes: number): number {
  return Math.max(10, 100 - 5 * mistakes);
}
