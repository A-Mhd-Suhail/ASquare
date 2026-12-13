import { describe, expect, it } from 'vitest';
import { hideOpen, isWon, newMemoryGame, pairsFor, pickCard, scoreFor, type MemoryGame } from '@/lib/games/memory';
import type { Level } from '@/components/games/types';

function seeded(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Index of the other card with the same symbol. */
function partnerOf(game: MemoryGame, index: number): number {
  return game.cards.findIndex((card, i) => i !== index && card.symbol === game.cards[index].symbol);
}

describe('memory deck', () => {
  it.each([
    ['easy', 6],
    ['medium', 8],
    ['hard', 10],
  ] as [Level, number][])('%s has %i pairs with each symbol twice', (level, pairs) => {
    const game = newMemoryGame(level, seeded(3));
    expect(pairsFor(level)).toBe(pairs);
    expect(game.cards).toHaveLength(pairs * 2);
    const counts = new Map<string, number>();
    for (const card of game.cards) counts.set(card.symbol, (counts.get(card.symbol) ?? 0) + 1);
    expect(counts.size).toBe(pairs);
    expect([...counts.values()].every((n) => n === 2)).toBe(true);
  });

  it('is deterministic for the same random source', () => {
    expect(newMemoryGame('hard', seeded(4))).toEqual(newMemoryGame('hard', seeded(4)));
  });
});

describe('memory picks', () => {
  it('matches a pair and counts one turn', () => {
    const game = newMemoryGame('easy', seeded(1));
    const first = pickCard(game, 0);
    expect(first.event).toBe('first');
    const second = pickCard(first.game, partnerOf(game, 0));
    expect(second.event).toBe('match');
    expect(second.game.turns).toBe(1);
    expect(second.game.matched.filter(Boolean)).toHaveLength(2);
    expect(second.game.open).toEqual([]);
  });

  it('keeps a miss face up until hideOpen, and ignores picks in the meantime', () => {
    const game = newMemoryGame('easy', seeded(2));
    const other = game.cards.findIndex((card, i) => i !== 0 && card.symbol !== game.cards[0].symbol);
    const afterFirst = pickCard(game, 0).game;
    const miss = pickCard(afterFirst, other);
    expect(miss.event).toBe('miss');
    expect(miss.game.turns).toBe(1);
    expect(pickCard(miss.game, 5).event).toBe('ignored');
    const hidden = hideOpen(miss.game);
    expect(hidden.open).toEqual([]);
    expect(hidden.turns).toBe(1);
  });

  it('ignores a matched card and the same card picked twice', () => {
    const game = newMemoryGame('easy', seeded(6));
    const first = pickCard(game, 0);
    expect(pickCard(first.game, 0).event).toBe('ignored');
    const matched = pickCard(first.game, partnerOf(game, 0)).game;
    expect(pickCard(matched, 0).event).toBe('ignored');
  });

  it('is won once every pair is matched', () => {
    let game = newMemoryGame('easy', seeded(9));
    for (let i = 0; i < game.cards.length; i++) {
      if (game.matched[i]) continue;
      game = pickCard(game, i).game;
      game = pickCard(game, partnerOf(game, i)).game;
    }
    expect(isWon(game)).toBe(true);
    expect(game.turns).toBe(6);
  });
});

describe('memory score', () => {
  it('gives 100 for one turn per pair, minus 5 per extra turn, never below 10', () => {
    expect(scoreFor(6, 6)).toBe(100);
    expect(scoreFor(9, 6)).toBe(85);
    expect(scoreFor(60, 6)).toBe(10);
  });
});
