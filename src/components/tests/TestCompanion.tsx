'use client';

import { GRADES } from '@/lib/grades';
import { useCallback, useEffect, useRef, useState } from 'react';
import { CHARACTERS, type CharacterId, type CharacterState } from '@/lib/characters/registry';
import type { PlaybackHandle } from '@/lib/classroom/ports';
import type { LanguageId } from '@/lib/languages';
import { browserNarrator } from '@/lib/speech/narrators';
import type { Profile } from '@/lib/storage/types';
import { CharacterBurst } from '../characters/CharacterBurst';
import { CharacterFigure } from '../characters/CharacterFigure';
import { usePointAt } from '../characters/usePointAt';

const SOUND_KEY = 'avt:v1:test-sound';

/** Whether the teacher talks during tests. On unless the child turned it off, and remembered. */
export function useTestSound(): [boolean, (on: boolean) => void] {
  const [on, setOn] = useState(() => {
    try { return localStorage.getItem(SOUND_KEY) !== 'off'; } catch { return true; }
  });
  const set = useCallback((value: boolean) => {
    setOn(value);
    try { localStorage.setItem(SOUND_KEY, value ? 'on' : 'off'); } catch { /* not kept */ }
  }, []);
  return [on, set];
}

/**
 * The teacher's voice for a test. "talking" follows the real sound events of the voice that is
 * playing. A counter makes every older sound event harmless once something newer has begun.
 */
export function useTeacherVoice(profile: Profile, language: LanguageId) {
  const generation = useRef(0);
  const playing = useRef<PlaybackHandle | null>(null);
  const [talking, setTalking] = useState(false);
  const stop = useCallback(() => {
    generation.current++;
    playing.current?.cancel();
    playing.current = null;
    setTalking(false);
  }, []);
  const speak = useCallback((text: string) => {
    stop();
    const mine = generation.current;
    const current = () => generation.current === mine;
    const narrator = browserNarrator(GRADES[profile.grade].speechRate, () => { if (current()) setTalking(false); }, { language, teacherVoice: profile.voice });
    const handle = narrator.speak(text, { onSound: (on) => { if (current()) setTalking(on); } });
    playing.current = handle;
    void handle.done.then(() => { if (current()) { playing.current = null; setTalking(false); } }, () => undefined);
  }, [stop, language, profile.voice, profile.grade]);
  useEffect(() => stop, [stop]);
  return { talking, speak, stop };
}

interface Props {
  id: CharacterId;
  state: CharacterState;
  line: string;
  talking: boolean;
  /** Plays the burst when this changes; absent for no burst. */
  burstKey?: string;
  /** The element the teacher points at while helping, and a key that says when it has changed. */
  pointTarget?: () => Element | null;
  pointKey?: string;
  /** What the teacher stands beside on a wide screen: the question, the chosen answer, or the feedback. */
  standBeside?: () => Element | null;
}

/**
 * The student's own teacher beside (large screens) or above (small screens) the test, with a
 * speech bubble. On a large screen it slides down the side to stand beside what matters now: the
 * question, the answer just chosen, or the feedback. It never sits over the question, the choices
 * or the buttons, and it is a small helper, not the main content.
 */
export function TestCompanion({ id, state, line, talking, burstKey, pointTarget, pointKey = '', standBeside }: Props) {
  const wrapper = useRef<HTMLDivElement>(null);
  const aside = useRef<HTMLElement>(null);
  const lane = useRef<HTMLDivElement>(null);
  const [shift, setShift] = useState(0);
  const point = usePointAt(id, wrapper, () => pointTarget?.() ?? null, pointKey);
  const name = CHARACTERS[id].name;

  useEffect(() => {
    let frame = 0;
    const place = () => {
      const column = aside.current;
      const inner = lane.current;
      const target = standBeside?.();
      if (!column || !inner || !target || !window.matchMedia('(min-width: 1024px)').matches) return setShift(0);
      const top = target.getBoundingClientRect().top - column.getBoundingClientRect().top;
      const room = Math.max(0, column.clientHeight - inner.offsetHeight);
      setShift(Math.round(Math.min(room, Math.max(0, top - 8))));
    };
    const soon = () => { cancelAnimationFrame(frame); frame = requestAnimationFrame(place); };
    soon();
    // Feedback appears a moment after the answer: stand beside it once it has.
    const settle = setTimeout(soon, 200);
    window.addEventListener('resize', soon);
    return () => { cancelAnimationFrame(frame); clearTimeout(settle); window.removeEventListener('resize', soon); };
    // "standBeside" is read fresh each time; "pointKey" says when what it finds has changed.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pointKey]);

  return (
    <aside ref={aside} className="flex items-center gap-3 lg:self-stretch lg:items-stretch" data-testid="test-companion" data-companion-state={state} data-shift={shift} aria-label={`${name}, your teacher`}>
      <div ref={lane} className="flex min-w-0 flex-1 items-center gap-3 motion-safe:lg:transition-transform motion-safe:lg:duration-500 lg:h-fit lg:w-full lg:flex-none lg:flex-col lg:items-stretch lg:gap-3" style={{ transform: shift ? `translateY(${shift}px)` : undefined }} data-testid="test-companion-lane">
        <div ref={wrapper} className="relative shrink-0 lg:mx-auto lg:order-2">
          <CharacterFigure id={id} state={state} point={point} talking={talking} className="h-24 w-auto lg:h-40" label={`${name}, your teacher`} />
          {burstKey && <CharacterBurst key={burstKey} id={id} />}
        </div>
        <div className="relative min-w-0 flex-1 rounded-[var(--radius-card)] border border-line bg-surface px-4 py-3 lg:order-1 lg:flex-none" data-testid="teacher-bubble">
          <p className="text-base font-bold text-ink lg:text-lg" data-testid="teacher-line" aria-live="polite">{line}</p>
          <span aria-hidden="true" className="absolute -left-[7px] top-1/2 h-3 w-3 -translate-y-1/2 rotate-45 border-b border-l border-line bg-surface lg:-bottom-[7px] lg:left-1/2 lg:top-auto lg:-translate-x-1/2 lg:translate-y-0 lg:-rotate-45 lg:border-b lg:border-l" />
        </div>
      </div>
    </aside>
  );
}
