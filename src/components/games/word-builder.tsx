'use client';

import { useState } from 'react';
import type { GameProps, Level } from '@/components/games/types';
import {
  ROUNDS,
  isSpelledCorrectly,
  outcome,
  pickWords,
  scrambleLetters,
} from '@/lib/games/word-builder';

interface Round {
  word: string;
  hint: string;
  letters: string[];
}

interface State {
  rounds: Round[];
  index: number;
  /** Indexes into the round's letters, in the order they were tapped. */
  picked: number[];
  solved: number;
  message: string;
  done: boolean;
}

function buildRounds(level: Level): Round[] {
  return pickWords(level, Math.random).map((entry) => ({
    word: entry.word,
    hint: entry.hint,
    letters: scrambleLetters(entry.word, Math.random),
  }));
}

export default function WordBuilder({ level, onFinish }: GameProps) {
  const [state, setState] = useState<State>(() => ({
    rounds: buildRounds(level),
    index: 0,
    picked: [],
    solved: 0,
    message: 'Tap the letters in the right order to spell the word.',
    done: false,
  }));

  function commit(prev: State, next: State) {
    setState(next);
    if (next.done && !prev.done) onFinish(outcome(next.solved));
  }

  function nextRound(prev: State, solvedNow: boolean, message: string): State {
    const index = prev.index + 1;
    const solved = prev.solved + (solvedNow ? 1 : 0);
    const done = index >= ROUNDS;
    return {
      ...prev,
      index,
      picked: [],
      solved,
      done,
      message: done ? `Game over. You spelled ${solved} of ${ROUNDS} words.` : message,
    };
  }

  function tapLetter(prev: State, letterIndex: number) {
    const round = prev.rounds[prev.index];
    if (prev.done || !round || prev.picked.includes(letterIndex)) return;
    if (prev.picked.length >= round.word.length) return;

    const picked = [...prev.picked, letterIndex];
    if (picked.length < round.word.length) {
      commit(prev, { ...prev, picked });
      return;
    }

    const attempt = picked.map((i) => round.letters[i]).join('');
    if (isSpelledCorrectly(attempt, round.word)) {
      commit(prev, nextRound(prev, true, 'Well done! Next word.'));
    } else {
      commit(prev, { ...prev, picked: [], message: 'Not quite. Try again.' });
    }
  }

  function removeLetter(prev: State, slot: number) {
    if (prev.done) return;
    setState({ ...prev, picked: prev.picked.filter((_, i) => i !== slot) });
  }

  function skip(prev: State) {
    if (prev.done) return;
    const round = prev.rounds[prev.index];
    commit(prev, nextRound(prev, false, `Skipped. The word was "${round?.word ?? ''}".`));
  }

  const round = state.rounds[state.index];
  const showing = !state.done && round !== undefined;

  return (
    <div className="game">
      <p className="text-center">
        Tap the letters to spell the word. Tap a letter in your answer to take it back.
      </p>
      <div className="game-bar">
        <span>Word {Math.min(state.index + 1, ROUNDS)} of {ROUNDS}</span>
        <span>Solved {state.solved}</span>
      </div>
      <p role="status" className="text-center font-semibold">{state.message}</p>

      {showing && round && (
        <>
          <p className="text-center">Hint: {round.hint}</p>

          <div className="game-keys" role="group" aria-label="Your answer">
            {round.word.split('').map((_, slot) => {
              const letterIndex = state.picked[slot];
              if (letterIndex === undefined) {
                return (
                  <button
                    key={`slot-${slot}`}
                    type="button"
                    className="game-tile"
                    data-empty="true"
                    disabled
                    aria-label={`Empty box ${slot + 1}`}
                  />
                );
              }
              const letter = round.letters[letterIndex] ?? '';
              return (
                <button
                  key={`slot-${slot}`}
                  type="button"
                  className="game-tile"
                  data-on="true"
                  aria-label={`Remove letter ${letter} from box ${slot + 1}`}
                  onClick={() => removeLetter(state, slot)}
                >
                  {letter}
                </button>
              );
            })}
          </div>

          <div className="game-keys" role="group" aria-label="Letters">
            {round.letters.map((letter, i) => {
              const used = state.picked.includes(i);
              return (
                <button
                  key={`letter-${i}`}
                  type="button"
                  className="game-tile"
                  data-empty={used ? 'true' : undefined}
                  disabled={used}
                  aria-label={`Letter ${letter}`}
                  onClick={() => tapLetter(state, i)}
                >
                  {used ? '' : letter}
                </button>
              );
            })}
          </div>

          <button type="button" className="btn btn-quiet" onClick={() => skip(state)}>
            Skip
          </button>
        </>
      )}
    </div>
  );
}
