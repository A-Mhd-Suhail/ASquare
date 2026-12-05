'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { asCharacter, type CharacterState } from '@/lib/characters/registry';
import { START, step, type FlowEvent, type FlowState } from '@/lib/handwriting/flow';
import type { Mistake } from '@/lib/handwriting/schema';
import { SAY, langOf } from '@/lib/handwriting/teaching';
import { authHeaders } from '@/lib/client/supabase';
import { readSettings } from '@/lib/client/settings';
import { asLanguage, languageTag } from '@/lib/languages';
import { availableRecognizers, listenWithBrowser, listenWithServer, MIC_MESSAGES, micErrorFrom, type Listening } from '@/lib/speech/recognizer';
import type { Profile } from '@/lib/storage/types';
import { useTeacherVoice, useTestSound } from '../tests/TestCompanion';

/**
 * The selected cartoon teacher for written work: the same character, voice and listening the
 * rest of the app uses. It holds the flow (notice, explain, ask, listen, teach, retry) and
 * what the teacher is saying and pointing at now.
 */
export function useWorkTeacher(profile: Profile, serverStt: boolean, browserCloud: boolean) {
  const language = asLanguage(profile.language);
  const voice = useTeacherVoice(profile, language);
  const [sound, setSound] = useTestSound();
  const [flow, setFlow] = useState<FlowState>(START);
  const flowRef = useRef<FlowState>(START);
  const [line, setLine] = useState('');
  const [focus, setFocus] = useState<Mistake | null>(null);
  const [mood, setMood] = useState<CharacterState>('idle');
  const [heard, setHeard] = useState('');
  const [listening, setListening] = useState(false);
  const [micProblem, setMicProblem] = useState('');
  const handle = useRef<Listening | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const soundRef = useRef(sound);
  useEffect(() => { soundRef.current = sound; }, [sound]);

  const say = useCallback((text: string, as: CharacterState = 'explaining') => {
    setLine(text);
    setMood(as);
    if (soundRef.current) voice.speak(text); else voice.stop();
  }, [voice]);

  const apply = useCallback((event: FlowEvent) => {
    const out = step(flowRef.current, event, language);
    flowRef.current = out.state;
    setFlow(out.state);
    if (out.focus !== undefined) setFocus(out.focus);
    if (out.say) say(out.say, out.state.phase === 'watching' ? 'cheering' : out.state.phase === 'retry' ? 'encouraging' : 'explaining');
    if (timer.current) clearTimeout(timer.current);
    if (out.say) timer.current = setTimeout(() => setMood((m) => (m === 'cheering' || m === 'encouraging' ? 'idle' : m)), 3000);
  }, [language, say]);

  const stopListening = useCallback(() => { handle.current?.cancel(); handle.current = null; setListening(false); }, []);
  const listen = useCallback((onText: (text: string) => void) => {
    if (handle.current) return;
    voice.stop();
    setMicProblem('');
    if (!profile.voiceInput) return setMicProblem('A grown-up can turn on the microphone in the Parent area. You can type your answer instead.');
    const onDevice = readSettings().onDevice.includes(languageTag(language));
    const kind = availableRecognizers(serverStt, { onDevice, cloudApproved: browserCloud })[0];
    if (!kind) return setMicProblem(MIC_MESSAGES.unsupported);
    setListening(true);
    setMood('listening');
    let failed = false;
    const events = {
      onInterim: setHeard,
      onResult: (text: string) => { setHeard(''); onText(text); },
      onError: (error: ReturnType<typeof micErrorFrom>, message?: string) => { failed = true; setMicProblem(message ?? MIC_MESSAGES[error]); },
      onEnd: () => { handle.current = null; setListening(false); setHeard(''); if (failed) setMood('idle'); },
    };
    handle.current = kind === 'browser'
      ? listenWithBrowser(events, { language: languageTag(language), onDevice })
      : listenWithServer(events, { studentRef: profile.id, sessionRef: `work-${profile.id}`.slice(0, 64), headers: authHeaders, language });
  }, [profile.id, profile.voiceInput, serverStt, browserCloud, language, voice]);

  useEffect(() => () => { handle.current?.cancel(); if (timer.current) clearTimeout(timer.current); }, []);

  return {
    character: asCharacter(profile.teacher), language, t: SAY[langOf(language)], flow, line, focus, mood: voice.talking ? 'speaking' as CharacterState : mood, talking: voice.talking,
    sound, setSound, say, apply, note: (text: string, as: CharacterState = 'idle') => { setLine(text); setMood(as); }, listen, stopListening, listening, heard, micProblem, stopSpeaking: voice.stop,
    clear: () => { flowRef.current = START; setFlow(START); setFocus(null); setLine(''); setMood('idle'); },
  };
}
export type WorkTeacher = ReturnType<typeof useWorkTeacher>;
