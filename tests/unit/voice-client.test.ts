/**
 * Voice in the browser, with stand-ins for the browser's own speech and
 * recording objects. Real microphones and recognisers are not exercised here.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { availableRecognizers, listenWithBrowser, listenWithServer, checkOnDevice, type ListenEvents } from '@/lib/speech/recognizer';
import { browserNarrator, CaptionNarrator, pickVoice, SentenceNarrator, serverNarrator, speechLanguage, type Engine } from '@/lib/speech/narrators';
import { encodeWav } from '@/lib/speech/wav';
import { Director } from '@/lib/classroom/director';

const vad = vi.hoisted(() => ({ speak: true, broken: false }));
vi.mock('@/lib/speech/vad', () => ({
  VoiceActivity: class {
    constructor(private events: { onSpeechStart: (at: number) => void }) {}
    async start() { if (vad.broken) throw new Error('no audio context'); if (vad.speak) this.events.onSpeechStart(0); }
    stop() {}
  },
}));

const flush = async () => { for (let i = 0; i < 20; i++) await Promise.resolve(); await new Promise((r) => setTimeout(r, 0)); };
const events = () => {
  const log: unknown[][] = [];
  const handlers: ListenEvents = {
    onInterim: () => undefined, onResult: (text) => log.push(['result', text]),
    onError: (kind, message) => log.push(['error', kind, ...(message ? [message] : [])]), onEnd: () => log.push(['end']),
  };
  return { log, handlers };
};

class Recognition {
  static instances: Recognition[] = [];
  static available?: (options: unknown) => Promise<string>;
  static install?: (options: unknown) => Promise<boolean>;
  lang = ''; processLocally = false; interimResults = false; continuous = false; maxAlternatives = 0;
  onresult = null; onerror = null; onend = null; onspeechend = null;
  constructor() { Recognition.instances.push(this); }
  start() {} stop() {} abort() {}
}

class Recorder {
  static last: Recorder;
  state = 'inactive'; mimeType = 'audio/webm';
  ondataavailable: ((e: { data: Blob }) => void) | null = null;
  onstop: (() => void) | null = null;
  constructor() { Recorder.last = this; }
  start() { this.state = 'recording'; }
  stop() { this.state = 'inactive'; this.ondataavailable?.({ data: new Blob(['audio']) }); this.onstop?.(); }
}

const voice = (name: string, lang: string, localService: boolean) => ({ name, lang, localService }) as SpeechSynthesisVoice;

beforeEach(() => {
  Recognition.instances = [];
  Recognition.available = undefined;
  Recognition.install = undefined;
  vad.speak = true;
  vad.broken = false;
  vi.stubGlobal('window', { SpeechRecognition: Recognition, MediaRecorder: Recorder });
  vi.stubGlobal('MediaRecorder', Recorder);
  vi.stubGlobal('navigator', { mediaDevices: { getUserMedia: async () => ({ getTracks: () => [] }) } });
});
afterEach(() => { vi.unstubAllGlobals(); vi.useRealTimers(); });

describe('choosing how to listen', () => {
  it('never sends a child’s voice to a browser maker unless that was approved', () => {
    expect(availableRecognizers(false, { onDevice: false, cloudApproved: false })).toEqual([]);
    expect(availableRecognizers(true, { onDevice: false, cloudApproved: false })).toEqual(['server']);
    expect(availableRecognizers(true, { onDevice: false, cloudApproved: true })).toEqual(['server', 'browser']);
  });

  it('prefers listening on the device, which sends nothing anywhere', () => {
    expect(availableRecognizers(true, { onDevice: true, cloudApproved: false })).toEqual(['browser', 'server']);
  });

  const memory = () => { const m = new Map<string, string>(); return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => { m.set(k, v); }, removeItem: (k: string) => { m.delete(k); } }; };

  it('counts on-device recognition only when the browser says the language is ready', async () => {
    const store = memory();
    expect(await checkOnDevice('ta-IN', store)).toBe(false);
    const asked: unknown[] = [];
    Recognition.available = async (options) => { asked.push(options); return 'available'; };
    expect(await checkOnDevice('ta-IN', store)).toBe(true);
    expect(asked).toEqual([{ langs: ['ta-IN'], processLocally: true }]);
    for (const answer of ['downloadable', 'downloading', 'unavailable']) {
      Recognition.available = async () => answer;
      expect(await checkOnDevice('ta-IN', store)).toBe(false);
    }
    Recognition.available = async () => { throw new Error('blocked'); };
    expect(await checkOnDevice('ta-IN', store)).toBe(false);
  });

  it('installs the language pack when the browser offers one, and believes only its answer', async () => {
    const installed: unknown[] = [];
    for (const answer of ['downloadable', 'downloading']) {
      Recognition.available = async () => answer;
      Recognition.install = async (options) => { installed.push(options); return true; };
      expect(await checkOnDevice('hi-IN', memory())).toBe(true);
    }
    expect(installed).toEqual([{ langs: ['hi-IN'], processLocally: true }, { langs: ['hi-IN'], processLocally: true }]);
    Recognition.install = async () => false;
    expect(await checkOnDevice('hi-IN', memory())).toBe(false);
    Recognition.available = async () => 'unavailable';
    const never = vi.fn(async () => true);
    Recognition.install = never;
    expect(await checkOnDevice('ta-IN', memory())).toBe(false);
    expect(never).not.toHaveBeenCalled();
  });

  it('never asks again after the question crashed the page', async () => {
    const store = memory();
    // The page dies while the browser is answering, so the answer never comes.
    Recognition.available = () => new Promise<string>(() => undefined);
    void checkOnDevice('ta-IN', store);
    const asked = vi.fn(async () => 'available');
    Recognition.available = asked;
    expect(await checkOnDevice('ta-IN', store)).toBe(false);
    expect(asked).not.toHaveBeenCalled();
  });

  it('tells the browser to keep audio on the device, in the learner’s language', () => {
    listenWithBrowser(events().handlers, { language: 'hi-IN', onDevice: true });
    expect(Recognition.instances[0]).toMatchObject({ lang: 'hi-IN', processLocally: true });
  });
});

describe('recording a question for the server', () => {
  const options = { studentRef: 'student-1', sessionRef: 'session-1', language: 'ta' as const, prepare: async (audio: Blob) => new Blob([audio, 'wav'], { type: 'audio/wav' }) };

  it('sends WAV audio with the learner’s language', async () => {
    const sent: FormData[] = [];
    vi.stubGlobal('fetch', async (_url: string, init: RequestInit) => { sent.push(init.body as FormData); return Response.json({ text: 'hello' }); });
    const { log, handlers } = events();
    const listening = listenWithServer(handlers, options);
    await flush();
    listening.stop();
    await flush();
    expect(log).toEqual([['result', 'hello'], ['end']]);
    expect(sent[0].get('language')).toBe('ta');
    expect((sent[0].get('audio') as Blob).type).toBe('audio/wav');
  });

  it('sends nothing when nobody spoke', async () => {
    vad.speak = false;
    const fetch = vi.fn();
    vi.stubGlobal('fetch', fetch);
    const { log, handlers } = events();
    const listening = listenWithServer(handlers, options);
    await flush();
    listening.stop();
    await flush();
    expect(fetch).not.toHaveBeenCalled();
    expect(log).toEqual([['error', 'no-speech'], ['end']]);
  });

  it('still sends the recording when loudness cannot be measured', async () => {
    vad.broken = true;
    vi.stubGlobal('fetch', async () => Response.json({ text: 'hi' }));
    const { log, handlers } = events();
    const listening = listenWithServer(handlers, options);
    await flush();
    listening.stop();
    await flush();
    expect(log[0]).toEqual(['result', 'hi']);
  });

  it('sends the original recording if it cannot be converted', async () => {
    const sent: FormData[] = [];
    vi.stubGlobal('fetch', async (_url: string, init: RequestInit) => { sent.push(init.body as FormData); return Response.json({ text: 'hi' }); });
    const listening = listenWithServer(events().handlers, { ...options, prepare: async () => { throw new Error('cannot decode'); } });
    await flush();
    listening.stop();
    await flush();
    expect((sent[0].get('audio') as Blob).type).toBe('audio/webm');
  });

  it('shows the child the server’s own message when voice is busy or switched off', async () => {
    vi.stubGlobal('fetch', async () => Response.json({ error: 'Type your question.' }, { status: 429 }));
    const { log, handlers } = events();
    const listening = listenWithServer(handlers, options);
    await flush();
    listening.stop();
    await flush();
    expect(log).toEqual([['error', 'failed', 'Type your question.'], ['end']]);
  });
});

describe('speaking', () => {
  const voices = [voice('Net Hindi', 'hi-IN', false), voice('Lekha', 'hi-IN', true), voice('Net Tamil', 'ta-IN', false), voice('Aman', 'en-IN', true)];

  it('uses only voices on the device unless remote voices were approved', () => {
    expect(pickVoice(voices, 'ta-IN', { localOnly: true })).toBeUndefined();
    expect(pickVoice(voices, 'ta-IN')?.name).toBe('Net Tamil');
    expect(pickVoice(voices, 'hi-IN', { localOnly: true })?.name).toBe('Lekha');
  });

  it('knows Odia script, and reads Devanagari as the learner’s language', () => {
    expect(speechLanguage('ଜଳ')).toBe('or-IN');
    expect(speechLanguage('पाणी')).toBe('hi-IN');
    expect(speechLanguage('पाणी', 'mr')).toBe('mr-IN');
    expect(speechLanguage('water', 'mr')).toBe('en-IN');
  });

  function synth(list: SpeechSynthesisVoice[]) {
    const spoken: { text: string; voice: unknown }[] = [];
    const speech = { getVoices: () => list, speak: (u: { text: string; voice: unknown; onstart?: () => void }) => { spoken.push(u); u.onstart?.(); }, cancel: () => undefined, addEventListener: () => undefined, removeEventListener: () => undefined };
    class Utterance { voice: unknown = null; constructor(public text: string) {} }
    vi.stubGlobal('window', { speechSynthesis: speech, SpeechSynthesisUtterance: Utterance });
    vi.stubGlobal('SpeechSynthesisUtterance', Utterance);
    return spoken;
  }

  it('shows captions instead of sending the words to a remote voice', async () => {
    const spoken = synth([voice('Net English', 'en-IN', false)]);
    const problems: string[] = [];
    const handle = browserNarrator(1, (r) => problems.push(r)).speak('Hello there.');
    await flush();
    expect(spoken).toHaveLength(0);
    expect(problems).toEqual(['no-voice']);
    handle.cancel();
  });

  it('speaks with a voice on the device', async () => {
    const spoken = synth(voices);
    const handle = browserNarrator(1, () => undefined).speak('Hello there.');
    await flush();
    expect(spoken[0]).toMatchObject({ text: 'Hello there.', voice: expect.objectContaining({ name: 'Aman' }) });
    handle.cancel();
  });

  it('gets the next sentence ready while the current one plays', () => {
    const prepared: string[] = [];
    let finish = () => {};
    const engine: Engine = (_s, e) => { e.start(); finish = e.end; return { pause() {}, resume() {}, stop() {} }; };
    engine.prepare = (sentence) => prepared.push(sentence);
    const handle = new SentenceNarrator(engine, new CaptionNarrator(), () => undefined).speak('One. Two. Three.');
    expect(prepared).toEqual(['Two.']);
    finish();
    expect(prepared).toEqual(['Two.', 'Three.']);
    handle.cancel();
  });

  it('asks the server for each sentence once, in the sentence’s language', async () => {
    const asked: { text: string; language: string }[] = [];
    vi.stubGlobal('fetch', async (_url: string, init: RequestInit) => { asked.push(JSON.parse(init.body as string)); return new Response('mp3'); });
    const playing: { onplaying?: () => void; onended?: () => void }[] = [];
    vi.stubGlobal('Audio', class { onplaying?: () => void; onended?: () => void; constructor() { playing.push(this); } async play() { this.onplaying?.(); } pause() {} });
    vi.stubGlobal('URL', Object.assign(URL, { createObjectURL: () => 'blob:x', revokeObjectURL: () => undefined }));
    const narrator = serverNarrator({ rate: 1, studentRef: 's', sessionRef: 'x', language: 'ta', fallback: new CaptionNarrator(), onFailure: () => undefined });
    const first = narrator.speak('வணக்கம். Two.');
    await flush();
    playing[0].onended?.();
    await flush();
    playing[1].onended?.();
    await first.done;
    const replay = narrator.speak('வணக்கம். Two.');
    await flush();
    expect(asked.map((a) => [a.text, a.language])).toEqual([['வணக்கம்.', 'ta'], ['Two.', 'en']]);
    replay.cancel();
  });
});

describe('recording format', () => {
  it('writes 16 bit mono WAV that speech services accept', () => {
    const wav = new DataView(encodeWav(new Float32Array([0, 1, -1, 2]), 16_000).buffer);
    const text = (at: number, length: number) => String.fromCharCode(...Array.from({ length }, (_, i) => wav.getUint8(at + i)));
    expect([text(0, 4), text(8, 4), text(36, 4)]).toEqual(['RIFF', 'WAVE', 'data']);
    expect(wav.getUint32(4, true)).toBe(36 + 8);
    expect([wav.getUint16(20, true), wav.getUint16(22, true), wav.getUint32(24, true), wav.getUint32(28, true), wav.getUint16(34, true)]).toEqual([1, 1, 16_000, 32_000, 16]);
    expect([44, 46, 48, 50].map((at) => wav.getInt16(at, true))).toEqual([0, 32767, -32768, 32767]);
  });
});

describe('the classroom', () => {
  it('asks the teacher in the learner’s language', async () => {
    const asked: string[] = [];
    const director = new Director({
      grade: 'c2', language: 'ta', studentRef: 'student-1', sessionRef: 'session-1', animator: { play: () => { throw new Error('unused'); } }, narrator: new CaptionNarrator(),
      stream: async function* (request) { asked.push(request.language!); },
    });
    director.startLesson('Why is the sky blue?');
    await flush();
    expect(asked).toEqual(['ta']);
    director.dispose();
  });
});

describe('the microphone never keeps a child waiting for ever', () => {
  const options = { studentRef: 'student-1', sessionRef: 'session-1', language: 'en' as const };
  afterEach(() => vi.useRealTimers());

  it('gives up when the microphone never opens', async () => {
    vi.useFakeTimers();
    vi.stubGlobal('navigator', { mediaDevices: { getUserMedia: () => new Promise(() => undefined) } });
    const { log, handlers } = events();
    listenWithServer(handlers, options);
    await vi.advanceTimersByTimeAsync(20_000);
    expect(log).toEqual([['error', 'failed', expect.stringContaining('microphone did not start')], ['end']]);
  });

  it('ends at once when Done is pressed before the microphone has opened, and closes it if it opens later', async () => {
    let open!: (stream: unknown) => void;
    const stopped = vi.fn();
    vi.stubGlobal('navigator', { mediaDevices: { getUserMedia: () => new Promise((resolve) => { open = resolve; }) } });
    const { log, handlers } = events();
    listenWithServer(handlers, options).stop();
    await flush();
    expect(log).toEqual([['error', 'no-speech'], ['end']]);
    open({ getTracks: () => [{ stop: stopped }] });
    await flush();
    expect(stopped).toHaveBeenCalled();
    expect(log).toHaveLength(2);
  });

  it('ends a browser recogniser that never reports the end', async () => {
    vi.useFakeTimers();
    const { log, handlers } = events();
    listenWithBrowser(handlers, { language: 'en-IN', onDevice: false });
    await vi.advanceTimersByTimeAsync(30_000);
    expect(log).toEqual([['error', 'no-speech'], ['end']]);
  });

  it('ends within a few seconds of Done when the browser stays silent, keeping what was heard', async () => {
    vi.useFakeTimers();
    const { log, handlers } = events();
    const listening = listenWithBrowser(handlers, { language: 'en-IN', onDevice: false });
    const recognition = Recognition.instances[0] as unknown as { onresult: (e: unknown) => void; onend: (() => void) | null };
    recognition.onresult({ results: [{ isFinal: true, 0: { transcript: 'why does ice melt' } }] });
    listening.stop();
    await vi.advanceTimersByTimeAsync(4_000);
    expect(log).toEqual([['result', 'why does ice melt'], ['end']]);
    // A late end from the browser changes nothing.
    recognition.onend?.();
    expect(log).toEqual([['result', 'why does ice melt'], ['end']]);
  });
});
