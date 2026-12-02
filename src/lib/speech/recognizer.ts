import type { LanguageId } from '../languages';
import { VoiceActivity } from './vad';
import { toWav16k } from './wav';

export type MicErrorKind = 'unsupported' | 'not-allowed' | 'permission' | 'no-microphone' | 'no-speech' | 'network' | 'failed';

export const MIC_MESSAGES: Record<MicErrorKind, string> = {
  unsupported: 'This browser cannot listen to your voice. Type your question instead.',
  'not-allowed': 'Voice questions are not switched on here yet. Type your question instead. A grown-up can check Setup in the Parent area.',
  permission: 'The microphone is blocked. A grown-up can allow it in the browser settings. You can type your question now.',
  'no-microphone': 'No microphone was found. Type your question instead.',
  'no-speech': 'I did not hear anything. Tap the microphone and try again, or type.',
  network: 'Voice recognition needs the internet and could not connect. Type your question instead.',
  failed: 'I could not hear that properly. Please try again or type your question.',
};

export interface ListenEvents {
  onInterim(text: string): void;
  onResult(text: string, recognitionMs: number): void;
  /** A message from the server, when it explains the problem better than the usual one. */
  onError(kind: MicErrorKind, message?: string): void;
  /** Always called last. */
  onEnd(): void;
  /**
   * A recording could not be sent for a passing reason. It is kept in memory, and
   * calling `again` sends it once more, so the child need not repeat the question.
   */
  onUnsent?(again: (events: ListenEvents) => Listening): void;
}

const LISTENING = 'I am listening. Ask your question.';
const NOT_STARTED = 'The microphone did not start. Allow it if the browser asks, then try again, or type your question.';
/** How long a browser is given to open the microphone, which includes answering its permission question. */
const OPEN_TIMEOUT_MS = 15_000;
/** The longest a browser recogniser may listen, and how long it is given to finish after being told to. */
const BROWSER_LIMIT_MS = 25_000;
const BROWSER_FINISH_MS = 3_000;

export interface Listening {
  /** Finish and transcribe what was said. */
  stop(): void;
  /** Throw away the recording. */
  cancel(): void;
}

export type RecognizerKind = 'browser' | 'server';

interface BrowserRecognition {
  /** Asks the browser to recognise speech on the device. Newer browsers only. */
  processLocally?: boolean;
  lang: string; interimResults: boolean; continuous: boolean; maxAlternatives: number;
  onresult: ((event: { results: ArrayLike<{ isFinal: boolean; 0: { transcript: string } }> }) => void) | null;
  onstart?: (() => void) | null;
  onerror: ((event: { error: string }) => void) | null;
  onend: (() => void) | null;
  onspeechend: (() => void) | null;
  start(): void; stop(): void; abort(): void;
}
type RecognitionConstructor = (new () => BrowserRecognition) & {
  available?: (options: { langs: string[]; processLocally: boolean }) => Promise<string>;
  install?: (options: { langs: string[]; processLocally: boolean }) => Promise<boolean>;
};

function recognitionConstructor(): RecognitionConstructor | undefined {
  if (typeof window === 'undefined') return undefined;
  const w = window as unknown as { SpeechRecognition?: RecognitionConstructor; webkitSpeechRecognition?: RecognitionConstructor };
  return w.SpeechRecognition ?? w.webkitSpeechRecognition;
}

export const browserRecognitionSupported = () => Boolean(recognitionConstructor());
export const recordingSupported = () => typeof window !== 'undefined' && 'MediaRecorder' in window && Boolean(navigator.mediaDevices?.getUserMedia);

const PROBE = 'avt:v1:speech-check';

/**
 * Whether this browser can recognise this language without sending audio
 * anywhere, installing its language pack if the browser offers one. Asking
 * crashes some browser builds, so this runs only when a grown-up presses the
 * button, and never again if the page died while asking.
 */
export async function checkOnDevice(language: string, storage: Pick<Storage, 'getItem' | 'setItem' | 'removeItem'> = localStorage): Promise<boolean> {
  const Recognition = recognitionConstructor();
  if (!Recognition?.available || storage.getItem(PROBE)) return false;
  storage.setItem(PROBE, language);
  const options = { langs: [language], processLocally: true };
  try {
    const state = await Recognition.available(options);
    if (state === 'available') return true;
    // Browsers report "downloadable" until install() has been called, even if the pack is there.
    return (state === 'downloadable' || state === 'downloading') && (await Recognition.install?.(options)) === true;
  } catch {
    return false;
  } finally {
    storage.removeItem(PROBE);
  }
}

export interface BrowserPolicy {
  /** The browser can recognise the learner's language on the device. */
  onDevice: boolean;
  /** The operator approved recognition that sends audio to the browser maker. */
  cloudApproved: boolean;
}

/** Which ways of listening may be used here, best first. */
export function availableRecognizers(serverStt: boolean, browser: BrowserPolicy): RecognizerKind[] {
  const list: RecognizerKind[] = [];
  const supported = browserRecognitionSupported();
  // On the device first: nothing leaves it. A browser maker's service comes last.
  if (supported && browser.onDevice) list.push('browser');
  if (serverStt && recordingSupported()) list.push('server');
  if (supported && !browser.onDevice && browser.cloudApproved) list.push('browser');
  return list;
}

export function micErrorFrom(error: unknown): MicErrorKind {
  const name = (error as { name?: string })?.name;
  if (name === 'NotAllowedError' || name === 'SecurityError') return 'permission';
  if (name === 'NotFoundError' || name === 'OverconstrainedError') return 'no-microphone';
  return 'failed';
}

export function listenWithBrowser(events: ListenEvents, options: { language: string; onDevice: boolean }): Listening {
  const Recognition = recognitionConstructor();
  if (!Recognition) {
    queueMicrotask(() => { events.onError('unsupported'); events.onEnd(); });
    return { stop: () => undefined, cancel: () => undefined };
  }
  const recognition = new Recognition();
  recognition.lang = options.language;
  if (options.onDevice) recognition.processLocally = true;
  recognition.interimResults = true;
  recognition.continuous = false;
  recognition.maxAlternatives = 1;
  let finalText = '';
  let interimText = '';
  let cancelled = false;
  let failed = false;
  let speechEndedAt = 0;
  recognition.onstart = () => events.onInterim(LISTENING);
  recognition.onresult = (event) => {
    finalText = ''; interimText = '';
    for (const result of Array.from(event.results)) {
      if (result.isFinal) finalText += result[0].transcript; else interimText += result[0].transcript;
    }
    events.onInterim(`${finalText} ${interimText}`.trim());
  };
  recognition.onspeechend = () => { speechEndedAt = performance.now(); };
  recognition.onerror = (event) => {
    if (cancelled || event.error === 'aborted') return;
    failed = true;
    events.onError(event.error === 'not-allowed' || event.error === 'service-not-allowed' ? 'permission'
      : event.error === 'audio-capture' ? 'no-microphone'
      : event.error === 'no-speech' ? 'no-speech'
      : event.error === 'network' ? 'network'
      : event.error === 'language-not-supported' ? 'unsupported' : 'failed');
  };
  let ended = false;
  let limit: ReturnType<typeof setTimeout> | undefined;
  const finish = () => {
    if (ended) return;
    ended = true;
    clearTimeout(limit);
    if (!cancelled && !failed) {
      const text = (finalText || interimText).trim();
      if (text) events.onResult(text.slice(0, 500), speechEndedAt ? performance.now() - speechEndedAt : 0);
      else events.onError('no-speech');
    }
    events.onEnd();
  };
  recognition.onend = finish;
  /** Some browsers never report the end. What was heard is used, and the microphone is released. */
  const finishWithin = (ms: number) => {
    clearTimeout(limit);
    limit = setTimeout(() => { finish(); recognition.abort(); }, ms);
  };
  try {
    finishWithin(BROWSER_LIMIT_MS);
    recognition.start();
  } catch {
    clearTimeout(limit);
    queueMicrotask(() => { events.onError('failed'); events.onEnd(); });
  }
  return {
    stop: () => {
      if (ended) return;
      speechEndedAt ||= performance.now();
      finishWithin(BROWSER_FINISH_MS);
      recognition.stop();
    },
    cancel: () => { cancelled = true; clearTimeout(limit); recognition.abort(); },
  };
}

/** A recording already under way, taken from the sound kept while listening hands free. */
export interface Capture {
  isSpeaking(): boolean;
  /** Told when speech starts and stops. Returns a way to stop being told. */
  listen(handlers: { start?: () => void; end?: () => void }): () => void;
  /** The recording so far, as WAV. */
  finish(): Blob;
}

/** How long the server is given to turn a recording into text. */
const TRANSCRIBE_TIMEOUT_MS = 35_000;

interface ServerOptions {
  studentRef: string; sessionRef: string;
  /** The learner's language, or `auto` to let the server work it out. */
  language: LanguageId | 'auto';
  headers?: () => Promise<Record<string, string>>;
}

interface Question { audio: Blob; seconds: number; stoppedAt: number }

/** Refusals that would happen again, however often the same recording were sent. */
const LASTING = new Set(['budget_reached', 'quota_exhausted']);

/** Sends a finished recording and reports what came back. Ends the listening. */
async function deliver(events: ListenEvents, options: ServerOptions, question: Question, cancelled: AbortSignal): Promise<void> {
  const keep = () => events.onUnsent?.((next) => {
    const abort = new AbortController();
    next.onInterim('Working out what you said…');
    // The wait is timed from now, not from when the child first spoke.
    void deliver(next, options, { ...question, stoppedAt: performance.now() }, abort.signal);
    return { stop: () => undefined, cancel: () => abort.abort() };
  });
  try {
    const form = new FormData();
    form.append('audio', question.audio, 'question');
    form.append('language', options.language);
    form.append('studentRef', options.studentRef);
    form.append('sessionRef', options.sessionRef);
    form.append('seconds', String(question.seconds));
    const signal = AbortSignal.any([cancelled, AbortSignal.timeout(TRANSCRIBE_TIMEOUT_MS)]);
    const response = await fetch('/api/stt', { method: 'POST', body: form, signal, headers: await options.headers?.() });
    const body = (await response.json().catch(() => ({}))) as { text?: string; error?: string; code?: string; unclear?: boolean; message?: string };
    if (cancelled.aborted) return events.onEnd();
    if (!response.ok) {
      if (response.status >= 500 || (response.status === 429 && !LASTING.has(body.code ?? ''))) keep();
      events.onError('failed', body.error);
    } else if (!body.text) events.onError('no-speech', body.unclear ? body.message : undefined);
    else events.onResult(body.text, performance.now() - question.stoppedAt);
  } catch {
    if (!cancelled.aborted) { keep(); events.onError('network'); }
  }
  events.onEnd();
}

/** Records one question, stops after a pause, and sends it to the server to be transcribed. */
export function listenWithServer(events: ListenEvents, options: ServerOptions & {
  /** Converts the recording before it is sent. */
  prepare?: (recording: Blob) => Promise<Blob>;
  /** Hands free listening supplies a recording that already holds the first word. */
  capture?: () => Capture | null;
}): Listening {
  const abort = new AbortController();
  const timers: ReturnType<typeof setTimeout>[] = [];
  let cancelled = false;

  const send = async (recording: Blob, seconds: number, stoppedAt: number) => {
    events.onInterim('Working out what you said…');
    const audio = await (options.prepare ?? toWav16k)(recording).catch(() => recording);
    if (cancelled) return events.onEnd();
    await deliver(events, options, { audio, seconds, stoppedAt }, abort.signal);
  };

  const kept = options.capture?.() ?? null;
  if (kept) {
    const startedAt = performance.now();
    let finished = false;
    let silence: ReturnType<typeof setTimeout> | undefined;
    const clear = () => { clearTimeout(silence); timers.forEach(clearTimeout); unlisten(); };
    const stop = () => {
      if (finished || cancelled) return;
      finished = true;
      const stoppedAt = performance.now();
      clear();
      // The kept sound started a little before now.
      void send(kept.finish(), (stoppedAt - startedAt) / 1000 + 1, stoppedAt);
    };
    const quietSoon = (ms: number) => { clearTimeout(silence); silence = setTimeout(stop, ms); };
    const unlisten = kept.listen({ start: () => clearTimeout(silence), end: () => quietSoon(1_100) });
    events.onInterim(LISTENING);
    if (!kept.isSpeaking()) quietSoon(1_600);
    timers.push(setTimeout(stop, 20_000));
    return {
      stop,
      cancel: () => {
        cancelled = true;
        abort.abort();
        clear();
        kept.finish();
        if (!finished) { finished = true; queueMicrotask(events.onEnd); }
      },
    };
  }

  let recorder: MediaRecorder | null = null;
  let stream: MediaStream | null = null;
  let activity: VoiceActivity | null = null;
  let stopRequested = false;
  let lost = false;
  const cleanUp = () => { timers.forEach(clearTimeout); activity?.stop(); stream?.getTracks().forEach((t) => { t.onended = null; t.stop(); }); };
  /** Set once the listening has ended without the microphone ever opening. */
  let abandoned = false;
  const abandon = (kind: MicErrorKind, message?: string) => {
    if (abandoned || cancelled || recorder) return;
    abandoned = true;
    cleanUp();
    events.onError(kind, message);
    events.onEnd();
  };
  const stop = () => {
    stopRequested = true;
    if (recorder?.state === 'recording') recorder.stop();
    else abandon('no-speech');
  };

  void (async () => {
    const opening = setTimeout(() => abandon('failed', NOT_STARTED), OPEN_TIMEOUT_MS);
    timers.push(opening);
    try {
      stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true } });
    } catch (error) {
      if (abandoned) return;
      clearTimeout(opening);
      if (!cancelled) events.onError(micErrorFrom(error));
      return events.onEnd();
    }
    clearTimeout(opening);
    // Opened too late to be wanted: close it again.
    if (abandoned) return cleanUp();
    if (cancelled) { cleanUp(); return events.onEnd(); }
    const chunks: Blob[] = [];
    const startedAt = performance.now();
    let heard = false;
    let measuring = false;
    recorder = new MediaRecorder(stream);
    // A microphone unplugged or taken away part way through.
    stream.getTracks().forEach((t) => { t.onended = () => { lost = true; stop(); }; });
    recorder.ondataavailable = (e) => { if (e.data.size) chunks.push(e.data); };
    recorder.onstop = async () => {
      const stoppedAt = performance.now();
      cleanUp();
      if (cancelled) return events.onEnd();
      if (lost) { events.onError('no-microphone'); return events.onEnd(); }
      // Silence is neither sent anywhere nor paid for.
      if (measuring && !heard) { events.onError('no-speech'); return events.onEnd(); }
      await send(new Blob(chunks, { type: recorder?.mimeType || 'audio/webm' }), (stoppedAt - startedAt) / 1000, stoppedAt);
    };
    recorder.start();
    events.onInterim(LISTENING);
    let silence: ReturnType<typeof setTimeout> | undefined;
    activity = new VoiceActivity({
      onSpeechStart: () => { heard = true; clearTimeout(silence); },
      onSpeechEnd: () => { silence = setTimeout(stop, 1_100); timers.push(silence); },
    });
    // The time limits start first, so a sound meter that never starts cannot keep the microphone open.
    timers.push(setTimeout(() => { if (measuring && !heard) stop(); }, 7_000), setTimeout(stop, 20_000));
    await activity.start(stream).then(() => { measuring = true; }).catch(() => undefined);
    if (stopRequested) stop();
  })();

  return {
    stop,
    cancel: () => {
      cancelled = true;
      abort.abort();
      if (recorder?.state === 'recording') recorder.stop();
      cleanUp();
    },
  };
}
