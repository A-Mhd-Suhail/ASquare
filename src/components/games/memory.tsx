'use client';

import { useEffect, useRef, useState } from 'react';
import type { GameProps } from './types';
import { hideOpen, isWon, newMemoryGame, pickCard, scoreFor, type MemoryGame } from '@/lib/games/memory';

const MISMATCH_DELAY_MS = 900;

export default function Memory({ level, onFinish }: GameProps) {
  const [game, setGame] = useState<MemoryGame>(() => newMemoryGame(level, Math.random));
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    return () => {
      if (timer.current !== null) clearTimeout(timer.current);
    };
  }, []);

  function pick(index: number) {
    const result = pickCard(game, index);
    if (result.event === 'ignored') return;
    setGame(result.game);

    if (result.event === 'match' && isWon(result.game)) {
      onFinish({ won: true, score: scoreFor(result.game.turns, result.game.pairs) });
    }
    if (result.event === 'miss') {
      timer.current = setTimeout(() => {
        timer.current = null;
        setGame((current) => hideOpen(current));
      }, MISMATCH_DELAY_MS);
    }
  }

  const won = isWon(game);
  const message = won
    ? `All ${game.pairs} pairs found in ${game.turns} turns.`
    : game.open.length === 2
      ? 'Not a match. Remember where they are.'
      : `Turns: ${game.turns}. Find the matching pairs.`;

  return (
    <div className="game">
      <p>Tap two cards to find a matching pair. Remember where each picture is.</p>
      <div className="game-bar">
        <span>Pairs left: {game.pairs - game.matched.filter(Boolean).length / 2}</span>
        <span>Turns: {game.turns}</span>
      </div>
      <div className="game-board" style={{ gridTemplateColumns: 'repeat(4, minmax(0, 1fr))' }}>
        {game.cards.map((card, index) => {
          const matched = game.matched[index];
          const faceUp = matched || game.open.includes(index);
          return (
            <button
              key={index}
              type="button"
              className="game-tile"
              aria-label={faceUp ? `${card.name}, card ${index + 1}${matched ? ', matched' : ''}` : `Hidden card ${index + 1}`}
              data-on={game.open.includes(index)}
              data-good={matched}
              data-fixed={!faceUp}
              onClick={() => pick(index)}
            >
              {faceUp ? card.symbol : '?'}
            </button>
          );
        })}
      </div>
      <p role="status">{message}</p>
    </div>
  );
}
