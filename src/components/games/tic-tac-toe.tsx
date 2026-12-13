'use client';

import { useState } from 'react';
import type { GameProps } from '@/components/games/types';
import {
  COMPUTER,
  HUMAN,
  type Board,
  chooseMove,
  emptyBoard,
  place,
  resultOf,
  verdictFor,
  winningLine,
} from '@/lib/games/tic-tac-toe';

interface State {
  board: Board;
  message: string;
  done: boolean;
}

function describe(index: number): string {
  return `Row ${Math.floor(index / 3) + 1}, column ${(index % 3) + 1}`;
}

export default function TicTacToe({ level, onFinish }: GameProps) {
  const [state, setState] = useState<State>({
    board: emptyBoard(),
    message: 'You are X and you go first. Tap a square.',
    done: false,
  });

  const line = winningLine(state.board) ?? [];

  function finish(board: Board, message: string) {
    const result = resultOf(board);
    setState({ board, message, done: true });
    if (result) onFinish(verdictFor(result, level));
  }

  function tap(index: number) {
    if (state.done || state.board[index] !== null) return;

    const afterChild = place(state.board, index, HUMAN);
    const childResult = resultOf(afterChild);
    if (childResult) {
      finish(afterChild, childResult === HUMAN ? 'You win!' : 'It is a draw.');
      return;
    }

    const reply = chooseMove(afterChild, level, Math.random);
    const afterComputer = place(afterChild, reply, COMPUTER);
    const result = resultOf(afterComputer);
    if (result) {
      finish(
        afterComputer,
        result === COMPUTER ? 'The computer wins this time.' : 'It is a draw.',
      );
      return;
    }

    setState({
      board: afterComputer,
      message: `The computer played ${describe(reply).toLowerCase()}. Your turn.`,
      done: false,
    });
  }

  return (
    <div className="game">
      <p className="text-center">
        Get three of your X marks in a row, across, down or diagonal. Tap an empty square.
      </p>
      <p role="status" className="text-center font-semibold">{state.message}</p>

      <div
        className="game-board"
        role="group"
        aria-label="Noughts and crosses board"
        style={{ gridTemplateColumns: 'repeat(3, minmax(0, 1fr))' }}
      >
        {state.board.map((mark, index) => {
          const won = line.includes(index);
          return (
            <button
              key={`square-${index}`}
              type="button"
              className="game-tile"
              data-good={won ? 'true' : undefined}
              disabled={state.done || mark !== null}
              aria-label={`${describe(index)}, ${mark ?? 'empty'}`}
              onClick={() => tap(index)}
            >
              {mark ?? ''}
            </button>
          );
        })}
      </div>
    </div>
  );
}
