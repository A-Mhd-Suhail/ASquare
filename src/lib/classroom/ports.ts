import type { TeachEvent, TeachRequestInput } from '../teaching/protocol';

/** Anything the director can pause and continue: an animation, speech, a timer. */
export interface PlaybackHandle {
  pause(): void;
  resume(): void;
  cancel(): void;
  /** Resolves when playback completes. Never resolves while paused or after cancel. */
  readonly done: Promise<void>;
  /** 0 to 1. */
  progress(): number;
}

export interface Animator {
  play(sectionId: string, stepIndex: number): PlaybackHandle;
}

export interface Narrator {
  /** `onSound` is true only while sound is really coming out, and false in every gap, pause and cancel. */
  speak(text: string, options?: { onStart?: () => void; onSound?: (on: boolean) => void }): PlaybackHandle;
}

export type TeachStream = (request: TeachRequestInput, signal: AbortSignal) => AsyncIterable<TeachEvent>;

export interface Clock {
  now(): number;
  setTimeout(callback: () => void, ms: number): unknown;
  clearTimeout(handle: unknown): void;
}

export const systemClock: Clock = {
  now: () => (typeof performance !== 'undefined' ? performance.now() : Date.now()),
  setTimeout: (callback, ms) => setTimeout(callback, ms),
  clearTimeout: (handle) => clearTimeout(handle as ReturnType<typeof setTimeout>),
};

/** A pausable delay. */
export function timerHandle(clock: Clock, ms: number): PlaybackHandle {
  let remaining = ms;
  let startedAt = 0;
  let timer: unknown;
  let finished = false;
  let cancelled = false;
  let resolve!: () => void;
  const done = new Promise<void>((r) => { resolve = r; });
  const run = () => {
    if (finished || cancelled || timer !== undefined) return;
    startedAt = clock.now();
    timer = clock.setTimeout(() => { timer = undefined; finished = true; remaining = 0; resolve(); }, remaining);
  };
  const stop = () => {
    if (timer === undefined) return;
    clock.clearTimeout(timer);
    timer = undefined;
    remaining = Math.max(0, remaining - (clock.now() - startedAt));
  };
  run();
  return {
    done,
    pause: stop,
    resume: run,
    cancel: () => { stop(); cancelled = true; },
    progress: () => {
      if (ms <= 0 || finished) return 1;
      const left = timer === undefined ? remaining : remaining - (clock.now() - startedAt);
      return Math.min(1, Math.max(0, 1 - left / ms));
    },
  };
}
