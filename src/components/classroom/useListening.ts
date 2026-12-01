'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import type { Director } from '@/lib/classroom/director';
import { authHeaders } from '@/lib/client/supabase';
import { readSettings } from '@/lib/client/settings';
import { languageTag, type LanguageId } from '@/lib/languages';
import { availableRecognizers, browserRecognitionSupported, listenWithBrowser, listenWithServer, micErrorFrom, MIC_MESSAGES, type Listening, type ListenEvents, type MicErrorKind, type RecognizerKind } from '@/lib/speech/recognizer';
import { VoiceActivity } from '@/lib/speech/vad';
import { addMetric } from '@/lib/storage/metrics';

interface Options {
  director: Director;
  allowed: boolean;
  serverStt: boolean;
  /** Recognition that sends audio to the browser maker was approved. */
  browserCloud: boolean;
  language: LanguageId;
  studentRef: string;
  sessionRef: string;
  onQuestion: (text: string) => void;
}

/** The microphone: push to talk, and optionally listening while the teacher talks. */
export function useListening({ director, allowed, serverStt, browserCloud, language, studentRef, sessionRef, onQuestion }: Options) {
  const [listening, setListening] = useState(false);
  const [transcript, setTranscript] = useState('');
  const [message, setMessage] = useState<string | null>(null);
  const [handsFree, setHandsFree] = useState(false);
  /** Sends a recording that did not get through once more. */
  const [unsent, setUnsent] = useState<{ again: (events: ListenEvents) => Listening } | null>(null);
  const current = useRef<Listening | null>(null);
  const broken = useRef(new Set<RecognizerKind>());
  const question = useRef(onQuestion);
  /** The hands free listener, which keeps the last moment of sound. */
  const watcher = useRef<VoiceActivity | null>(null);
  useEffect(() => { question.current = onQuestion; }, [onQuestion]);

  const choose = useCallback((): RecognizerKind | undefined => {
    const onDevice = readSettings().onDevice.includes(languageTag(language));
    const options = availableRecognizers(serverStt, { onDevice, cloudApproved: browserCloud }).filter((k) => !broken.current.has(k));
    const preferred = readSettings().listen;
    return preferred !== 'auto' && options.includes(preferred) ? preferred : options[0];
  }, [serverStt, browserCloud, language]);

  /** Runs one attempt to get a question, however it is heard. */
  const run = useCallback((kind: RecognizerKind, trigger: 'button' | 'voice', begin: (events: ListenEvents) => Listening) => {
    setMessage(null);
    setUnsent(null);
    setTranscript('');
    setListening(true);
    let failure: MicErrorKind | null = null;
    let explanation: string | undefined;
    let handle: Listening | null = null;
    const events: ListenEvents = {
      onInterim: setTranscript,
      onResult: (text, ms) => {
        addMetric({ name: 'speech_recognition', ms, source: kind });
        question.current(text);
      },
      onError: (error, message) => { failure = error; explanation = message; },
      onUnsent: (again) => { if (current.current === handle) setUnsent({ again }); },
      onEnd: () => {
        if (current.current !== handle) return;
        current.current = null;
        setListening(false);
        setTranscript('');
        if (!failure) return;
        // A false alarm in hands free mode must not stall the lesson.
        if (trigger === 'voice' && failure === 'no-speech') { director.resume(); return; }
        if ((failure === 'network' || failure === 'unsupported') && kind === 'browser') broken.current.add('browser');
        if (failure === 'permission') setHandsFree(false);
        // Only mention another way of listening when there really is one.
        const next = failure === 'network' || failure === 'unsupported' ? choose() : undefined;
        const another = next && next !== kind;
        setMessage(another ? 'That way of listening did not work. Tap the microphone to try another.' : explanation ?? MIC_MESSAGES[failure]);
      },
    };
    handle = begin(events);
    current.current = handle;
  }, [choose, director]);

  const start = useCallback((trigger: 'button' | 'voice', eventAt?: number) => {
    if (current.current) return;
    // Silence the teacher first, so the child can speak straight away.
    director.interrupt(eventAt);
    if (!allowed) return setMessage('A grown-up can turn on the microphone in the Parent area. You can type your question now.');
    const kind = choose();
    if (!kind) return setMessage(MIC_MESSAGES[browserRecognitionSupported() && !browserCloud ? 'not-allowed' : 'unsupported']);
    run(kind, trigger, (events) => (kind === 'browser'
      ? listenWithBrowser(events, { language: languageTag(language), onDevice: readSettings().onDevice.includes(languageTag(language)) })
      : listenWithServer(events, {
        studentRef, sessionRef: sessionRef || 'session-pending', headers: authHeaders,
        language,
        // Speech that interrupted the lesson has already begun: record it from its first word.
        capture: trigger === 'voice' ? () => watcher.current?.capture() ?? null : undefined,
      })));
  }, [allowed, browserCloud, choose, director, language, run, studentRef, sessionRef]);

  const resend = useCallback(() => {
    if (current.current || !unsent) return;
    director.interrupt();
    run('server', 'button', unsent.again);
  }, [director, run, unsent]);

  const stop = useCallback(() => current.current?.stop(), []);
  const cancel = useCallback(() => {
    current.current?.cancel();
    current.current = null;
    setListening(false);
    setTranscript('');
    setUnsent(null);
  }, []);
  useEffect(() => () => { current.current?.cancel(); current.current = null; }, []);

  const startRef = useRef(start);
  useEffect(() => { startRef.current = start; }, [start]);

  // Hands free: watch the microphone level and stop the lesson when the child speaks.
  useEffect(() => {
    if (!handsFree || !allowed) return;
    let stream: MediaStream | null = null;
    let stopped = false;
    const activity = new VoiceActivity({
      onSpeechStart: (detectedAt) => {
        const { phase } = director.getState();
        if (current.current || !['teaching', 'returning', 'preparing', 'checking'].includes(phase)) return;
        startRef.current('voice', detectedAt);
      },
    });
    // The teacher's own voice from the speakers should not count as the child.
    const unsubscribe = director.subscribe(() => { activity.strict = ['teaching', 'returning'].includes(director.getState().phase); });
    void (async () => {
      try {
        stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true } });
        if (stopped) return stream.getTracks().forEach((t) => t.stop());
        await activity.start(stream);
        watcher.current = activity;
        // Only a server recording can use the kept sound; the browser's recogniser opens the microphone itself.
        if (serverStt) await activity.keepRecentSound(stream);
        document.documentElement.dataset.handsFree = 'on';
      } catch (error) {
        setHandsFree(false);
        setMessage(MIC_MESSAGES[micErrorFrom(error)]);
      }
    })();
    return () => {
      stopped = true;
      unsubscribe();
      watcher.current = null;
      activity.stop();
      stream?.getTracks().forEach((t) => t.stop());
      delete document.documentElement.dataset.handsFree;
    };
  }, [handsFree, allowed, director, serverStt]);

  return {
    listening, transcript, message, handsFree, setHandsFree,
    start: (eventAt?: number) => start('button', eventAt), stop, cancel,
    resend: unsent ? resend : null,
    clearMessage: () => { setMessage(null); setUnsent(null); },
  };
}
