'use client';

import { useState } from 'react';
import type { GameProps } from '@/components/games/types';
import {
  SHAPE_LABELS,
  SHAPES,
  SIZE,
  type Grid,
  type ShapeName,
  anyFits,
  emptyGrid,
  place,
  randomShapes,
  targetFor,
} from '@/lib/games/block-fit';

interface State {
  grid: Grid;
  tray: ShapeName[];
  selected: number | null;
  points: number;
  message: string;
  done: boolean;
}

function ShapePreview({ shape }: { shape: ShapeName }) {
  const cells = SHAPES[shape];
  const rows = Math.max(...cells.map(([r]) => r)) + 1;
  const cols = Math.max(...cells.map(([, c]) => c)) + 1;
  const filled = new Set(cells.map(([r, c]) => r * cols + c));
  return (
    <span
      aria-hidden="true"
      className="grid gap-0.5"
      style={{ gridTemplateColumns: `repeat(${cols}, 0.7rem)` }}
    >
      {Array.from({ length: rows * cols }, (_, i) => (
        <span
          key={i}
          className="block h-[0.7rem] w-[0.7rem] rounded-sm"
          style={{ background: filled.has(i) ? 'var(--pen)' : 'transparent' }}
        />
      ))}
    </span>
  );
}

export default function BlockFit({ level, onFinish }: GameProps) {
  const target = targetFor(level);
  const [state, setState] = useState<State>(() => ({
    grid: emptyGrid(),
    tray: randomShapes(Math.random),
    selected: null,
    points: 0,
    message: 'Tap a shape, then tap a square to place its top-left corner.',
    done: false,
  }));

  function end(next: State, won: boolean) {
    setState({ ...next, done: true });
    onFinish({ won, score: next.points });
  }

  function pickShape(index: number) {
    if (state.done) return;
    setState({
      ...state,
      selected: state.selected === index ? null : index,
      message: state.selected === index ? 'Shape put away. Tap a shape to choose it.' : 'Now tap a square on the board.',
    });
  }

  function tapCell(row: number, col: number) {
    if (state.done) return;
    if (state.selected === null) {
      setState({ ...state, message: 'Pick a shape first.' });
      return;
    }
    const shape = state.tray[state.selected];
    if (!shape) return;

    const placed = place(state.grid, shape, row, col);
    if (!placed) {
      setState({ ...state, message: 'That shape does not fit there. Try another square.' });
      return;
    }

    const points = state.points + placed.points;
    const remaining = state.tray.filter((_, i) => i !== state.selected);
    const tray = remaining.length > 0 ? remaining : randomShapes(Math.random);
    const next: State = {
      grid: placed.grid,
      tray,
      selected: null,
      points,
      message: placed.linesCleared > 0 ? `Cleared ${placed.linesCleared} line${placed.linesCleared > 1 ? 's' : ''}!` : 'Nice placement.',
      done: false,
    };

    if (points >= target) {
      end({ ...next, message: `You reached ${points} points. You win!` }, true);
      return;
    }
    if (!anyFits(next.grid, next.tray)) {
      end({ ...next, message: `No shape fits any more. Final score ${points}.` }, false);
      return;
    }
    setState(next);
  }

  return (
    <div className="game">
      <p className="text-center">
        Fill whole rows or columns to clear them. Reach {target} points before no shape fits.
      </p>
      <div className="game-bar">
        <span>Score {state.points} of {target}</span>
      </div>
      <p role="status" className="text-center font-semibold">{state.message}</p>

      <div className="game-keys" role="group" aria-label="Shapes to place">
        {state.tray.map((shape, index) => {
          const blocks = SHAPES[shape].length;
          return (
            <button
              key={`tray-${index}`}
              type="button"
              className="game-tile w-20 gap-1"
              data-on={state.selected === index ? 'true' : undefined}
              disabled={state.done}
              aria-pressed={state.selected === index}
              aria-label={`${SHAPE_LABELS[shape]}, ${blocks} block${blocks > 1 ? 's' : ''}`}
              onClick={() => pickShape(index)}
            >
              <ShapePreview shape={shape} />
            </button>
          );
        })}
      </div>

      <div
        className="game-board"
        role="group"
        aria-label={`${SIZE} by ${SIZE} board`}
        style={{ gridTemplateColumns: `repeat(${SIZE}, minmax(0, 1fr))` }}
      >
        {state.grid.map((filled, index) => {
          const row = Math.floor(index / SIZE);
          const col = index % SIZE;
          return (
            <button
              key={`cell-${index}`}
              type="button"
              className="game-tile"
              style={{ minHeight: 0 }}
              data-good={filled ? 'true' : undefined}
              disabled={state.done}
              aria-label={`Row ${row + 1}, column ${col + 1}, ${filled ? 'filled' : 'empty'}`}
              onClick={() => tapCell(row, col)}
            />
          );
        })}
      </div>
    </div>
  );
}
