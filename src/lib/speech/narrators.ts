import type { LanguageId } from '../languages';
import { spokenText } from './spoken';
import { speechWord } from './pulse';
import { resolveTeacherVoices, type TeacherVoiceId } from './voices';
import { systemClock, timerHandle, type Clock, type Narrator, type PlaybackHandle } from '../classroom/ports';

export function splitSentences(text: string): string[] {
  const parts = text.match(/[^.!?।]+[.!?।]*\s*/g)?.map((s) => s.trim()).filter(Boolean) ?? [];
  // Very long sentences are cut at commas: some engines stop mid way through long text.
  return parts.flatMap((part) => {
    if (part.length <= 180) return [part];
    const pieces: string[] = [];
    for (const clause of part.split(/(?<=[,;:])\s+/)) {
      const last = pieces[pieces.length - 1];
      if (last && last.length + clause.length < 180) pieces[pieces.length - 1] = `${last} ${clause}`;
      else pieces.push(clause);
    }
    return pieces;
  });
}

export function readingTimeMs(text: string, rate: number): number {
  const words = text.split(/\s+/).filter(Boolean).length;
  return Math.max(1_600, (words / (2.4 * rate)) * 1_000 + 500);
}

/** No sound: captions stay up long enough to be read aloud by a grown-up. */
export class CaptionNarrator implements Narrator {
  constructor(private rate = 1, private readonly clock: Clock = systemClock) {}
  speak(text: string, options?: { onStart?: () => void }): PlaybackHandle {
    options?.onStart?.();
    return timerHandle(this.clock, readingTimeMs(text, this.rate));
  }
}

/** One sentence of audio from any engine. */
interface Utterance { pause(): void; resume(): void; stop(): void }
interface Engine {
  (sentence: string, events: { start: () => void; end: () => void; fail: (reason: string) => void }): Utterance;
  /** Gets a sentence ready ahead of time, so there is no gap before it. */
  prepare?: (sentence: string) => void;
}

/**
 * Speaks sentence by sentence with an engine, remembering where it is. If the
 * engine fails, the rest of the text is shown as timed captions so the lesson
 * never gets stuck.
 */
class SentenceNarrator implements Narrator {
  constructor(
    private readonly engine: Engine,
    private readonly fallback: Narrator,
    private readonly onFailure: (reason: string) => void,
  ) {}

  speak(text: string, options?: { onStart?: () => void; onSound?: (on: boolean) => void }): PlaybackHandle {
    const sentences = splitSentences(text);
    const sound = (on: boolean) => options?.onSound?.(on);
    let index = 0;
    let paused = false;
    let cancelled = false;
    let started = false;
    let current: Utterance | null = null;
    let backup: PlaybackHandle | null = null;
    let generation = 0;
    let resolve!: () => void;
    const done = new Promise<void>((r) => { resolve = r; });

    const next = () => {
      if (paused || cancelled) return;
      if (index >= sentences.length) return resolve();
      const mine = ++generation;
      // Callbacks from a stopped utterance are ignored.
      const live = () => mine === generation && !cancelled;
      const upcoming = sentences[index + 1];
      current = this.engine(sentences[index], {
        start: () => { if (!live()) return; sound(true); if (!started) { started = true; options?.onStart?.(); } },
        end: () => { if (live()) { sound(false); current = null; index++; next(); } },
        fail: (reason) => {
          if (!live()) return;
          current?.stop();
          current = null;
          generation++;
          // The rest is shown as captions, which make no sound.
          sound(false);
          this.onFailure(reason);
          backup = this.fallback.speak(sentences.slice(index).join(' '), options);
          if (paused) backup.pause();
          void backup.done.then(() => { if (!cancelled) resolve(); });
        },
      });
      if (upcoming) this.engine.prepare?.(upcoming);
    };
    if (sentences.length) next(); else resolve();

    return {
      done,
      pause: () => {
        if (paused || cancelled) return;
        paused = true;
        sound(false);
        if (backup) backup.pause(); else current?.pause();
      },
      resume: () => {
        if (!paused || cancelled) return;
        paused = false;
        if (backup) return backup.resume();
        if (current) current.resume(); else next();
      },
      cancel: () => {
        cancelled = true;
        generation++;
        sound(false);
        current?.stop();
        backup?.cancel();
      },
      progress: () => (sentences.length ? Math.min(1, index / sentences.length) : 1),
    };
  }
}

const SCRIPTS: [RegExp, string][] = [
  [/[\u0900-\u097F]/, 'hi-IN'], [/[\u0980-\u09FF]/, 'bn-IN'], [/[\u0A00-\u0A7F]/, 'pa-IN'], [/[\u0A80-\u0AFF]/, 'gu-IN'],
  [/[\u0B00-\u0B7F]/, 'or-IN'], [/[\u0B80-\u0BFF]/, 'ta-IN'], [/[\u0C00-\u0C7F]/, 'te-IN'], [/[\u0C80-\u0CFF]/, 'kn-IN'], [/[\u0D00-\u0D7F]/, 'ml-IN'],
];

/** The language to speak a sentence in, judged from the script it is written in. */
export function speechLanguage(text: string, learner: LanguageId = 'en'): string {
  // Figures and signs alone belong to the learner's language; Latin letters are read as English.
  const found = SCRIPTS.find(([pattern]) => pattern.test(text))?.[1] ?? (/[a-z]/i.test(text) ? 'en-IN' : `${learner}-IN`);
  // Hindi and Marathi share a script.
  return found === 'hi-IN' && learner === 'mr' ? 'mr-IN' : found;
}

export function pickVoice(voices: SpeechSynthesisVoice[], preferred = 'en-IN', options: { localOnly?: boolean; name?: string } = {}): SpeechSynthesisVoice | undefined {
  const family = preferred.split('-')[0];
  // A voice a grown-up chose, if this device still has it and it speaks the language.
  const chosen = options.name ? voices.find((v) => v.name === options.name && v.lang.startsWith(family) && (!options.localOnly || v.localService)) : undefined;
  if (chosen) return chosen;
  const score = (voice: SpeechSynthesisVoice) => {
    const lang = voice.lang.replace('_', '-');
    // Voices installed on the device start faster and send no text anywhere.
    return (lang === preferred ? 8 : lang.startsWith('en-GB') ? 3 : lang.startsWith('en') ? 2 : -20)
      + (voice.localService ? 2 : 0)
      + (/veena|rishi|isha|neerja|samantha|female/i.test(voice.name) ? 1 : 0)
      // Novelty voices bundled with some systems are unsuitable for teaching.
      - (/albert|bad news|bahh|bells|boing|bubbles|cellos|jester|organ|superstar|trinoids|whisper|wobble|zarvox|grandma|grandpa|eddy|flo|reed|rocko|sandy|shelley|junior|ralph|fred|kathy/i.test(voice.name) ? 10 : 0);
  };
  return voices.filter((v) => !options.localOnly || v.localService).sort((a, b) => score(b) - score(a)).find((v) => v.lang.startsWith(family));
}

export const browserSpeechSupported = () => typeof window !== 'undefined' && 'speechSynthesis' in window && 'SpeechSynthesisUtterance' in window;

/**
 * The browser's own text to speech. Pausing cancels, and resuming speaks the rest
 * of the sentence from the word reached, because the native pause() is unreliable
 * in several browsers. Voices that report no words repeat the sentence.
 */
/** The word starting at an index of what the voice was given. */
export function wordAt(text: string, index: number, length?: number): string {
  const tail = text.slice(index);
  const end = length && length > 0 ? length : tail.search(/[\s,.;:!?]/);
  return (end < 0 ? tail : tail.slice(0, end)).trim();
}

export function browserNarrator(rate: number, onFailure: (reason: string, language?: string) => void, options: { language?: LanguageId; allowRemote?: boolean; voiceName?: string; teacherVoice?: TeacherVoiceId } = {}): Narrator {
  const fallback = new CaptionNarrator(rate);
  if (!browserSpeechSupported()) {
    onFailure('unsupported');
    return fallback;
  }
  const synth = window.speechSynthesis;
  /** The language no voice was found for, passed on with the failure. */
  let missing: string | undefined;
  const engine: Engine = (written, events) => {
    // What the voice is given: signs in a sum written out in Tamil or Telugu. Fixed before any pause, so resuming lines up.
    const sentence = spokenText(written, speechLanguage(written, options.language));
    let watchdog: ReturnType<typeof setTimeout> | undefined;
    let utterance: SpeechSynthesisUtterance | null = null;
    let began = false;
    let waiting: (() => void) | null = null;
    const clear = () => clearTimeout(watchdog);
    /** Where the voice has reached: the start of the last word it reported. */
    let reached = 0;
    const stop = () => {
      clear();
      waiting?.();
      if (!utterance) return;
      utterance.onstart = utterance.onend = utterance.onerror = utterance.onboundary = null;
      utterance = null;
      synth.cancel();
    };
    const say = (waited = false) => {
      const language = speechLanguage(sentence, options.language);
      const voices = synth.getVoices();
      // Some browsers list their voices a moment after the page opens.
      if (!voices.length && !waited) {
        const ready = () => { waiting?.(); say(true); };
        const pause = setTimeout(ready, 1_000);
        waiting = () => { waiting = null; clearTimeout(pause); synth.removeEventListener('voiceschanged', ready); };
        synth.addEventListener('voiceschanged', ready);
        return;
      }
      // A remote voice sends the words to the browser maker, so it needs approval.
      let voice = pickVoice(voices, language, { localOnly: !options.allowRemote, name: options.voiceName });
      // The student's own choice of voice, matched to what this device has.
      let pitch = 1.05;
      let pace = 1;
      const chosen = options.teacherVoice ? resolveTeacherVoices(voices, language, { localOnly: !options.allowRemote }).find((r) => r.choice.id === options.teacherVoice) : undefined;
      if (chosen?.voice) { voice = chosen.voice; pitch = chosen.choice.pitch; pace = chosen.choice.rate; }
      // Another language's voice is never used in its place: the words are shown instead. Only
      // a browser that lists no voices at all is left to find an English one by itself.
      if (!voice && !(options.allowRemote && !voices.length && language === 'en-IN')) {
        queueMicrotask(() => { missing = language; events.fail('no-voice'); });
        return;
      }
      // After a pause, carry on from that word: nothing is lost, and little is said twice.
      const from = reached;
      const rest = sentence.slice(from);
      if (!rest.trim()) { queueMicrotask(events.end); return; }
      utterance = new SpeechSynthesisUtterance(rest);
      if (voice) utterance.voice = voice;
      utterance.lang = voice?.lang ?? language;
      utterance.rate = rate * pace;
      utterance.pitch = pitch;
      began = false;
      utterance.onstart = () => {
        began = true;
        events.start();
        clear();
        // Some engines never report the end; do not wait for ever.
        watchdog = setTimeout(() => { stop(); events.end(); }, readingTimeMs(rest, rate) * 2.5 + 3_000);
      };
      utterance.onboundary = (event) => { if (event.name !== 'sentence') { reached = from + event.charIndex; speechWord(wordAt(rest, event.charIndex, (event as { charLength?: number }).charLength)); } };
      utterance.onend = () => { clear(); utterance = null; events.end(); };
      utterance.onerror = (event) => {
        clear();
        utterance = null;
        // Our own stops remove this handler first, so even "interrupted" here means something
        // else cut the voice off. The words are shown instead, and the lesson carries on.
        events.fail(event.error);
      };
      watchdog = setTimeout(() => { if (!began) { stop(); events.fail('no-audio'); } }, 4_000);
      synth.speak(utterance);
    };
    say();
    return { pause: stop, resume: () => say(), stop };
  };
  return new SentenceNarrator(engine, fallback, (reason) => { onFailure(reason, reason === 'no-voice' ? missing : undefined); });
}

/** How long the server is given to return one sentence before captions take over. */
const SPEECH_TIMEOUT_MS = 20_000;

/** A sentence of server audio, and how fast to play it. */
interface Clip { sound: Blob; rate: number }

/** Audio generated by the server's speech provider. Pauses exactly where it is. */
export function serverNarrator(options: {
  rate: number;
  studentRef: string;
  sessionRef: string;
  language?: LanguageId;
  headers?: () => Promise<Record<string, string>>;
  /** The voice on the device: used when the server cannot speak. */
  fallback: Narrator;
  onFailure: (reason: string) => void;
  /** The only languages the server voice speaks. Every language, when absent. */
  languages?: readonly string[];
}): Narrator {
  /** Whether the server voice can speak this sentence, judged by its script as the server will. */
  const spoken = (sentence: string) => !options.languages || options.languages.includes(speechLanguage(sentence, options.language).slice(0, 2));
  /** Recently fetched sentences, so a replay costs nothing and the next one is ready. */
  const clips = new Map<string, Promise<Clip>>();
  const fetchClip = (sentence: string): Promise<Clip> => {
    let clip = clips.get(sentence);
    if (clip) return clip;
    clip = (async () => {
      const response = await fetch('/api/tts', {
        method: 'POST',
        signal: AbortSignal.timeout(SPEECH_TIMEOUT_MS),
        headers: { 'content-type': 'application/json', ...(await options.headers?.()) },
        body: JSON.stringify({
          text: sentence, speed: options.rate, language: speechLanguage(sentence, options.language).slice(0, 2),
          studentRef: options.studentRef, sessionRef: options.sessionRef,
        }),
      });
      if (!response.ok) throw new Error(`server-${response.status}`);
      // Some services cannot change pace: the browser plays their sound faster or slower instead.
      return { sound: await response.blob(), rate: response.headers.get('x-speech-rate') === 'client' ? options.rate : 1 };
    })();
    clips.set(sentence, clip);
    clip.catch(() => clips.delete(sentence));
    if (clips.size > 30) clips.delete(clips.keys().next().value!);
    return clip;
  };

  /** One sentence spoken by the device instead, which pauses and stops like any other. */
  const onDevice: Engine = (sentence, events) => {
    const playback = options.fallback.speak(sentence, { onStart: events.start });
    void playback.done.then(events.end);
    return { pause: () => playback.pause(), resume: () => playback.resume(), stop: () => playback.cancel() };
  };

  const engine: Engine = (sentence, events) => {
    if (!spoken(sentence)) return onDevice(sentence, events);
    let audio: HTMLAudioElement | null = null;
    let url = '';
    let paused = false;
    let stopped = false;
    const release = () => { if (url) URL.revokeObjectURL(url); url = ''; };
    // Pausing sound that is still starting makes play() fail with AbortError. That is not a fault.
    const play = () => { audio?.play().catch((error: unknown) => { if (!paused && !stopped && (error as { name?: string })?.name !== 'AbortError') events.fail('playback-blocked'); }); };
    void (async () => {
      try {
        const clip = await fetchClip(sentence);
        if (stopped) return;
        url = URL.createObjectURL(clip.sound);
        audio = new Audio(url);
        audio.playbackRate = clip.rate;
        audio.onplaying = events.start;
        audio.onended = () => { release(); events.end(); };
        audio.onerror = () => { release(); events.fail('playback-failed'); };
        if (!paused) play();
      } catch (error) {
        if (!stopped) events.fail(error instanceof Error && error.message.startsWith('server-') ? error.message : 'network');
      }
    })();
    return {
      pause: () => { paused = true; audio?.pause(); },
      resume: () => { paused = false; play(); },
      stop: () => { stopped = true; if (audio) { audio.onended = audio.onerror = audio.onplaying = null; audio.pause(); } release(); },
    };
  };
  engine.prepare = (sentence) => { if (spoken(sentence)) fetchClip(sentence).catch(() => undefined); };
  return new SentenceNarrator(engine, options.fallback, options.onFailure);
}

export { SentenceNarrator };
export type { Engine };
