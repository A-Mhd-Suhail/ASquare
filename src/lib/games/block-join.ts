import type { Level } from '@/components/games/types';

export type Random = () => number;
/** Row-major 4x4 board. 0 is an empty square. */
export type Board = number[];
export type Direction = 'left' | 'right' | 'up' | 'down';

export const SIZE = 4;

export interface SlideResult {
  board: Board;
  gained: number;
  moved: boolean;
}

const GOAL: Record<Level, number> = { easy: 64, medium: 128, hard: 256 };

export function goalFor(level: Level): number {
  return GOAL[level];
}

export function emptyBoard(): Board {
  return Array<number>(SIZE * SIZE).fill(0);
}

/** The four squares of one line, ordered from the side the tiles slide towards. */
function lineIndices(dir: Direction, line: number): number[] {
  const out: number[] = [];
  for (let i = 0; i < SIZE; i++) {
    if (dir === 'left') out.push(line * SIZE + i);
    else if (dir === 'right') out.push(line * SIZE + (SIZE - 1 - i));
    else if (dir === 'up') out.push(i * SIZE + line);
    else out.push((SIZE - 1 - i) * SIZE + line);
  }
  return out;
}

/** Slides every tile as far as it can go, merging equal pairs once per move. */
export function slide(board: Board, dir: Direction): SlideResult {
  const next = [...board];
  let gained = 0;
  for (let line = 0; line < SIZE; line++) {
    const indices = lineIndices(dir, line);
    const tiles = indices.map((k) => board[k]).filter((v) => v !== 0);
    const merged: number[] = [];
    for (let i = 0; i < tiles.length; i++) {
      if (i + 1 < tiles.length && tiles[i] === tiles[i + 1]) {
        const value = tiles[i] * 2;
        merged.push(value);
        gained += value;
        i++;
      } else {
        merged.push(tiles[i]);
      }
    }
    indices.forEach((k, i) => {
      next[k] = merged[i] ?? 0;
    });
  }
  const moved = next.some((v, k) => v !== board[k]);
  return { board: next, gained, moved };
}

function emptySquares(board: Board): number[] {
  const out: number[] = [];
  board.forEach((v, k) => {
    if (v === 0) out.push(k);
  });
  return out;
}

/** Puts a 2 (90%) or a 4 (10%) in a random empty square. */
export function addTile(board: Board, random: Random = Math.random): Board {
  const empties = emptySquares(board);
  if (empties.length === 0) return board;
  const pick = empties[Math.min(Math.floor(random() * empties.length), empties.length - 1)];
  const value = random() < 0.9 ? 2 : 4;
  const next = [...board];
  next[pick] = value;
  return next;
}

export function newBoard(random: Random = Math.random): Board {
  return addTile(addTile(emptyBoard(), random), random);
}

export function canMove(board: Board): boolean {
  if (board.some((v) => v === 0)) return true;
  for (let r = 0; r < SIZE; r++) {
    for (let c = 0; c < SIZE; c++) {
      const v = board[r * SIZE + c];
      if (c + 1 < SIZE && board[r * SIZE + c + 1] === v) return true;
      if (r + 1 < SIZE && board[(r + 1) * SIZE + c] === v) return true;
    }
  }
  return false;
}

export function hasGoal(board: Board, goal: number): boolean {
  return board.some((v) => v >= goal);
}

/** Direction of a swipe, or null when it is too short to count. */
export function swipeDirection(dx: number, dy: number, threshold = 24): Direction | null {
  if (Math.max(Math.abs(dx), Math.abs(dy)) < threshold) return null;
  if (Math.abs(dx) > Math.abs(dy)) return dx < 0 ? 'left' : 'right';
  return dy < 0 ? 'up' : 'down';
}
