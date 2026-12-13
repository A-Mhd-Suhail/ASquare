import type { Level } from '@/components/games/types';

/** Flat list of tiles in reading order. 0 is the empty square. */
export type Board = number[];

export function sizeFor(level: Level): number {
  return level === 'hard' ? 4 : 3;
}

/** How many random legal moves are made from the solved board. */
export function shuffleMovesFor(level: Level): number {
  if (level === 'hard') return 120;
  if (level === 'medium') return 60;
  return 20;
}

export function solvedBoard(size: number): Board {
  const count = size * size;
  return [...Array.from({ length: count - 1 }, (_, i) => i + 1), 0];
}

export function emptyIndex(board: Board): number {
  return board.indexOf(0);
}

/** Indexes directly above, below, left and right of `index`. */
export function neighbours(index: number, size: number): number[] {
  const row = Math.floor(index / size);
  const col = index % size;
  const out: number[] = [];
  if (row > 0) out.push(index - size);
  if (row < size - 1) out.push(index + size);
  if (col > 0) out.push(index - 1);
  if (col < size - 1) out.push(index + 1);
  return out;
}

/** Tiles that can slide into the empty square right now. */
export function movableTiles(board: Board, size: number): number[] {
  return neighbours(emptyIndex(board), size);
}

/** Slides the tile at `index` into the empty square, or returns null if it is not next to it. */
export function slide(board: Board, size: number, index: number): Board | null {
  const empty = emptyIndex(board);
  if (!neighbours(empty, size).includes(index)) return null;
  const next = [...board];
  next[empty] = board[index] ?? 0;
  next[index] = 0;
  return next;
}

export function isSolved(board: Board): boolean {
  return board.every((value, i) => value === (i === board.length - 1 ? 0 : i + 1));
}

/**
 * Builds a shuffled board by making random legal slides from the solved board,
 * so the result is always solvable. Never immediately undoes the previous slide.
 */
export function scramble(size: number, moves: number, random: () => number): Board {
  let board = solvedBoard(size);
  let previous = -1;
  for (let m = 0; m < moves || (isSolved(board) && m < 10_000); m++) {
    const empty = emptyIndex(board);
    const options = neighbours(empty, size);
    const fresh = options.filter((i) => i !== previous);
    const pool = fresh.length > 0 ? fresh : options;
    const pick = pool[Math.min(pool.length - 1, Math.floor(random() * pool.length))] ?? pool[0];
    if (pick === undefined) break;
    const next = slide(board, size, pick);
    if (!next) break;
    board = next;
    previous = empty;
  }
  return board;
}

export function scoreFor(moves: number): number {
  return Math.max(10, 100 - moves);
}
