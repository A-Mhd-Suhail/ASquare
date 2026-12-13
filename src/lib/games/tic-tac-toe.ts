import type { Level } from '@/components/games/types';

export type Mark = 'X' | 'O';
export type Cell = Mark | null;
export type Board = Cell[];
export type Result = Mark | 'draw';

/** The child plays X and always moves first. The computer plays O. */
export const HUMAN: Mark = 'X';
export const COMPUTER: Mark = 'O';

const LINES: [number, number, number][] = [
  [0, 1, 2],
  [3, 4, 5],
  [6, 7, 8],
  [0, 3, 6],
  [1, 4, 7],
  [2, 5, 8],
  [0, 4, 8],
  [2, 4, 6],
];

export function emptyBoard(): Board {
  return Array.from({ length: 9 }, () => null);
}

export function winningLine(board: Board): number[] | null {
  for (const [a, b, c] of LINES) {
    const mark = board[a];
    if (mark && mark === board[b] && mark === board[c]) return [a, b, c];
  }
  return null;
}

export function winner(board: Board): Mark | null {
  const line = winningLine(board);
  return line ? board[line[0]] ?? null : null;
}

export function legalMoves(board: Board): number[] {
  const out: number[] = [];
  board.forEach((cell, i) => {
    if (cell === null) out.push(i);
  });
  return out;
}

/** Null while the game is still going. */
export function resultOf(board: Board): Result | null {
  const w = winner(board);
  if (w) return w;
  return legalMoves(board).length === 0 ? 'draw' : null;
}

export function place(board: Board, index: number, mark: Mark): Board {
  const next = [...board];
  next[index] = mark;
  return next;
}

/** Perfect-play score from the computer's point of view. Faster wins score higher. */
function search(board: Board, turn: Mark, depth: number, alpha: number, beta: number): number {
  const w = winner(board);
  if (w === COMPUTER) return 10 - depth;
  if (w === HUMAN) return depth - 10;
  const moves = legalMoves(board);
  if (moves.length === 0) return 0;

  if (turn === COMPUTER) {
    let best = -Infinity;
    let a = alpha;
    for (const move of moves) {
      best = Math.max(best, search(place(board, move, COMPUTER), HUMAN, depth + 1, a, beta));
      a = Math.max(a, best);
      if (beta <= a) break;
    }
    return best;
  }

  let best = Infinity;
  let b = beta;
  for (const move of moves) {
    best = Math.min(best, search(place(board, move, HUMAN), COMPUTER, depth + 1, alpha, b));
    b = Math.min(b, best);
    if (b <= alpha) break;
  }
  return best;
}

function pick(moves: number[], random: () => number): number {
  return moves[Math.min(moves.length - 1, Math.floor(random() * moves.length))] ?? moves[0] ?? -1;
}

/** A square that completes a line for `mark`, if there is one. */
function winningSquare(board: Board, mark: Mark): number | null {
  for (const move of legalMoves(board)) {
    if (winner(place(board, move, mark)) === mark) return move;
  }
  return null;
}

/** Picks the computer's move. Returns -1 when the board is full. */
export function chooseMove(board: Board, level: Level, random: () => number): number {
  const moves = legalMoves(board);
  if (moves.length === 0) return -1;

  if (level === 'easy') return pick(moves, random);

  if (level === 'medium') {
    const win = winningSquare(board, COMPUTER);
    if (win !== null) return win;
    const block = winningSquare(board, HUMAN);
    if (block !== null) return block;
    if (board[4] === null) return 4;
    return pick(moves, random);
  }

  let bestMove = moves[0] ?? -1;
  let bestScore = -Infinity;
  for (const move of moves) {
    const score = search(place(board, move, COMPUTER), HUMAN, 1, -Infinity, Infinity);
    if (score > bestScore) {
      bestScore = score;
      bestMove = move;
    }
  }
  return bestMove;
}

export interface Verdict {
  won: boolean;
  score: number;
}

/**
 * Child wins: won true, score 100.
 * Computer wins: won false, score 0.
 * Draw on hard: won true, score 50. Draw on easy or medium: won false, score 25.
 */
export function verdictFor(result: Result, level: Level): Verdict {
  if (result === HUMAN) return { won: true, score: 100 };
  if (result === COMPUTER) return { won: false, score: 0 };
  if (level === 'hard') return { won: true, score: 50 };
  return { won: false, score: 25 };
}
