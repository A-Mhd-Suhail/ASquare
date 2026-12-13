'use client';

import { useState, type ComponentType } from 'react';
import BlockFit from '@/components/games/block-fit';
import BlockJoin from '@/components/games/block-join';
import LightSteps from '@/components/games/light-steps';
import Memory from '@/components/games/memory';
import NumberPath from '@/components/games/number-path';
import QuickMaths from '@/components/games/quick-maths';
import SlidePuzzle from '@/components/games/slide-puzzle';
import Sudoku from '@/components/games/sudoku';
import TicTacToe from '@/components/games/tic-tac-toe';
import WordBuilder from '@/components/games/word-builder';
import type { GameProps, Level } from '@/components/games/types';
import { LearnerPage } from '@/components/ui/SiteHeader';
import { useLearner } from '@/lib/client/learner';
import { GAMES, type GameId } from '@/lib/games/catalog';
import { bestStreak, currentStreak, dayOf, readStreak, recordRound } from '@/lib/games/streak';

const PLAY: Record<GameId, ComponentType<GameProps>> = {
  sudoku: Sudoku, 'number-path': NumberPath, 'block-join': BlockJoin, memory: Memory, 'quick-maths': QuickMaths,
  'word-builder': WordBuilder, 'slide-puzzle': SlidePuzzle, 'light-steps': LightSteps, 'tic-tac-toe': TicTacToe, 'block-fit': BlockFit,
};
const LEVELS: { id: Level; label: string }[] = [{ id: 'easy', label: 'Easy' }, { id: 'medium', label: 'Medium' }, { id: 'hard', label: 'Hard' }];
const DAY_LETTERS = ['S', 'M', 'T', 'W', 'T', 'F', 'S'];

function lastWeek(today: Date) {
  return Array.from({ length: 7 }, (_, i) => new Date(today.getFullYear(), today.getMonth(), today.getDate() - 6 + i));
}

function Play({ student }: { student: string }) {
  const [streak, setStreak] = useState(() => readStreak(student));
  const [today] = useState(() => new Date());
  const [open, setOpen] = useState<GameId | null>(null);
  const [level, setLevel] = useState<Level>('easy');
  const [round, setRound] = useState(0);
  const [result, setResult] = useState<{ won: boolean; score: number } | null>(null);
  const days = currentStreak(streak.days, dayOf(today));
  const playedToday = streak.days.includes(dayOf(today));
  const game = GAMES.find((g) => g.id === open);

  const again = (next: Level = level) => { setLevel(next); setResult(null); setRound((n) => n + 1); };

  if (game) {
    const Game = PLAY[game.id];
    return (
      <div className="space-y-4">
        <div className="flex flex-wrap items-center gap-3">
          <button type="button" className="btn btn-quiet" onClick={() => { setOpen(null); setResult(null); }}>All games</button>
          <h1 className="min-w-0 flex-1 font-display text-2xl font-bold sm:text-3xl">{game.title}</h1>
          <span className="font-bold tnum" data-testid="streak-now">🔥 {days}</span>
        </div>
        <div className="seg" role="group" aria-label="Level">
          {LEVELS.map((l) => <button key={l.id} type="button" aria-pressed={level === l.id} onClick={() => again(l.id)}>{l.label}</button>)}
        </div>
        <div className="panel !p-3 sm:!p-6">
          <Game key={`${game.id}-${level}-${round}`} level={level} onFinish={(r) => { setResult(r); setStreak(recordRound(student, r.score)); }} />
        </div>
        {result && (
          <div role="status" className="notice flex-col !items-center !p-5 text-center" data-tone={result.won ? 'ok' : 'info'} data-testid="round-over">
            <p className="font-display text-2xl font-bold">{result.won ? 'You did it!' : 'Good try!'}</p>
            <p>Score {result.score}. Today counts towards your streak.</p>
            <button type="button" className="btn btn-sun btn-big" onClick={() => again()}>Play again</button>
          </div>
        )}
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <section className="streak-hero" aria-label="Your daily streak">
        <span className="streak-flame" aria-hidden="true">🔥</span>
        <div className="min-w-0 flex-1">
          <h1 className="font-display text-3xl font-bold" data-testid="streak-days">{days} day streak</h1>
          <p className="opacity-90">{playedToday ? 'Done for today. Come back tomorrow!' : 'Finish one game today to keep it alive.'}</p>
          <p className="text-sm opacity-80 tnum">Best {bestStreak(streak.days)} days, {streak.points} points</p>
        </div>
        <ul className="streak-week" aria-label="The last seven days">
          {lastWeek(today).map((d) => { const on = streak.days.includes(dayOf(d)); return <li key={dayOf(d)} data-on={on} aria-label={`${d.toLocaleDateString('en-IN', { weekday: 'long' })}: ${on ? 'played' : 'not played'}`}>{DAY_LETTERS[d.getDay()]}</li>; })}
        </ul>
      </section>
      <ul className="grid grid-cols-2 gap-3 md:grid-cols-3 lg:grid-cols-5">
        {GAMES.map((g) => (
          <li key={g.id} className="flex">
            <button type="button" className="panel card-link game-card !p-4" data-testid={`game-${g.id}`} onClick={() => { setOpen(g.id); again(); window.scrollTo(0, 0); }}>
              <span aria-hidden="true" className="game-card-mark">{g.mark}</span>
              <span className="font-display text-lg font-bold leading-tight">{g.title}</span>
              <span className="text-sm text-soft">{g.blurb}</span>
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}

function Player() {
  const { profile } = useLearner();
  return profile ? <Play key={profile.id} student={profile.id} /> : null;
}

export default function PlayPage() {
  return <LearnerPage><Player /></LearnerPage>;
}
