/**
 * Pausing and resuming speech without losing or repeating words, keeping the
 * first word of a spoken question, and never waiting for ever on the network.
 * Browser objects are stand-ins; no real microphone or voice is used.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { PreRoll } from '@/lib/speech/capture';
import { browserNarrator, CaptionNarrator, serverNarrator } from '@/lib/speech/narrators';
import { listenWithServer, type Capture, type ListenEvents } from '@/lib/speech/recognizer';

vi.mock('@/lib/speech/vad', () => ({
  VoiceActivity: class {
    constructor() {}
    async start() {}
    stop() {}
  },
}));

const flush = async () => { for (let i = 0; i < 30; i++) await Promise.resolve(); await vi.advanceTimersByTimeAsync(0); };

class Utterance {
  voice: unknown; lang = ''; rate = 1; pitch = 1;
  onstart: (() => void) | null = null;
  onend: (() => void) | null = null;
  onerror: ((e: { error: string }) => void) | null = null;
  onboundary: ((e: { name?: string; charIndex: number }) => void) | null = null;
  constructor(readonly text: string) {}
}

let spoken: Utterance[] = [];
beforeEach(() => {
  vi.useFakeTimers();
  spoken = [];
  const synth = {
    getVoices: () => [{ name: 'Veena', lang: 'en-IN', localService: true }],
    speak: (u: Utterance) => { spoken.push(u); u.onstart?.(); },
    cancel: () => undefined, addEventListener: () => undefined, removeEventListener: () => undefined,
  };
  vi.stubGlobal('window', { speechSynthesis: synth, SpeechSynthesisUtterance: Utterance, MediaRecorder: class {} });
  vi.stubGlobal('SpeechSynthesisUtterance', Utterance);
});
afterEach(() => { vi.unstubAllGlobals(); vi.useRealTimers(); });

describe('resuming the device voice', () => {
  const words = 'Seven mangoes are on the table.';

  it('starts again at the word it had reached, so nothing is clipped or said twice', () => {
    const playback = browserNarrator(1, () => undefined).speak(words);
    spoken[0].onboundary?.({ name: 'word', charIndex: words.indexOf('mangoes') });
    spoken[0].onboundary?.({ name: 'word', charIndex: words.indexOf('are') });
    playback.pause();
    playback.resume();
    expect(spoken[1].text).toBe('are on the table.');
  });

  it('keeps its place through several pauses', () => {
    const playback = browserNarrator(1, () => undefined).speak(words);
    spoken[0].onboundary?.({ name: 'word', charIndex: words.indexOf('are') });
    playback.pause();
    playback.resume();
    spoken[1].onboundary?.({ name: 'word', charIndex: 'are on '.length });
    playback.pause();
    playback.resume();
    expect(spoken[2].text).toBe('the table.');
  });

  it('repeats the sentence from its start when the voice does not report words', () => {
    const playback = browserNarrator(1, () => undefined).speak(words);
    playback.pause();
    playback.resume();
    expect(spoken[1].text).toBe(words);
  });

  it('starts each new sentence from its beginning', () => {
    browserNarrator(1, () => undefined).speak('One two. Three four.');
    spoken[0].onboundary?.({ name: 'word', charIndex: 4 });
    spoken[0].onend?.();
    expect(spoken[1].text).toBe('Three four.');
  });
});

describe('the start of a spoken question', () => {
  const chunk = (...values: number[]) => Float32Array.from(values);

  it('keeps only the last moment of sound while nobody is asking', () => {
    const buffer = new PreRoll(4);
    buffer.push(chunk(1, 2, 3));
    buffer.push(chunk(4, 5, 6));
    expect(Array.from(buffer.record().finish())).toEqual([3, 4, 5, 6]);
  });

  it('gives a recording the sound from before it was asked for, and everything after', () => {
    const buffer = new PreRoll(2);
    buffer.push(chunk(1, 2, 3));
    const recording = buffer.record();
    buffer.push(chunk(4, 5));
    buffer.push(chunk(6));
    expect(Array.from(recording.finish())).toEqual([2, 3, 4, 5, 6]);
    buffer.push(chunk(7));
    expect(Array.from(recording.finish())).toEqual([2, 3, 4, 5, 6]);
  });

  it('does not change when the microphone reuses its memory', () => {
    const buffer = new PreRoll(4);
    const shared = chunk(1, 1);
    buffer.push(shared);
    shared.fill(9);
    expect(Array.from(buffer.record().finish())).toEqual([1, 1]);
  });
});

const events = () => {
  const log: unknown[][] = [];
  const handlers: ListenEvents = {
    onInterim: () => undefined, onResult: (text) => log.push(['result', text]),
    onError: (kind) => log.push(['error', kind]), onEnd: () => log.push(['end']),
  };
  return { log, handlers };
};
const options = { studentRef: 'student-1', sessionRef: 'session-1', language: 'en' as const, prepare: async (audio: Blob) => audio };

function fakeCapture(speaking = true) {
  let end: (() => void) | undefined;
  let finished = 0;
  const capture: Capture = {
    isSpeaking: () => speaking,
    listen: (handlers) => { end = handlers.end; return () => { end = undefined; }; },
    finish: () => { finished++; return new Blob(['pre-roll and question'], { type: 'audio/wav' }); },
  };
  return { capture, quiet: () => end?.(), finished: () => finished };
}

describe('a question asked by speaking over the teacher', () => {
  it('sends the recording that already holds its first word, without opening the microphone again', async () => {
    const opened = vi.fn();
    vi.stubGlobal('navigator', { mediaDevices: { getUserMedia: opened } });
    const sent: string[] = [];
    vi.stubGlobal('fetch', async (_url: string, init: RequestInit) => { sent.push(await ((init.body as FormData).get('audio') as Blob).text()); return Response.json({ text: 'why' }); });
    const mic = fakeCapture();
    const { log, handlers } = events();
    listenWithServer(handlers, { ...options, capture: () => mic.capture });
    mic.quiet();
    await vi.advanceTimersByTimeAsync(1_200);
    await flush();
    expect(opened).not.toHaveBeenCalled();
    expect(sent).toEqual(['pre-roll and question']);
    expect(log).toEqual([['result', 'why'], ['end']]);
  });

  it('finishes by itself when the speaking had already stopped', async () => {
    vi.stubGlobal('fetch', async () => Response.json({ text: 'ok' }));
    const mic = fakeCapture(false);
    const { log, handlers } = events();
    listenWithServer(handlers, { ...options, capture: () => mic.capture });
    await vi.advanceTimersByTimeAsync(2_000);
    await flush();
    expect(log).toEqual([['result', 'ok'], ['end']]);
  });

  it('sends nothing when cancelled', async () => {
    const send = vi.fn();
    vi.stubGlobal('fetch', send);
    const mic = fakeCapture();
    const { handlers } = events();
    listenWithServer(handlers, { ...options, capture: () => mic.capture }).cancel();
    await vi.advanceTimersByTimeAsync(30_000);
    await flush();
    expect(send).not.toHaveBeenCalled();
    expect(mic.finished()).toBeGreaterThan(0);
  });
});

/** A request that never answers, and gives up only when its signal says so. */
const never = (_url: string, init: RequestInit) => new Promise<Response>((_, reject) => init.signal?.addEventListener('abort', () => reject(new DOMException('gave up', 'AbortError'))));

describe('network trouble', () => {
  beforeEach(() => {
    // The built-in timeout does not follow fake timers, so it is re-made from them.
    vi.spyOn(AbortSignal, 'timeout').mockImplementation((ms) => { const c = new AbortController(); setTimeout(() => c.abort(), ms); return c.signal; });
  });
  afterEach(() => vi.restoreAllMocks());

  it('stops waiting to hear back about a recording and says so', async () => {
    vi.stubGlobal('navigator', { mediaDevices: {} });
    vi.stubGlobal('fetch', never);
    const mic = fakeCapture(false);
    const { log, handlers } = events();
    listenWithServer(handlers, { ...options, capture: () => mic.capture });
    await vi.advanceTimersByTimeAsync(40_000);
    await flush();
    expect(log).toEqual([['error', 'network'], ['end']]);
  });

  it('shows captions when the speaking service does not answer', async () => {
    vi.stubGlobal('fetch', never);
    const failed = vi.fn();
    serverNarrator({ rate: 1, studentRef: 's', sessionRef: 'x', fallback: new CaptionNarrator(1), onFailure: failed }).speak('Hello.');
    await vi.advanceTimersByTimeAsync(25_000);
    await flush();
    expect(failed).toHaveBeenCalledWith('network');
  });
});

describe('losing the microphone', () => {
  it('says so when the microphone is unplugged during a recording', async () => {
    const track = { onended: null as null | (() => void), stop: () => undefined };
    vi.stubGlobal('navigator', { mediaDevices: { getUserMedia: async () => ({ getTracks: () => [track] }) } });
    class Recorder { state = 'inactive'; mimeType = 'audio/webm'; ondataavailable = null; onstop: null | (() => void) = null; start() { this.state = 'recording'; } stop() { this.state = 'inactive'; this.onstop?.(); } }
    vi.stubGlobal('MediaRecorder', Recorder);
    const send = vi.fn();
    vi.stubGlobal('fetch', send);
    const { log, handlers } = events();
    listenWithServer(handlers, options);
    await flush();
    track.onended?.();
    await flush();
    expect(log).toEqual([['error', 'no-microphone'], ['end']]);
    expect(send).not.toHaveBeenCalled();
  });
});

describe('pausing never breaks the sound', () => {
  /** Like a browser: stopping sound that is still starting rejects its play() with AbortError. */
  class Sound {
    static all: Sound[] = [];
    playbackRate = 1;
    onplaying: (() => void) | null = null; onended: (() => void) | null = null; onerror: (() => void) | null = null;
    private reject: ((e: Error) => void) | null = null;
    constructor() { Sound.all.push(this); }
    play() { return new Promise<void>((_, reject) => { this.reject = reject; }); }
    pause() { this.reject?.(new DOMException('interrupted by a call to pause()', 'AbortError')); this.reject = null; }
    refuse() { this.reject?.(new DOMException('not allowed', 'NotAllowedError')); }
  }
  function speakOnServer() {
    Sound.all = [];
    vi.stubGlobal('Audio', Sound);
    vi.stubGlobal('URL', { createObjectURL: () => 'blob:x', revokeObjectURL: () => undefined });
    vi.stubGlobal('fetch', async () => new Response('sound'));
    const failed = vi.fn();
    const playback = serverNarrator({ rate: 1, studentRef: 's', sessionRef: 'x', fallback: new CaptionNarrator(1), onFailure: failed }).speak('Ice melts when it is warm.');
    return { failed, playback };
  }
  const started = async () => { for (let i = 0; i < 5; i++) await flush(); };

  it('says nothing is wrong when the child interrupts just as a sentence starts, and plays it after', async () => {
    const { failed, playback } = speakOnServer();
    await started();
    playback.pause();
    await started();
    expect(failed).not.toHaveBeenCalled();
    playback.resume();
    Sound.all[0].onended?.();
    await started();
    await playback.done;
    expect(failed).not.toHaveBeenCalled();
  });

  it('still reports sound the browser refuses to play', async () => {
    const { failed } = speakOnServer();
    await started();
    Sound.all[0].refuse();
    await started();
    expect(failed).toHaveBeenCalledWith('playback-blocked');
  });

  it.each(['interrupted', 'canceled'])('carries on when something else cuts the device voice off (%s)', async (error) => {
    const failed = vi.fn();
    let over = false;
    const playback = browserNarrator(1, failed).speak('Seven mangoes are on the table.');
    void playback.done.then(() => { over = true; });
    spoken[0].onerror?.({ error });
    await vi.advanceTimersByTimeAsync(30_000);
    expect(over).toBe(true);
    expect(failed).toHaveBeenCalledWith(error, undefined);
  });
});
