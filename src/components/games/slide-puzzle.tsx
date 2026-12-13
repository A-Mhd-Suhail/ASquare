'use client';

import { useState } from 'react';
import type { GameProps } from '@/components/games/types';
import {
  type Board,
  isSolved,
  movableTiles,
  scoreFor,
  scramble,
  shuffleMovesFor,
  sizeFor,
  slide,
} from '@/lib/games/slide-puzzle';

interface State {
  board: Board;
  moves: number;
  message: string;
  done: boolean;
}

export default function SlidePuzzle({ level, onFinish }: GameProps) {
  const size = sizeFor(level);
  const [state, setState] = useState<State>(() => ({
    board: scramble(size, shuffleMovesFor(level), Math.random),
    moves: 0,
    message: 'Slide the numbered tiles into order, 1 to the end, with the empty square last.',
    done: false,
  }));

  const movable = new Set(movableTiles(state.board, size));

  function tap(index: number) {
    if (state.done) return;
    const next = slide(state.board, size, index);
    if (!next) {
      setState({ ...state, message: 'That tile cannot move. Tap a tile next to the empty square.' });
      return;
    }
    const moves = state.moves + 1;
    if (isSolved(next)) {
      setState({ board: next, moves, done: true, message: `Solved in ${moves} moves!` });
      onFinish({ won: true, score: scoreFor(moves) });
      return;
    }
    setState({ board: next, moves, done: false, message: `Moves: ${moves}. Keep going.` });
  }

  function giveUp() {
    if (state.done) return;
    setState({ ...state, done: true, message: 'Round over. Try again to beat the puzzle.' });
    onFinish({ won: false, score: 0 });
  }

  return (
    <div className="game">
      <p className="text-center">
        Tap a tile next to the empty square to slide it. Highlighted tiles can move.
      </p>
      <div className="game-bar">
        <span>Moves {state.moves}</span>
        <span>{size} by {size}</span>
      </div>
      <p role="status" className="text-center font-semibold">{state.message}</p>

      <div
        className="game-board"
        role="group"
        aria-label={`${size} by ${size} sliding puzzle`}
        style={{ gridTemplateColumns: `repeat(${size}, minmax(0, 1fr))` }}
      >
        {state.board.map((value, index) => {
          const row = Math.floor(index / size) + 1;
          const col = (index % size) + 1;
          if (value === 0) {
            return (
              <button
                key={`cell-${index}`}
                type="button"
                className="game-tile"
                data-empty="true"
                disabled
                aria-label="Empty square"
              />
            );
          }
          const canMove = movable.has(index);
          return (
            <button
              key={`cell-${index}`}
              type="button"
              className="game-tile"
              data-on={canMove ? 'true' : undefined}
              aria-label={`Tile ${value}, row ${row}, column ${col}${canMove ? ', can slide' : ''}`}
              onClick={() => tap(index)}
            >
              {value}
            </button>
          );
        })}
      </div>

      <button type="button" className="btn btn-quiet" onClick={giveUp} disabled={state.done}>
        Give up
      </button>
    </div>
  );
}
