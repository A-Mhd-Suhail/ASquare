/**
 * What the browser does around Groq: device voices for languages the server voice
 * cannot speak, keeping a question that could not be sent, and what the parent is
 * told. Browser objects are stand-ins.
 */
import { mkdtemp, rm } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { GET as consentNotice } from '@/app/api/consent/route';
import { GET as health } from '@/app/api/health/route';
import { GET as status } from '@/app/api/status/route';
import type { Narrator, PlaybackHandle } from '@/lib/classroom/ports';
import { serverNarrator } from '@/lib/speech/narrators';
import { listenWithBrowser, listenWithServer, type ListenEvents, type Listening } from '@/lib/speech/recognizer';

vi.mock('@/lib/speech/vad', () => ({
  VoiceActivity: class {
    constructor(private events: { onSpeechStart: (at: number) => void }) {}
    async start() { this.events.onSpeechStart(0); }
    stop() {}
  },
}));

const flush = async () => { for (let i = 0; i < 40; i++) await Promise.resolve(); await new Promise((r) => setTimeout(r, 0)); for (let i = 0; i < 40; i++) await Promise.resolve(); };

afterEach(() => { vi.unstubAllGlobals(); vi.unstubAllEnvs(); vi.restoreAllMocks(); });

/** A device voice that records what it is asked to say and finishes when told. */
function deviceDouble() {
  const calls: { text: string; log: string[]; finish: () => void }[] = [];
  const narrator: Narrator = {
    speak(text, options) {
      let finish!: () => void;
      const done = new Promise<void>((r) => { finish = r; });
      const log: string[] = [];
      calls.push({ text, log, finish });
      options?.onStart?.();
      return { done, pause: () => log.push('pause'), resume: () => log.push('resume'), cancel: () => log.push('cancel'), progress: () => 0 } satisfies PlaybackHandle;
    },
  };
  return { narrator, calls };
}

class Sound {
  static all: Sound[] = [];
  playbackRate = 1;
  playing = false;
  onplaying: (() => void) | null = null;
  onended: (() => void) | null = null;
  onerror: (() => void) | null = null;
  constructor(readonly url: string) { Sound.all.push(this); }
  async play() { this.playing = true; this.onplaying?.(); }
  pause() { this.playing = false; }
}

describe('a server voice that speaks only some languages', () => {
  let asked: { text: string; language: string }[] = [];
  let headers: Record<string, string> = {};
  beforeEach(() => {
    Sound.all = [];
    asked = [];
    headers = { 'x-speech-rate': 'client' };
    vi.stubGlobal('Audio', Sound);
    vi.stubGlobal('URL', { createObjectURL: () => 'blob:x', revokeObjectURL: () => undefined });
    vi.stubGlobal('fetch', async (_: string, init: { body: string }) => { asked.push(JSON.parse(init.body)); return new Response('audio', { headers }); });
  });
  const narrator = (device: Narrator, onFailure = vi.fn()) => serverNarrator({ rate: 0.8, studentRef: 's', sessionRef: 'x', language: 'en', languages: ['en'], fallback: device, onFailure });

  it('uses the server for English and the device voice for Tamil, in order, never both at once', async () => {
    const device = deviceDouble();
    let finished = false;
    void narrator(device.narrator).speak('Ice melts. பனி உருகுகிறது. Water is left.').done.then(() => { finished = true; });
    await flush();
    expect(Sound.all).toHaveLength(1);
    expect(device.calls).toHaveLength(0);
    Sound.all[0].onended?.();
    await flush();
    expect(device.calls.map((c) => c.text)).toEqual(['பனி உருகுகிறது.']);
    // The next server sentence waits for the device voice to finish.
    expect(Sound.all).toHaveLength(1);
    device.calls[0].finish();
    await flush();
    Sound.all[1].onended?.();
    await flush();
    expect(finished).toBe(true);
    // The Tamil sentence was never sent to the server.
    expect(asked.map((a) => a.text)).toEqual(['Ice melts.', 'Water is left.']);
  });

  it('pauses, resumes and stops the device voice with the rest', async () => {
    const device = deviceDouble();
    const playback = narrator(device.narrator).speak('பனி உருகுகிறது.');
    await flush();
    playback.pause();
    playback.resume();
    playback.cancel();
    expect(device.calls[0].log).toEqual(['pause', 'resume', 'cancel']);
    expect(asked).toHaveLength(0);
  });

  it('sets the pace in the browser when the service cannot', async () => {
    narrator(deviceDouble().narrator).speak('Ice melts.');
    await flush();
    expect(Sound.all[0].playbackRate).toBe(0.8);
  });

  it('leaves the pace alone when the service already set it', async () => {
    headers = {};
    narrator(deviceDouble().narrator).speak('Ice melts.');
    await flush();
    expect(Sound.all[0].playbackRate).toBe(1);
  });

  it('hands the rest to the device voice if the server cannot speak', async () => {
    vi.stubGlobal('fetch', async () => new Response('{}', { status: 429 }));
    const device = deviceDouble();
    const failed = vi.fn();
    narrator(device.narrator, failed).speak('Ice melts. Water is left.');
    await flush();
    expect(device.calls.map((c) => c.text)).toEqual(['Ice melts. Water is left.']);
    expect(failed).toHaveBeenCalledWith('server-429');
  });
});

describe('a question that could not be sent', () => {
  class Recorder {
    static last: Recorder;
    static made = 0;
    state = 'inactive'; mimeType = 'audio/webm';
    ondataavailable: ((e: { data: Blob }) => void) | null = null;
    onstop: (() => void) | null = null;
    constructor() { Recorder.last = this; Recorder.made++; }
    start() { this.state = 'recording'; }
    stop() { this.state = 'inactive'; this.ondataavailable?.({ data: new Blob(['audio']) }); this.onstop?.(); }
  }
  let replies: (Response | Error)[] = [];
  let bodies: FormData[] = [];
  let microphone = 0;
  beforeEach(() => {
    replies = []; bodies = []; microphone = 0; Recorder.made = 0;
    vi.stubGlobal('window', { MediaRecorder: Recorder });
    vi.stubGlobal('MediaRecorder', Recorder);
    vi.stubGlobal('navigator', { mediaDevices: { getUserMedia: async () => { microphone++; return { getTracks: () => [] }; } } });
    vi.stubGlobal('fetch', async (_: string, init: { body: FormData }) => { bodies.push(init.body); const next = replies.shift()!; if (next instanceof Error) throw next; return next; });
  });
  const reply = (status: number, body: object) => Response.json(body, { status });
  function listen() {
    const log: unknown[][] = [];
    let unsent: ((events: ListenEvents) => Listening) | null = null;
    const events: ListenEvents = {
      onInterim: (text) => log.push(['interim', text]), onResult: (text) => log.push(['result', text]),
      onError: (kind) => log.push(['error', kind]), onEnd: () => log.push(['end']), onUnsent: (again) => { unsent = again; },
    };
    const handle = listenWithServer(events, { studentRef: 's', sessionRef: 'x', language: 'ta', prepare: async (b) => b });
    return { log, events, handle, again: () => unsent };
  }
  const say = async () => { const l = listen(); await flush(); Recorder.last.stop(); await flush(); return l; };

  it.each([['the network is down', new TypeError('offline')], ['the service failed', reply(502, { code: 'unavailable' })], ['the service is busy', reply(429, { code: 'rate_limited' })]])(
    'keeps the recording when %s, and sends it again without asking the child to repeat', async (_, failure) => {
      replies = [failure, reply(200, { text: 'Why?' })];
      const first = await say();
      const again = first.again();
      expect(again).not.toBeNull();
      again!(first.events);
      await flush();
      expect(first.log.filter((l) => l[0] === 'result')).toEqual([['result', 'Why?']]);
      expect(bodies).toHaveLength(2);
      expect(bodies[1].get('language')).toBe('ta');
      expect(await (bodies[1].get('audio') as Blob).text()).toBe('audio');
      expect(Recorder.made).toBe(1);
      expect(microphone).toBe(1);
    });

  it.each([[403, 'consent_required'], [429, 'budget_reached'], [429, 'quota_exhausted'], [413, undefined], [415, 'bad_audio']])(
    'does not offer to send again after %s %s, which would fail the same way', async (status, code) => {
      replies = [reply(status, { code, error: 'No.' })];
      expect((await say()).again()).toBeNull();
    });

  it('says it is listening only once the microphone is recording', async () => {
    const { log } = listen();
    expect(log).toEqual([]);
    await flush();
    expect(log).toEqual([['interim', 'I am listening. Ask your question.']]);
    expect(Recorder.last.state).toBe('recording');
    Recorder.last.stop();
  });

  it('does the same for the browser’s own recogniser', () => {
    const made: { onstart: (() => void) | null }[] = [];
    vi.stubGlobal('window', { SpeechRecognition: class { onstart = null; constructor() { made.push(this); } start() {} stop() {} abort() {} } });
    const heard: string[] = [];
    listenWithBrowser({ onInterim: (t) => heard.push(t), onResult: () => undefined, onError: () => undefined, onEnd: () => undefined }, { language: 'en-IN', onDevice: true });
    expect(heard).toEqual([]);
    made[0].onstart!();
    expect(heard).toEqual(['I am listening. Ask your question.']);
  });
});

describe('what a parent is told, and the health check', () => {
  let directory = '';
  beforeEach(async () => {
    directory = await mkdtemp(path.join(os.tmpdir(), 'avt-groq-ui-'));
    for (const [key, value] of Object.entries({
      AI_PRIMARY_PROVIDER: '', STT_PROVIDER: '', TTS_PROVIDER: '', GROQ_API_KEY: 'gsk-secret-test-key', GROQ_CHILD_APP_APPROVED: 'true', GROQ_CHILD_USE_REVIEW: 'local test review only',
      PRIVACY_APPROVED_PROVIDERS: 'groq', PAID_APPROVED_PROVIDERS: 'groq', GROQ_TTS_ENABLED: 'true', APP_ACCESS_CODE: '', ADMIN_PASSCODE: '', ALLOW_ANONYMOUS_AI: '1', NEXT_PUBLIC_SUPABASE_URL: '', AVT_DATA_DIR: directory,
    })) vi.stubEnv(key, value);
    delete (globalThis as { __avtRuntime?: unknown }).__avtRuntime;
  });
  afterEach(() => rm(directory, { recursive: true, force: true }));

  it('reports Groq’s models and what its voice can speak, and never the key', async () => {
    const text = await (await status(new Request('http://localhost/api/status'))).text();
    expect(text).not.toContain('gsk-secret-test-key');
    expect(JSON.parse(text)).toMatchObject({
      ai: { requested: 'groq', provider: 'groq', model: 'openai/gpt-oss-120b' },
      groq: { childUseApproved: true, ttsEnabled: true },
      voice: { serverStt: true, serverTts: true, ttsLanguages: ['en'] },
    });
    // Automatic speech language detection is gone: the status no longer reports it.
    expect(JSON.parse(text).voice).not.toHaveProperty('sttCanDetect');
  });

  it('tells a parent who receives the data and where it goes', async () => {
    const body = await (await consentNotice(new Request('http://localhost/api/consent?studentRef=child-000001'))).json();
    // Teaching, voice questions, and (asked separately) tests and uploaded books. No photos unless switched on.
    expect(body.items.map((i: { purpose: string }) => i.purpose)).toEqual(['teaching', 'speech_to_text', 'text_to_speech', 'tests', 'materials']);
    for (const item of body.items) {
      expect(item.provider).toBe('Groq');
      expect(item.data).toContain('United States');
      expect(item.terms).toEqual(['https://console.groq.com/docs/legal/services-agreement']);
    }
  });

  it('answers a health check without revealing any setting', async () => {
    const response = await health();
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ status: 'ok' });
  });

  it('reports unhealthy when records cannot be kept', async () => {
    vi.stubEnv('AVT_DATA_DIR', '/dev/null/nowhere');
    delete (globalThis as { __avtRuntime?: unknown }).__avtRuntime;
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    const response = await health();
    expect(response.status).toBe(503);
    expect(await response.json()).toEqual({ status: 'unavailable' });
  });
});
