import type { Level } from '@/components/games/types';

export type Random = () => number;

/**
 * A square grid whose squares are numbered 1..N (N = squares) along one path
 * of orthogonally adjacent squares. Some numbers are shown; the player fills
 * in the rest by stepping from square to square.
 */
export interface NumberPathPuzzle {
  size: number;
  /** order[k] is the square index holding the number k + 1 in the stored solution. */
  order: number[];
  /** shown[square] is the revealed number on that square, or 0 when hidden. */
  shown: number[];
}

export type StepResult = { ok: true; path: number[] } | { ok: false; reason: string };

const CONFIG: Record<Level, { size: number; reveal: number }> = {
  easy: { size: 3, reveal: 4 },
  medium: { size: 4, reveal: 4 },
  hard: { size: 5, reveal: 5 },
};

function shuffle<T>(items: readonly T[], random: Random): T[] {
  const out = [...items];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.min(Math.floor(random() * (i + 1)), i);
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

export function neighbours(size: number, square: number): number[] {
  const row = Math.floor(square / size);
  const col = square % size;
  const out: number[] = [];
  if (row > 0) out.push(square - size);
  if (row < size - 1) out.push(square + size);
  if (col > 0) out.push(square - 1);
  if (col < size - 1) out.push(square + 1);
  return out;
}

/** Random path that visits every square once, found by depth-first search with restarts. */
export function randomFullPath(size: number, random: Random): number[] {
  const total = size * size;
  for (let attempt = 0; attempt < 200; attempt++) {
    const visited = Array<boolean>(total).fill(false);
    const path: number[] = [Math.min(Math.floor(random() * total), total - 1)];
    visited[path[0]] = true;
    let budget = 20000;
    const extend = (): boolean => {
      if (path.length === total) return true;
      if (--budget < 0) return false;
      for (const next of shuffle(neighbours(size, path[path.length - 1]), random)) {
        if (visited[next]) continue;
        visited[next] = true;
        path.push(next);
        if (extend()) return true;
        path.pop();
        visited[next] = false;
      }
      return false;
    };
    if (extend()) return path;
  }
  throw new Error('Could not build a number path');
}

export function generateNumberPath(level: Level, random: Random = Math.random): NumberPathPuzzle {
  const { size, reveal } = CONFIG[level];
  const total = size * size;
  const order = randomFullPath(size, random);
  const shown = Array<number>(total).fill(0);
  // Always show 1 and N so the start and finish are clear; the rest are random.
  const middle = shuffle(
    Array.from({ length: total - 2 }, (_, i) => i + 2),
    random,
  ).slice(0, reveal - 2);
  for (const n of [1, total, ...middle]) shown[order[n - 1]] = n;
  return { size, order, shown };
}

/** The starting path: just the square holding 1. */
export function startPath(puzzle: NumberPathPuzzle): number[] {
  return [puzzle.order[0]];
}

/** Tries to extend the path by tapping `square`. */
export function stepPath(puzzle: NumberPathPuzzle, path: number[], square: number): StepResult {
  const { size, shown } = puzzle;
  const head = path[path.length - 1];
  if (!neighbours(size, head).includes(square)) {
    return { ok: false, reason: 'Tap a square next to your last number.' };
  }
  if (path.includes(square)) {
    return { ok: false, reason: 'That square is already on your path.' };
  }
  const next = path.length + 1;
  if (shown[square] !== 0) {
    if (shown[square] === next) return { ok: true, path: [...path, square] };
    return { ok: false, reason: `That square shows ${shown[square]}, but the next number is ${next}.` };
  }
  if (shown.includes(next)) {
    return { ok: false, reason: `The number ${next} is shown on another square. Find that one.` };
  }
  return { ok: true, path: [...path, square] };
}

export function isComplete(puzzle: NumberPathPuzzle, path: number[]): boolean {
  return path.length === puzzle.size * puzzle.size;
}

/** True when at least one more step is possible from the end of the path. */
export function hasMove(puzzle: NumberPathPuzzle, path: number[]): boolean {
  if (isComplete(puzzle, path)) return false;
  const head = path[path.length - 1];
  return neighbours(puzzle.size, head).some((square) => stepPath(puzzle, path, square).ok);
}

export function undoPath(path: number[]): number[] {
  return path.length > 1 ? path.slice(0, -1) : path;
}

/** Checks a whole path: every square once, neighbours adjacent, shown numbers in place. */
export function isValidPath(puzzle: NumberPathPuzzle, path: number[]): boolean {
  const total = puzzle.size * puzzle.size;
  if (path.length !== total || new Set(path).size !== total) return false;
  for (let i = 0; i < path.length; i++) {
    if (path[i] < 0 || path[i] >= total) return false;
    if (i > 0 && !neighbours(puzzle.size, path[i - 1]).includes(path[i])) return false;
    if (puzzle.shown[path[i]] !== 0 && puzzle.shown[path[i]] !== i + 1) return false;
  }
  return true;
}

/** 100 points, minus 5 per undo, never below 10. */
export function scoreFor(undos: number): number {
  return Math.max(10, 100 - 5 * undos);
}
