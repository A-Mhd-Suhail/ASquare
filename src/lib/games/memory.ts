import type { Level } from '@/components/games/types';

export type Random = () => number;

export interface MemoryCard {
  symbol: string;
  name: string;
}

export interface MemoryGame {
  cards: MemoryCard[];
  matched: boolean[];
  /** Indexes of face-up cards that are not yet matched (at most two). */
  open: number[];
  turns: number;
  pairs: number;
}

export const EMOJI_CARDS: MemoryCard[] = [
  { symbol: '🐶', name: 'dog' },
  { symbol: '🐱', name: 'cat' },
  { symbol: '🐸', name: 'frog' },
  { symbol: '🦁', name: 'lion' },
  { symbol: '🐼', name: 'panda' },
  { symbol: '🐵', name: 'monkey' },
  { symbol: '🦊', name: 'fox' },
  { symbol: '🐰', name: 'rabbit' },
  { symbol: '🐯', name: 'tiger' },
  { symbol: '🐨', name: 'koala' },
  { symbol: '🐷', name: 'pig' },
  { symbol: '🐮', name: 'cow' },
];

const PAIRS: Record<Level, number> = { easy: 6, medium: 8, hard: 10 };

export function pairsFor(level: Level): number {
  return PAIRS[level];
}

function shuffle<T>(items: readonly T[], random: Random): T[] {
  const out = [...items];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.min(Math.floor(random() * (i + 1)), i);
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

export function newMemoryGame(level: Level, random: Random = Math.random): MemoryGame {
  const pairs = pairsFor(level);
  const chosen = shuffle(EMOJI_CARDS, random).slice(0, pairs);
  const cards = shuffle([...chosen, ...chosen], random);
  return { cards, matched: cards.map(() => false), open: [], turns: 0, pairs };
}

export type PickEvent = 'ignored' | 'first' | 'match' | 'miss';

export function pickCard(game: MemoryGame, index: number): { game: MemoryGame; event: PickEvent } {
  if (game.open.length === 2 || game.matched[index] || game.open.includes(index)) {
    return { game, event: 'ignored' };
  }
  const open = [...game.open, index];
  if (open.length === 1) return { game: { ...game, open }, event: 'first' };

  const [a, b] = open;
  const turns = game.turns + 1;
  if (game.cards[a].symbol === game.cards[b].symbol) {
    const matched = [...game.matched];
    matched[a] = true;
    matched[b] = true;
    return { game: { ...game, matched, open: [], turns }, event: 'match' };
  }
  return { game: { ...game, open, turns }, event: 'miss' };
}

/** Turns the two unmatched cards back over after a miss. */
export function hideOpen(game: MemoryGame): MemoryGame {
  return game.open.length === 0 ? game : { ...game, open: [] };
}

export function isWon(game: MemoryGame): boolean {
  return game.matched.every(Boolean);
}

/** 100 points for one turn per pair, minus 5 per extra turn, never below 10. */
export function scoreFor(turns: number, pairs: number): number {
  return Math.max(10, 100 - 5 * (turns - pairs));
}
