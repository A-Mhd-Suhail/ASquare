'use client';

import { useCallback, useEffect, useRef, useState, type PointerEvent } from 'react';
import type { GameProps } from './types';
import {
  SIZE,
  addTile,
  canMove,
  goalFor,
  hasGoal,
  newBoard,
  slide,
  swipeDirection,
  type Board,
  type Direction,
} from '@/lib/games/block-join';

interface BlockJoinState {
  board: Board;
  score: number;
  over: boolean;
  message: string;
}

const KEY_DIRECTION: Record<string, Direction> = {
  ArrowLeft: 'left',
  ArrowRight: 'right',
  ArrowUp: 'up',
  ArrowDown: 'down',
};

const ARROWS: { dir: Direction; glyph: string; cell: string }[] = [
  { dir: 'up', glyph: '↑', cell: '1 / 2' },
  { dir: 'left', glyph: '←', cell: '2 / 1' },
  { dir: 'right', glyph: '→', cell: '2 / 3' },
  { dir: 'down', glyph: '↓', cell: '3 / 2' },
];

function startGame(): BlockJoinState {
  return {
    board: newBoard(Math.random),
    score: 0,
    over: false,
    message: 'Slide tiles together. Matching tiles join into one.',
  };
}

export default function BlockJoin({ level, onFinish }: GameProps) {
  const goal = goalFor(level);
  const [state, setState] = useState<BlockJoinState>(() => startGame());
  // Latest state for event handlers that can fire several times before a re-render.
  const stateRef = useRef<BlockJoinState>(state);
  const swipeStart = useRef<{ x: number; y: number } | null>(null);

  const commit = useCallback((next: BlockJoinState) => {
    stateRef.current = next;
    setState(next);
  }, []);

  const move = useCallback(
    (dir: Direction) => {
      const current = stateRef.current;
      if (current.over) return;
      const slid = slide(current.board, dir);
      if (!slid.moved) {
        commit({ ...current, message: 'That way is blocked. Try another direction.' });
        return;
      }
      const score = current.score + slid.gained;
      if (hasGoal(slid.board, goal)) {
        commit({ board: slid.board, score, over: true, message: `You reached ${goal}! Score ${score}.` });
        onFinish({ won: true, score });
        return;
      }
      const board = addTile(slid.board, Math.random);
      if (!canMove(board)) {
        commit({ board, score, over: true, message: `No moves left. Score ${score}.` });
        onFinish({ won: false, score });
        return;
      }
      commit({ board, score, over: false, message: `Score ${score}. Goal ${goal}.` });
    },
    [commit, goal, onFinish],
  );

  useEffect(() => {
    function onKey(event: KeyboardEvent) {
      const dir = KEY_DIRECTION[event.key];
      if (!dir) return;
      event.preventDefault();
      move(dir);
    }
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [move]);

  function onPointerDown(event: PointerEvent<HTMLDivElement>) {
    swipeStart.current = { x: event.clientX, y: event.clientY };
  }

  function onPointerUp(event: PointerEvent<HTMLDivElement>) {
    const start = swipeStart.current;
    swipeStart.current = null;
    if (!start) return;
    const dir = swipeDirection(event.clientX - start.x, event.clientY - start.y);
    if (dir) move(dir);
  }

  const { board, score, message } = state;

  return (
    <div className="game">
      <p>Swipe, press the arrow keys or tap an arrow to slide. Join matching tiles to reach {goal}.</p>
      <div className="game-bar">
        <span>Goal: {goal}</span>
        <span>Score: {score}</span>
      </div>
      <div
        className="game-board"
        style={{ gridTemplateColumns: `repeat(${SIZE}, minmax(0, 1fr))`, touchAction: 'none' }}
        onPointerDown={onPointerDown}
        onPointerUp={onPointerUp}
        onPointerCancel={() => {
          swipeStart.current = null;
        }}
      >
        {board.map((value, square) => {
          const row = Math.floor(square / SIZE) + 1;
          const col = (square % SIZE) + 1;
          return (
            <button
              key={square}
              type="button"
              className="game-tile"
              aria-label={value ? `Tile ${value}, row ${row}, column ${col}` : `Empty square, row ${row}, column ${col}`}
              data-empty={value === 0}
              data-good={value >= goal}
              tabIndex={0}
            >
              {value === 0 ? '' : value}
            </button>
          );
        })}
      </div>
      <div
        className="game-keys"
        style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 3rem)', gridTemplateRows: 'repeat(3, 3rem)', gap: '0.375rem' }}
        role="group"
        aria-label="Arrows"
      >
        {ARROWS.map(({ dir, glyph, cell }) => (
          <button
            key={dir}
            type="button"
            className="btn btn-quiet"
            aria-label={`Move ${dir}`}
            disabled={state.over}
            style={{ gridArea: cell, minWidth: 0, minHeight: 0, padding: 0 }}
            onClick={() => move(dir)}
          >
            {glyph}
          </button>
        ))}
      </div>
      <p role="status">{message}</p>
    </div>
  );
}
