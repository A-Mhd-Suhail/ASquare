'use client';

import { useEffect, useState, useSyncExternalStore } from 'react';
import { BoardAnimator } from '@/components/board/animator';
import { Board } from '@/components/board/Board';
import { Director } from '@/lib/classroom/director';
import type { TeachStream } from '@/lib/classroom/ports';
import { validateStep, type SectionIndex } from '@/lib/scene/validate';
import { understand } from '@/lib/teaching/intent';
import { CaptionNarrator } from '@/lib/speech/narrators';

/** The same built-in teaching logic and board as the classroom, run in the page with captions only. */
const demoStream: TeachStream = async function* (request) {
  const intent = understand({ message: request.message, grade: request.grade, mode: request.mode, focus: request.lesson?.focus });
  if (intent.kind !== 'builtin') return;
  yield { type: 'meta', source: 'builtin', title: intent.lesson.title };
  const section: SectionIndex = new Map();
  for (const raw of intent.lesson.steps) {
    const result = validateStep(raw, section);
    // The demo moves on by itself, so it leaves out the check questions.
    if (result.ok) yield { type: 'step', step: { ...result.step, check: undefined } };
  }
  yield { type: 'done', timing: { totalMs: 0 } };
};

const LESSON = 'What is 4 + 3?';
const DOUBT = 'Why is this happening?';

export function LiveDemo() {
  const [{ director, animator }] = useState(() => {
    const animator = new BoardAnimator();
    const director = new Director({ grade: 'c1', studentRef: 'landing-demo', sessionRef: 'landing-demo', animator, narrator: new CaptionNarrator(1.1), stream: demoStream });
    return { animator, director };
  });
  const state = useSyncExternalStore(director.subscribe, director.getState, director.getState);
  const [started, setStarted] = useState(false);

  useEffect(() => {
    director.revive();
    return () => director.dispose();
  }, [director]);

  const start = () => { setStarted(true); animator.forget(); director.startLesson(LESSON); };
  const doubt = state.tracks.length > 1;

  return (
    <figure className="on-board flex flex-col gap-3" data-testid="demo">
      <div className="flex h-[26rem] flex-col lg:h-[21rem]">
        <Board tracks={state.tracks} activeId={director.active()?.id} animator={animator}
          empty={<div><p className="text-2xl">What is 4 + 3?</p><button type="button" className="btn btn-sun btn-big mt-4" onClick={start}>Watch Nebula explain</button></div>} />
      </div>
      <figcaption className="min-h-14 text-chalk/90" aria-live="polite">
        <p>{!started ? 'A real lesson, drawn live in your browser.' : state.phase === 'finished' ? 'Lesson finished.' : state.caption}</p>
      </figcaption>
      {started && (
        <div className="flex flex-wrap gap-2">
          {!doubt && state.phase !== 'finished' && <button type="button" className="btn btn-sun" onClick={(e) => director.ask(DOUBT, e.timeStamp)}>Interrupt: “Why is this happening?”</button>}
          {state.phase === 'paused' ? <button type="button" className="btn btn-primary" onClick={() => director.resume()}>Continue</button>
            : state.phase === 'finished' ? <button type="button" className="btn btn-quiet" onClick={start}>Watch again</button>
            : <button type="button" className="btn btn-quiet" onClick={(e) => director.interrupt(e.timeStamp)}>Pause</button>}
        </div>
      )}
    </figure>
  );
}
