'use client';

import { useRef, useState } from 'react';
import { useDeviceVoices } from '@/lib/client/useDeviceVoices';
import { readSettings } from '@/lib/client/settings';
import { asLanguage, languageTag, LANGUAGES } from '@/lib/languages';
import { browserNarrator } from '@/lib/speech/narrators';
import { resolveTeacherVoices, type TeacherVoiceId } from '@/lib/speech/voices';
import type { PlaybackHandle } from '@/lib/classroom/ports';
import type { Profile } from '@/lib/storage/types';

/** What the teacher says when a voice is previewed. Tamil and Telugu await a native speaker's check. */
const SAMPLE = {
  en: 'Hello! I am Nebula, your teacher. Let us learn something new today.',
  ta: 'வணக்கம்! நான் நெபுலா, உங்கள் ஆசிரியர். இன்று புதிதாக ஒன்றைக் கற்போம்.',
  te: 'నమస్తే! నేను నెబ్యులా, మీ టీచర్‌ను. ఈ రోజు కొత్తగా ఏదైనా నేర్చుకుందాం.',
};

/** The student's choice of the teacher's voice, with a preview of each. */
export function TeacherVoice({ profile, onChoose, allowRemote = false }: { profile: Profile; onChoose(id: TeacherVoiceId): void; allowRemote?: boolean }) {
  const voices = useDeviceVoices();
  const language = asLanguage(profile.language);
  const tag = languageTag(language);
  const resolved = resolveTeacherVoices(voices, tag, { localOnly: !allowRemote });
  const [playing, setPlaying] = useState<TeacherVoiceId | null>(null);
  const [problem, setProblem] = useState('');
  const current = useRef<PlaybackHandle | null>(null);
  const cloudVoice = (() => { try { return readSettings().narrator === 'server'; } catch { return false; } })();

  function preview(id: TeacherVoiceId) {
    current.current?.cancel();
    setProblem('');
    setPlaying(id);
    const narrator = browserNarrator(0.95, () => { setPlaying(null); setProblem(`No sound could be played. Check the volume and that ${language === 'en' ? 'an English' : `a ${LANGUAGES[language].name}`} voice is installed.`); }, { language, allowRemote, teacherVoice: id });
    const handle = narrator.speak(SAMPLE[language]);
    current.current = handle;
    void handle.done.then(() => setPlaying((now) => (now === id ? null : now)));
  }

  return (
    <section aria-label="Teacher voice" className="space-y-3" data-testid="teacher-voice">
      <div>
        <h2 className="text-lg font-bold">Teacher voice</h2>
        <p className="text-sm text-soft">Choose how {profile.nickname}’s teacher sounds. Press Preview to hear each one.</p>
      </div>
      {cloudVoice && <p className="rounded-xl bg-marigold-soft p-2 text-sm">A grown-up has switched this device to the cloud voice, which is one fixed voice. These choices apply to the voices on this device.</p>}
      <div role="radiogroup" aria-label="Teacher voice" className="grid gap-2">
        {resolved.map(({ choice, voice, exact, note }) => {
          const selected = profile.voice === choice.id;
          return (
            <div key={choice.id} data-testid={`voice-${choice.id}`} data-selected={selected || undefined} className={`rounded-xl border-2 p-3 ${selected ? 'border-pen bg-marigold-soft' : 'border-line bg-surface'}`}>
              <div className="flex flex-wrap items-center gap-2">
                <button type="button" role="radio" aria-checked={selected} className="flex min-w-0 flex-1 items-start gap-3 text-left" onClick={() => onChoose(choice.id)}>
                  <span aria-hidden="true" className={`mt-1 grid h-5 w-5 shrink-0 place-items-center rounded-full border-2 ${selected ? 'border-pen bg-pen text-white' : 'border-line'}`}>{selected ? '✓' : ''}</span>
                  <span className="min-w-0">
                    <span className="block font-bold">{choice.label} <span className="text-sm font-normal text-soft">({choice.gender === 'female' ? 'Female' : 'Male'})</span>{selected && <span className="sr-only"> selected</span>}</span>
                    <span className="block text-sm">{choice.description}</span>
                    <span className="block text-xs text-soft" data-testid={`voice-name-${choice.id}`}>{voice ? `Uses “${voice.name}” on this device` : 'No voice on this device'}</span>
                  </span>
                </button>
                <button type="button" className="btn btn-quiet !min-h-10" disabled={!voice} aria-label={`Preview ${choice.label}`} onClick={() => preview(choice.id)}>{playing === choice.id ? 'Playing…' : 'Preview'}</button>
              </div>
              {note && !exact && <p className="mt-1 text-sm" data-testid={`voice-note-${choice.id}`}>{note}</p>}
            </div>
          );
        })}
      </div>
      {problem && <p role="alert" className="text-danger">{problem}</p>}
      {!profile.voice && <p className="text-sm text-soft">No choice yet: the device picks a voice for now.</p>}
    </section>
  );
}
