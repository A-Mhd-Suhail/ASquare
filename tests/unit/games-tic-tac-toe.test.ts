import { describe, expect, it } from 'vitest';
import {
  COMPUTER,
  HUMAN,
  type Board,
  type Result,
  chooseMove,
  emptyBoard,
  legalMoves,
  place,
  resultOf,
  verdictFor,
  winner,
  winningLine,
} from '@/lib/games/tic-tac-toe';

const fixed = (value: number) => () => value;

/** Builds a board from a 9-character string: X, O or dot for empty. */
function board(text: string): Board {
  return [...text].map((c) => (c === 'X' ? 'X' : c === 'O' ? 'O' : null));
}

describe('winner and result', () => {
  it('finds rows, columns and diagonals', () => {
    expect(winner(board('XXXOO....'))).toBe('X');
    expect(winner(board('O..O..O..'))).toBe('O');
    expect(winner(board('X...X...X'))).toBe('X');
    expect(winningLine(board('..O.O.O..'))).toEqual([2, 4, 6]);
  });

  it('reports no winner for an open board', () => {
    expect(winner(emptyBoard())).toBeNull();
    expect(resultOf(board('XO.......'))).toBeNull();
  });

  it('reports a draw when the board is full without a line', () => {
    expect(resultOf(board('XOXXOOOXX'))).toBe('draw');
  });

  it('lists legal moves and place returns a new board', () => {
    const start = board('X.O......');
    expect(legalMoves(start)).toEqual([1, 3, 4, 5, 6, 7, 8]);
    const after = place(start, 4, HUMAN);
    expect(after[4]).toBe('X');
    expect(start[4]).toBeNull();
  });
});

describe('chooseMove', () => {
  it('returns -1 on a full board', () => {
    expect(chooseMove(board('XOXXOOOXX'), 'hard', fixed(0))).toBe(-1);
  });

  it('easy picks a random legal square', () => {
    const b = board('XX.......');
    expect(chooseMove(b, 'easy', fixed(0))).toBe(2);
    expect(legalMoves(b)).toContain(chooseMove(b, 'easy', fixed(0.9)));
  });

  it('medium takes a winning square', () => {
    // O can win on square 2.
    expect(chooseMove(board('OO.XX....'), 'medium', fixed(0))).toBe(2);
  });

  it('medium blocks the child from winning', () => {
    // X threatens square 2 along the top row.
    expect(chooseMove(board('XX.O.....'), 'medium', fixed(0))).toBe(2);
  });

  it('medium prefers the centre when nothing is urgent', () => {
    expect(chooseMove(board('X........'), 'medium', fixed(0))).toBe(4);
  });

  it('hard takes an immediate win', () => {
    expect(chooseMove(board('OO.XX.X..'), 'hard', fixed(0))).toBe(2);
  });

  it('hard blocks a double-line threat', () => {
    expect(chooseMove(board('XX.O.....'), 'hard', fixed(0))).toBe(2);
  });

  it('hard never lets the child win from any reachable position', () => {
    const results: Result[] = [];
    const explore = (b: Board) => {
      const done = resultOf(b);
      if (done) {
        results.push(done);
        return;
      }
      for (const move of legalMoves(b)) {
        const afterChild = place(b, move, HUMAN);
        const childDone = resultOf(afterChild);
        if (childDone) {
          results.push(childDone);
          continue;
        }
        const reply = chooseMove(afterChild, 'hard', fixed(0));
        explore(place(afterChild, reply, COMPUTER));
      }
    };
    explore(emptyBoard());
    expect(results.length).toBeGreaterThan(0);
    expect(results).not.toContain(HUMAN);
    expect(results).toContain('draw');
  });
});

describe('verdictFor', () => {
  it('gives the child a win 100 on any level', () => {
    for (const level of ['easy', 'medium', 'hard'] as const) {
      expect(verdictFor(HUMAN, level)).toEqual({ won: true, score: 100 });
    }
  });

  it('gives the computer a win no points', () => {
    expect(verdictFor(COMPUTER, 'hard')).toEqual({ won: false, score: 0 });
    expect(verdictFor(COMPUTER, 'easy')).toEqual({ won: false, score: 0 });
  });

  it('counts a draw on hard as won with 50 points', () => {
    expect(verdictFor('draw', 'hard')).toEqual({ won: true, score: 50 });
  });

  it('does not count a draw on easy or medium as a win', () => {
    expect(verdictFor('draw', 'easy').won).toBe(false);
    expect(verdictFor('draw', 'medium').won).toBe(false);
  });
});
