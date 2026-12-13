'use client';

import { useEffect, useState } from 'react';
import type { GameProps } from '@/components/games/types';
import {
  PADS,
  extend,
  flashPlan,
  inputStartsAt,
  judgeTap,
  scoreFor,
  targetFor,
} from '@/lib/games/light-steps';

type Phase = 'idle' | 'showing' | 'input' | 'done';

interface State {
  phase: Phase;
  sequence: number[];
  entered: number[];
  lit: number | null;
  message: string;
}

const COLOURS: Record<(typeof PADS)[number]['id'], { bg: string; ink: string }> = {
  red: { bg: '#e5484d', ink: '#ffffff' },
  green: { bg: '#30a46c', ink: '#ffffff' },
  blue: { bg: '#3e63dd', ink: '#ffffff' },
  yellow: { bg: '#f5c542', ink: '#1f1f1f' },
};

export default function LightSteps({ level, onFinish }: GameProps) {
  const target = targetFor(level);
  const [state, setState] = useState<State>({
    phase: 'idle',
    sequence: [],
    entered: [],
    lit: null,
    message: 'Press Start. Watch the pads light up, then repeat the order.',
  });

  const { phase, sequence } = state;

  useEffect(() => {
    if (phase !== 'showing') return;
    const timers: number[] = [];
    for (const flash of flashPlan(sequence)) {
      timers.push(window.setTimeout(() => setState((s) => ({ ...s, lit: flash.pad })), flash.on));
      timers.push(window.setTimeout(() => setState((s) => ({ ...s, lit: null })), flash.off));
    }
    timers.push(
      window.setTimeout(
        () =>
          setState((s) => ({
            ...s,
            phase: 'input',
            entered: [],
            lit: null,
            message: 'Your turn. Tap the pads in the same order.',
          })),
        inputStartsAt(sequence),
      ),
    );
    return () => {
      for (const timer of timers) window.clearTimeout(timer);
    };
  }, [phase, sequence]);

  function start() {
    if (state.phase !== 'idle') return;
    setState({
      phase: 'showing',
      sequence: extend([], Math.random),
      entered: [],
      lit: null,
      message: 'Watch carefully.',
    });
  }

  function tap(pad: number) {
    if (state.phase !== 'input') return;
    const verdict = judgeTap(state.sequence, state.entered, pad);

    if (verdict === 'wrong') {
      const steps = state.sequence.length - 1;
      setState({ ...state, phase: 'done', lit: null, message: `Not that one. You reached ${steps} steps.` });
      onFinish({ won: false, score: scoreFor(steps) });
      return;
    }

    if (verdict === 'continue') {
      setState({ ...state, entered: [...state.entered, pad] });
      return;
    }

    const steps = state.sequence.length;
    if (steps >= target) {
      setState({ ...state, phase: 'done', lit: null, entered: [], message: `You reached ${steps} steps. You win!` });
      onFinish({ won: true, score: scoreFor(steps) });
      return;
    }

    setState({
      ...state,
      phase: 'showing',
      sequence: extend(state.sequence, Math.random),
      entered: [],
      lit: null,
      message: `Step ${steps + 1} coming up. Watch carefully.`,
    });
  }

  const accepting = state.phase === 'input';

  return (
    <div className="game">
      <p className="text-center">
        Watch the pads, then tap them in the same order. Each round adds one more step.
      </p>
      <div className="game-bar">
        <span>Steps {state.sequence.length} of {target}</span>
        <span>{state.phase === 'input' ? `Tapped ${state.entered.length} of ${state.sequence.length}` : ''}</span>
      </div>
      <p role="status" className="text-center font-semibold">{state.message}</p>

      <div
        className="game-board"
        role="group"
        aria-label="Coloured pads"
        style={{ gridTemplateColumns: 'repeat(2, minmax(0, 1fr))' }}
      >
        {PADS.map((pad, index) => {
          const lit = state.lit === index;
          const colour = COLOURS[pad.id];
          return (
            <button
              key={pad.id}
              type="button"
              className="game-tile"
              disabled={!accepting}
              aria-label={`${pad.name} pad, number ${pad.number}`}
              onClick={() => tap(index)}
              style={{
                background: colour.bg,
                color: colour.ink,
                filter: lit ? 'brightness(1.7)' : undefined,
                transform: lit ? 'scale(1.04)' : undefined,
                boxShadow: lit ? '0 0 0 4px rgb(255 255 255 / 0.7)' : undefined,
              }}
            >
              <span className="flex flex-col items-center leading-tight">
                <span>{pad.number}</span>
                <span className="text-sm font-semibold">{pad.name}</span>
              </span>
            </button>
          );
        })}
      </div>

      {state.phase === 'idle' && (
        <button type="button" className="btn btn-primary" onClick={start}>
          Start
        </button>
      )}
    </div>
  );
}
