'use client';

import { useState } from 'react';
import type { GameProps } from './types';
import {
  generateNumberPath,
  hasMove,
  isComplete,
  scoreFor,
  startPath,
  stepPath,
  undoPath,
  type NumberPathPuzzle,
} from '@/lib/games/number-path';

interface NumberPathState {
  puzzle: NumberPathPuzzle;
  path: number[];
  undos: number;
  done: boolean;
  message: string;
}

function startGame(level: GameProps['level']): NumberPathState {
  const puzzle = generateNumberPath(level, Math.random);
  return {
    puzzle,
    path: startPath(puzzle),
    undos: 0,
    done: false,
    message: 'Tap a square next to your last number to add the next number.',
  };
}

export default function NumberPath({ level, onFinish }: GameProps) {
  const [state, setState] = useState<NumberPathState>(() => startGame(level));
  const { puzzle, path, undos, done, message } = state;
  const { size } = puzzle;
  const total = size * size;

  function tap(square: number) {
    if (done) return;
    const result = stepPath(puzzle, path, square);
    if (!result.ok) {
      setState({ ...state, message: result.reason });
      return;
    }
    if (isComplete(puzzle, result.path)) {
      setState({ ...state, path: result.path, done: true, message: `Connected 1 to ${total}!` });
      onFinish({ won: true, score: scoreFor(undos) });
      return;
    }
    const stuck = !hasMove(puzzle, result.path);
    setState({
      ...state,
      path: result.path,
      message: stuck
        ? 'Dead end. Press Undo to step back.'
        : `Next number is ${result.path.length + 1}.`,
    });
  }

  function undo() {
    if (done) return;
    if (path.length <= 1) {
      setState({ ...state, message: 'Nothing to undo yet.' });
      return;
    }
    setState({ ...state, path: undoPath(path), undos: undos + 1, message: 'Stepped back one number.' });
  }

  return (
    <div className="game">
      <p>
        Connect 1 to {total} by stepping from square to square (up, down, left or right). Every square is used once. Shown numbers stay where they are.
      </p>
      <div className="game-bar">
        <span>Placed: {path.length} of {total}</span>
        <span>Undos: {undos}</span>
      </div>
      <div className="game-board" style={{ gridTemplateColumns: `repeat(${size}, minmax(0, 1fr))` }}>
        {Array.from({ length: total }, (_, square) => {
          const step = path.indexOf(square);
          const shown = puzzle.shown[square];
          const number = step >= 0 ? step + 1 : shown;
          const row = Math.floor(square / size) + 1;
          const col = (square % size) + 1;
          const label = [
            `Row ${row}, column ${col}`,
            number ? `number ${number}` : 'empty',
            shown ? 'shown' : '',
            step >= 0 ? 'on your path' : '',
          ]
            .filter(Boolean)
            .join(', ');
          return (
            <button
              key={square}
              type="button"
              className="game-tile"
              aria-label={label}
              data-on={step >= 0}
              data-fixed={shown !== 0}
              data-empty={number === 0}
              disabled={done}
              onClick={() => tap(square)}
            >
              {number === 0 ? '' : number}
            </button>
          );
        })}
      </div>
      <div className="game-keys">
        <button type="button" className="btn btn-quiet" onClick={undo} disabled={done}>
          Undo
        </button>
      </div>
      <p role="status">{message}</p>
    </div>
  );
}

