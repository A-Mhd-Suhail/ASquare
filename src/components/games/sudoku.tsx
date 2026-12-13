'use client';

import { useState, type KeyboardEvent } from 'react';
import type { GameProps } from './types';
import { generateSudoku, isSolved, scoreFor, type Grid, type SudokuPuzzle } from '@/lib/games/sudoku';

interface SudokuState {
  game: SudokuPuzzle;
  values: Grid;
  selected: { row: number; col: number } | null;
  mistakes: number;
  done: boolean;
  message: string;
}

function startGame(level: GameProps['level']): SudokuState {
  const game = generateSudoku(level, Math.random);
  return {
    game,
    values: game.puzzle.map((row) => [...row]),
    selected: null,
    mistakes: 0,
    done: false,
    message: 'Tap a square, then tap a number.',
  };
}

export default function Sudoku({ level, onFinish }: GameProps) {
  const [state, setState] = useState<SudokuState>(() => startGame(level));
  const { game, values, selected, mistakes, done, message } = state;
  const size = game.spec.size;
  const numbers = Array.from({ length: size }, (_, i) => i + 1);

  function place(value: number) {
    if (done) return;
    if (!selected) {
      setState({ ...state, message: 'Tap a square first, then a number.' });
      return;
    }
    const { row, col } = selected;
    if (game.puzzle[row][col] !== 0) {
      setState({ ...state, message: 'That square is already filled in. Pick another one.' });
      return;
    }
    const correct = game.solution[row][col] === value;
    const nextValues = values.map((r) => [...r]);
    nextValues[row][col] = value;
    const nextMistakes = correct ? mistakes : mistakes + 1;
    if (isSolved(nextValues, game.solution)) {
      setState({ ...state, values: nextValues, mistakes: nextMistakes, done: true, message: 'Solved!' });
      onFinish({ won: true, score: scoreFor(nextMistakes) });
      return;
    }
    setState({
      ...state,
      values: nextValues,
      mistakes: nextMistakes,
      message: correct ? 'Good. Keep going.' : `Not ${value} there. Try another number.`,
    });
  }

  function clear() {
    if (done || !selected) return;
    const { row, col } = selected;
    if (game.puzzle[row][col] !== 0) return;
    const nextValues = values.map((r) => [...r]);
    nextValues[row][col] = 0;
    setState({ ...state, values: nextValues, message: 'Square cleared.' });
  }

  function handleKey(event: KeyboardEvent<HTMLDivElement>) {
    if (/^[1-9]$/.test(event.key) && Number(event.key) <= size) {
      event.preventDefault();
      place(Number(event.key));
    } else if (event.key === 'Backspace' || event.key === 'Delete' || event.key === '0') {
      event.preventDefault();
      clear();
    }
  }

  return (
    <div className="game" onKeyDown={handleKey}>
      <p>Fill every row, column and box so each number from 1 to {size} appears once.</p>
      <div className="game-bar">
        <span>Mistakes: {mistakes}</span>
        <span>Score if solved: {scoreFor(mistakes)}</span>
      </div>
      <div
        className="game-board"
        style={{ gridTemplateColumns: `repeat(${size}, minmax(0, 1fr))` }}
      >
        {values.map((row, r) =>
          row.map((value, c) => {
            const given = game.puzzle[r][c] !== 0;
            const isSelected = selected?.row === r && selected?.col === c;
            const wrong = !given && value !== 0 && value !== game.solution[r][c];
            const right = !given && value !== 0 && !wrong;
            const label = [
              `Row ${r + 1}, column ${c + 1}`,
              value === 0 ? 'empty' : `${value}`,
              given ? 'given' : '',
              wrong ? 'wrong' : '',
            ]
              .filter(Boolean)
              .join(', ');
            return (
              <button
                key={`${r}-${c}`}
                type="button"
                className="game-tile"
                aria-label={label}
                aria-pressed={isSelected}
                data-on={isSelected}
                data-fixed={given}
                data-good={right}
                data-bad={wrong}
                disabled={done}
                onClick={() => {
                  if (!done) setState({ ...state, selected: { row: r, col: c }, message: 'Now tap a number.' });
                }}
              >
                {value === 0 ? '' : value}
              </button>
            );
          }),
        )}
      </div>
      <div className="game-keys" role="group" aria-label="Numbers">
        {numbers.map((n) => (
          <button
            key={n}
            type="button"
            className="btn btn-quiet"
            aria-label={`Put ${n} in the selected square`}
            disabled={done}
            onClick={() => place(n)}
          >
            {n}
          </button>
        ))}
        <button
          type="button"
          className="btn btn-quiet"
          aria-label="Clear the selected square"
          disabled={done}
          onClick={clear}
        >
          Clear
        </button>
      </div>
      <p role="status">{message}</p>
    </div>
  );
}
