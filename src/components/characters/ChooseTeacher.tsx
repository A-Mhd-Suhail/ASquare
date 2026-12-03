'use client';

import { useEffect, useRef, useState } from 'react';
import { CHARACTER_IDS, CHARACTERS, type CharacterId, type CharacterState } from '@/lib/characters/registry';
import { browserNarrator } from '@/lib/speech/narrators';
import type { PlaybackHandle } from '@/lib/classroom/ports';
import type { Profile } from '@/lib/storage/types';
import { CharacterFigure } from './CharacterFigure';

interface Props {
  profile: Profile;
  /** "first" is the full-screen welcome after a student is set up; "change" sits inside Settings. */
  mode: 'first' | 'change';
  /** Saves the choice. The screen shows any failure and lets the student try again. */
  onConfirm(id: CharacterId): Promise<void>;
  onCancel?(): void;
}

/**
 * Choosing a cartoon teacher. The whole screen takes on the theme of the teacher being looked
 * at, so the student sees the colours they are choosing before they confirm.
 */
export function ChooseTeacher({ profile, mode, onConfirm, onCancel }: Props) {
  const current = profile.teacher;
  const [picked, setPicked] = useState<CharacterId>(current ?? 'pip');
  const [state, setState] = useState<CharacterState>('idle');
  const [saving, setSaving] = useState(false);
  const [problem, setProblem] = useState('');
  const playing = useRef<PlaybackHandle | null>(null);
  const character = CHARACTERS[picked];

  const stop = () => { playing.current?.cancel(); playing.current = null; setState('idle'); };
  // Stop any hello when the screen closes.
  useEffect(() => () => playing.current?.cancel(), []);

  function pick(id: CharacterId) {
    stop();
    setPicked(id);
    setProblem('');
  }

  function hello() {
    stop();
    setProblem('');
    // The mouth follows the voice's own start and end, as in the classroom.
    const narrator = browserNarrator(1, () => { setState('idle'); setProblem('No sound could be played on this device, so here is what they say: “' + character.hello + '”'); }, { language: 'en', teacherVoice: profile.voice });
    const handle = narrator.speak(character.hello, { onSound: (on) => setState(on ? 'speaking' : 'idle') });
    playing.current = handle;
    void handle.done.then(() => { if (playing.current === handle) { playing.current = null; setState('happy'); } });
  }

  async function confirm() {
    stop();
    setSaving(true);
    setProblem('');
    try {
      await onConfirm(picked);
    } catch (error) {
      console.error(error);
      setProblem('Your choice could not be saved. Check the internet connection and try again.');
    } finally {
      setSaving(false);
    }
  }

  const first = mode === 'first';
  return (
    <div data-theme={picked} className={`chooser ${first ? 'chooser-first' : ''}`} data-testid="choose-teacher">
      <div className="mx-auto grid w-full max-w-6xl gap-6 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] lg:gap-10">
        <section aria-label={`${character.name} preview`} className="chooser-stage">
          <div className="chooser-spot">
            <CharacterFigure id={picked} state={state} className="h-60 w-auto sm:h-72 lg:h-[22rem]" label={`${character.name}, ${character.role.toLowerCase()}`} />
          </div>
          <div className="text-center">
            <h2 className="font-display text-3xl font-bold" data-testid="preview-name">{character.name}</h2>
            <p className="text-lg text-soft">{character.role}</p>
            <p className="mx-auto mt-2 max-w-sm">{character.manner}</p>
            <div className="mt-4 flex flex-wrap justify-center gap-2">
              <button type="button" className="btn btn-quiet" onClick={state === 'speaking' ? stop : hello} data-testid="hear-hello">
                {state === 'speaking' ? 'Stop' : `Hear ${character.name} say hello`}
              </button>
            </div>
          </div>
        </section>

        <section aria-labelledby="choose-heading" className="flex flex-col">
          {first ? (
            <>
              <h1 id="choose-heading" className="font-display text-4xl font-bold">Choose your teacher</h1>
              <p className="mt-2 max-w-xl text-lg text-soft">{profile.nickname}, pick the teacher who will teach you on the board. You can change your teacher any time in Settings.</p>
            </>
          ) : (
            <>
              <h2 id="choose-heading" className="font-display text-2xl font-bold">Change teacher</h2>
              <p className="mt-1 text-soft">Your new teacher will teach your next lesson, and the app changes to their colours.</p>
            </>
          )}

          <div role="radiogroup" aria-label="Teachers" className="mt-5 grid grid-cols-1 gap-3 sm:grid-cols-2">
            {CHARACTER_IDS.map((id) => {
              const c = CHARACTERS[id];
              const selected = id === picked;
              return (
                <button
                  key={id} type="button" role="radio" aria-checked={selected} data-theme={id} data-testid={`teacher-card-${id}`}
                  className="teacher-card" onClick={() => pick(id)}
                >
                  <span className="teacher-card-art"><CharacterFigure id={id} state={selected ? 'happy' : 'idle'} className="h-28 w-auto" /></span>
                  <span className="min-w-0 flex-1 text-left">
                    <span className="flex items-center gap-2">
                      <span className="font-display text-xl font-bold">{c.name}</span>
                      {selected && <span className="teacher-card-badge"><span aria-hidden="true">✓</span> Chosen</span>}
                      {!selected && current === id && <span className="tag">Your teacher now</span>}
                    </span>
                    <span className="block text-sm font-bold text-[var(--pen)]">{c.role}</span>
                    <span className="mt-1 block text-sm text-soft">{c.traits.join(', ')}</span>
                    <span className="mt-2 flex gap-1" aria-label={`${c.name}’s colours`}>
                      {c.swatch.map((colour) => <span key={colour} className="h-4 w-8 rounded-full border border-black/10" style={{ background: colour }} />)}
                    </span>
                  </span>
                </button>
              );
            })}
          </div>

          {problem && <p role="alert" className="mt-4 rounded-xl bg-red-50 px-4 py-3 text-danger">{problem}</p>}
          <div className="mt-5 flex flex-wrap items-center gap-3">
            <button type="button" className="btn btn-sun !px-8 !text-lg" onClick={() => void confirm()} disabled={saving || (!first && picked === current)} data-testid="confirm-teacher">
              {saving ? 'Saving…' : first ? `Learn with ${character.name}` : picked === current ? `${character.name} is your teacher` : `Change to ${character.name}`}
            </button>
            {onCancel && <button type="button" className="btn btn-quiet" onClick={onCancel}>Cancel</button>}
          </div>
        </section>
      </div>
    </div>
  );
}
