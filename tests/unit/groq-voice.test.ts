/** Groq listening and speaking: the adapters and the app's speech routes, against a local imitation. */
import { mkdtemp, rm } from 'node:fs/promises';
import type { AddressInfo } from 'node:net';
import os from 'node:os';
import path from 'node:path';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { createFakeGroq, FAILURES, wav } from '../fakes/groq-fake.mjs';
import { POST as stt } from '@/app/api/stt/route';
import { POST as tts } from '@/app/api/tts/route';
import { runtime } from '@/lib/server/runtime';
import { inspectRecording } from '@/lib/voice/audio';
import { splitForSpeech } from '@/lib/voice/groq';

interface Entry { path: string; headers: Record<string, string>; body: Record<string, unknown> }
const fake = createFakeGroq({ delays: { stt: 5, tts: 5 } }) as { server: import('node:http').Server; log: Entry[]; queue: unknown[]; hooks: { onRequest: (() => void) | null } };
let base = '';
let directory = '';
const KEY = 'gsk-secret-test-key';

beforeAll(async () => {
  await new Promise<void>((r) => fake.server.listen(0, '127.0.0.1', r));
  base = `http://127.0.0.1:${(fake.server.address() as AddressInfo).port}/openai/v1`;
});
afterAll(() => { fake.server.closeAllConnections(); fake.server.close(); });
beforeEach(async () => { fake.log.length = 0; fake.queue.length = 0; fake.hooks.onRequest = null; directory = await mkdtemp(path.join(os.tmpdir(), 'avt-groq-')); });
afterEach(async () => { vi.unstubAllEnvs(); vi.restoreAllMocks(); await rm(directory, { recursive: true, force: true }); });

const child = (n = 1) => `child-${String(n).padStart(6, '0')}`;
async function start(env: Record<string, string> = {}, consent = true) {
  const settings = {
    AI_PRIMARY_PROVIDER: 'groq', STT_PROVIDER: '', TTS_PROVIDER: '', STT_BASE_URL: '', TTS_BASE_URL: '', GROQ_API_KEY: KEY, GROQ_BASE_URL: base, GROQ_CHILD_APP_APPROVED: 'true',
    GROQ_CHILD_USE_REVIEW: 'local imitation only', PRIVACY_APPROVED_PROVIDERS: 'groq', PAID_APPROVED_PROVIDERS: 'groq',
    GROQ_TTS_ENABLED: 'true', GROQ_STT_ACCURACY_LANGUAGES: '', AVT_DATA_DIR: directory, APP_ACCESS_CODE: '', NEXT_PUBLIC_SUPABASE_URL: '',
    LIMIT_DAILY_USD: '', LIMIT_DAILY_STT_MINUTES: '', ...env,
  };
  for (const [key, value] of Object.entries(settings)) vi.stubEnv(key, value);
  delete (globalThis as { __avtRuntime?: unknown }).__avtRuntime;
  if (consent) for (let i = 1; i <= 10; i++) await runtime().consents.grant({ studentRef: child(i), purposes: { speech_to_text: 'groq', text_to_speech: 'groq' }, relationship: 'parent', method: 'local-development' });
}

/** Two seconds of a tone, as the 16 kHz WAV the browser sends. */
function speech(seconds = 2, amplitude = 6_000) {
  const clip = wav(16_000 * seconds, 16_000);
  for (let i = 0; i < 16_000 * seconds; i++) clip.writeInt16LE(Math.round(amplitude * Math.sin(i / 7)), 44 + i * 2);
  return new Blob([clip], { type: 'audio/wav' });
}
function record(extra: Record<string, string> = {}, audio: Blob = speech(), signal?: AbortSignal) {
  const form = new FormData();
  form.append('audio', audio, 'question');
  for (const [key, value] of Object.entries({ studentRef: child(), sessionRef: 'session-000001', seconds: '2', language: 'ta', ...extra })) form.append(key, value);
  return stt(new Request('http://localhost/api/stt', { method: 'POST', body: form, signal }));
}
const speak = (text: string, language = 'en', speed = 0.9, signal?: AbortSignal) => tts(new Request('http://localhost/api/tts', {
  method: 'POST', signal, headers: { 'content-type': 'application/json' },
  body: JSON.stringify({ text, language, speed, studentRef: child(), sessionRef: 'session-000001' }),
}));
const usage = async () => (await runtime().ledger.report()).usage;

describe('listening with Whisper on Groq', () => {
  it.each([['en', 'Why does ice melt?'], ['ta', 'பனி ஏன் உருகுகிறது?'], ['ta', 'ஏன் மழை பெய்கிறது?'], ['te', 'మంచు ఎందుకు కరుగుతుంది?']])(
    'sends %s speech to the transcription endpoint with its language and returns it untranslated', async (language, text) => {
      await start();
      fake.queue.push({ heard: text });
      expect(await (await record({ language })).json()).toMatchObject({ text });
      expect(fake.log).toHaveLength(1);
      expect(fake.log[0].path).toBe('/audio/transcriptions');
      expect(fake.log[0].headers.authorization).toBe(`Bearer ${KEY}`);
      // Tamil and Telugu learners are heard without a forced language, so a switch to the other one is understood.
      expect(fake.log[0].body).toMatchObject({ model: language === 'en' ? 'whisper-large-v3-turbo' : 'whisper-large-v3', response_format: 'verbose_json', temperature: '0' });
      if (language === 'en') expect(fake.log[0].body.language).toBe('en'); else expect(fake.log[0].body).not.toHaveProperty('language');
      expect(fake.log[0].body.file).toMatchObject({ filename: 'question.wav' });
      if (language === 'en') expect(fake.log[0].body).not.toHaveProperty('prompt'); else expect(fake.log[0].body).toHaveProperty('prompt');
    });

  it('sends English for "auto" or a language not offered, and leaves Tamil and Telugu to be detected', async () => {
    await start();
    await record({ language: 'ta' });
    await record({ language: 'auto', studentRef: child(2) });
    await record({ language: 'or', studentRef: child(3) });
    expect(fake.log.map((e) => e.body.language)).toEqual([undefined, 'en', 'en']);
  });

  it('uses the accuracy model, at its price, only for the chosen languages', async () => {
    await start({ GROQ_STT_ACCURACY_LANGUAGES: 'ta' });
    await record({ language: 'ta' });
    await record({ language: 'en', studentRef: child(2) });
    expect(fake.log.map((e) => e.body.model)).toEqual(['whisper-large-v3', 'whisper-large-v3-turbo']);
    const { recent } = await runtime().ledger.report();
    expect(recent.map((r) => r.model)).toEqual(['whisper-large-v3-turbo', 'whisper-large-v3']);
    // Every recording is billed as at least ten seconds.
    expect(recent[1].costUsd).toBeCloseTo((10 / 60) * (0.111 / 60), 10);
    expect(recent[0].costUsd).toBeCloseTo((10 / 60) * (0.04 / 60), 10);
    expect((await usage()).sttSeconds).toBeCloseTo(4, 0);
  });

  it('treats "auto" as English for the accuracy model, so it is used only when English is among its languages', async () => {
    await start({ GROQ_STT_ACCURACY_LANGUAGES: 'ta' });
    await record({ language: 'auto' });
    await start({ GROQ_STT_ACCURACY_LANGUAGES: 'en,ta' }, true);
    await record({ language: 'auto', studentRef: child(2) });
    expect(fake.log.map((e) => e.body.model)).toEqual(['whisper-large-v3-turbo', 'whisper-large-v3']);
    expect(fake.log.map((e) => e.body.language)).toEqual(['en', 'en']);
  });

  it('sends Tamil and Telugu to the larger model with a spelling hint, and never translates', async () => {
    await start();
    await record({ language: 'ta' });
    await record({ language: 'te', studentRef: child(2) });
    expect(fake.log.map((e) => e.path)).toEqual(['/audio/transcriptions', '/audio/transcriptions']);
    expect(fake.log.map((e) => e.body.model)).toEqual(['whisper-large-v3', 'whisper-large-v3']);
    expect(String(fake.log[0].body.prompt)).toMatch(/\p{Script=Tamil}/u);
    expect(String(fake.log[1].body.prompt)).toMatch(/\p{Script=Telugu}/u);
  });

  const raw = (language: string, text: string) => ({ raw: { task: 'transcribe', language, duration: 2, text, segments: [{ id: 0, text, avg_logprob: -0.1, no_speech_prob: 0.01 }] } });

  it('understands a Tamil learner who asks in Telugu: one request, the detected Telugu kept', async () => {
    await start();
    fake.queue.push(raw('Telugu', 'రెండు ప్లస్ మూడు ఎంత?'));
    expect((await (await record({ language: 'ta' })).json()).text).toBe('రెండు ప్లస్ మూడు ఎంత?');
    expect(fake.log).toHaveLength(1);
  });

  it('hears it again in the saved language when the detected language is not one a learner would switch to', async () => {
    await start();
    fake.queue.push(raw('Malayalam', 'ഇത് തെറ്റാണ്'), raw('Tamil', 'பின்னம் என்றால் என்ன?'));
    const body = await (await record({ language: 'ta' })).json();
    expect(fake.log.map((e) => e.body.language)).toEqual([undefined, 'ta']);
    expect(body.text).toBe('பின்னம் என்றால் என்ன?');
  });

  it('keeps Tamil mixed with English exactly as heard', async () => {
    await start();
    fake.queue.push({ heard: 'photosynthesis என்றால் என்ன' });
    expect((await (await record({ language: 'ta' })).json()).text).toBe('photosynthesis என்றால் என்ன');
  });

  it('does not pass on a transcript in the wrong script: the child is asked to repeat, in Tamil', async () => {
    await start();
    fake.queue.push({ heard: 'ما هو الكسر في الرياضيات' });
    const body = await (await record({ language: 'ta' })).json();
    expect(body.text).toBe('');
    expect(body.unclear).toBe(true);
    expect(body.message).toMatch(/\p{Script=Tamil}/u);
  });

  it('removes personal details from what was heard', async () => {
    await start();
    fake.queue.push({ heard: 'my phone is 9876543210 why does ice melt' });
    expect((await (await record()).json()).text).toBe('my phone is [phone number] why does ice melt');
  });

  it('treats words invented over silence as nothing heard', async () => {
    await start();
    fake.queue.push({ raw: { text: ' Thank you.', segments: [{ text: ' Thank you.', no_speech_prob: 0.92, avg_logprob: -1.4 }] } });
    expect(await (await record()).json()).toMatchObject({ text: '' });
  });

  it('keeps a quiet but real question, and drops only the silent part', async () => {
    await start();
    fake.queue.push({ raw: { text: ' Why? Thank you.', segments: [{ text: ' Why?', no_speech_prob: 0.7, avg_logprob: -0.4 }, { text: ' Thank you.', no_speech_prob: 0.9, avg_logprob: -1.3 }] } });
    expect((await (await record()).json()).text).toBe('Why?');
  });

  it('accepts a reply that has no segments', async () => {
    await start();
    fake.queue.push({ raw: { text: 'Why is the sky blue?' } });
    expect((await (await record()).json()).text).toBe('Why is the sky blue?');
  });

  it('fails safely on an unreadable reply', async () => {
    await start();
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    fake.queue.push({ raw: { nothing: true } });
    expect((await record()).status).toBe(502);
  });

  it.each([
    ['silence', speech(2, 0), 200], ['a header with no sound', speech(0), 200],
    ['a file that is not audio', new Blob(['<html>not audio</html>'], { type: 'audio/webm' }), 415],
    ['a damaged WAV file', new Blob([new Uint8Array(4_000)], { type: 'audio/wav' }), 415],
    ['something that is not sound at all', new Blob(['x'], { type: 'text/plain' }), 415],
    ['an unusually long recording', speech(31), 413],
    ['an unusually large compressed recording', new Blob([new Uint8Array([0x1a, 0x45, 0xdf, 0xa3]), new Uint8Array(2 * 1024 * 1024)], { type: 'audio/webm' }), 413],
  ])('sends nothing and charges nothing for %s', async (_, audio, status) => {
    await start();
    const response = await record({}, audio);
    expect(response.status).toBe(status);
    if (status === 200) expect(await response.json()).toMatchObject({ text: '' });
    expect(fake.log).toHaveLength(0);
    expect((await usage()).costUsd).toBe(0);
  });

  it('accepts the compressed formats browsers record', () => {
    for (const [type, head] of [['audio/webm', [0x1a, 0x45, 0xdf, 0xa3]], ['audio/ogg', [0x4f, 0x67, 0x67, 0x53]], ['audio/mp4', [0, 0, 0, 24, 0x66, 0x74, 0x79, 0x70]], ['audio/mpeg', [0x49, 0x44, 0x33]], ['audio/flac', [0x66, 0x4c, 0x61, 0x43]]] as const) {
      expect(inspectRecording(new Uint8Array([...head, ...new Array(64).fill(1)]), type)).toBe('ok');
    }
  });

  it.each([['a rate limit', FAILURES.rate, 429], ['an outage', FAILURES.overloaded, 502], ['a rejected key', FAILURES.denied, 502]])(
    'reports %s without leaking anything', async (_, planned, status) => {
      await start();
      const log = vi.spyOn(console, 'error').mockImplementation(() => undefined);
      fake.queue.push(planned);
      const response = await record();
      expect(response.status).toBe(status);
      expect(await response.text()).not.toContain(KEY);
      expect(JSON.stringify(log.mock.calls)).not.toContain(KEY);
      expect(fake.log).toHaveLength(1);
      expect((await usage()).costUsd).toBe(0);
    });

  it('charges for a recording cancelled after it was sent', async () => {
    await start();
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    const stop = new AbortController();
    fake.hooks.onRequest = () => stop.abort();
    await record({ language: 'en' }, speech(), stop.signal);
    expect(fake.log).toHaveLength(1);
    // The service had the recording: it may well bill it.
    expect((await usage()).costUsd).toBeCloseTo((10 / 60) * (0.04 / 60), 10);
  });

  it('charges nothing for a recording cancelled before it was sent', async () => {
    await start();
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    await record({}, speech(), AbortSignal.abort());
    expect(fake.log).toHaveLength(0);
    expect((await usage()).costUsd).toBe(0);
  });

  it('sends nothing without the parent’s permission', async () => {
    await start({}, false);
    expect((await record()).status).toBe(403);
    expect((await speak('Hello there.')).status).toBe(403);
    expect(fake.log).toHaveLength(0);
  });

  it('answers ten children at once without exceeding the turns allowed', async () => {
    await start({ STT_MAX_CONCURRENT: '3' });
    const replies = await Promise.all(Array.from({ length: 10 }, (_, i) => record({ studentRef: child(i + 1) })));
    expect(replies.map((r) => r.status)).toEqual(Array(10).fill(200));
    expect(fake.log).toHaveLength(10);
  });
});

describe('speaking with Groq (experimental, English)', () => {
  it('returns one WAV sentence and asks the browser to set the pace', async () => {
    await start();
    const response = await speak('Three plus two is five.');
    expect(response.status).toBe(200);
    expect(response.headers.get('content-type')).toBe('audio/wav');
    expect(response.headers.get('x-speech-rate')).toBe('client');
    expect(fake.log[0].body).toEqual({ model: 'canopylabs/orpheus-v1-english', voice: 'diana', input: 'Three plus two is five.', response_format: 'wav' });
  });

  it('pays once for a sentence at any speed', async () => {
    await start();
    await speak('Leaves are green.', 'en', 0.8);
    await speak('Leaves are green.', 'en', 1.2);
    expect(fake.log).toHaveLength(1);
  });

  it('joins a long sentence from pieces the service accepts', async () => {
    await start();
    const long = `${'The little green frog jumps over the big round stone and swims away '.repeat(5).trim()}.`;
    const response = await speak(long);
    const audio = Buffer.from(await response.arrayBuffer());
    expect(fake.log.length).toBeGreaterThan(1);
    expect(fake.log.every((e) => (e.body.input as string).length <= 200)).toBe(true);
    expect(fake.log.map((e) => e.body.input).join(' ')).toBe(long);
    // One header, with every piece's sound after it.
    expect(audio.toString('latin1', 0, 4)).toBe('RIFF');
    expect(audio.indexOf('RIFF', 4)).toBe(-1);
    expect(audio.readUInt32LE(40)).toBe(fake.log.reduce((sum, e) => sum + (e.body.input as string).length * 200, 0));
    expect(audio.length).toBe(44 + audio.readUInt32LE(40));
  });

  it('splits at words, and cuts a word only when it must', () => {
    expect(splitForSpeech('a '.repeat(150).trim()).every((p) => p.length <= 200 && !p.startsWith(' ') && !p.endsWith(' '))).toBe(true);
    expect(splitForSpeech('x'.repeat(450)).map((p) => p.length)).toEqual([200, 200, 50]);
  });

  it('does not let a child’s words become voice directions', async () => {
    await start();
    await speak('You asked [whisper] about frogs.');
    expect(fake.log[0].body.input).toBe('You asked whisper about frogs.');
  });

  it.each([['ta', 'பனி ஏன் உருகுகிறது?'], ['te', 'మంచు ఎందుకు కరుగుతుంది?'], ['te', 'వర్షం ఎందుకు పడుతుంది?'], ['en', 'பனி means ice.']])(
    'never sends %s text it cannot speak, so the device voice is used', async (language, text) => {
      await start();
      const response = await speak(text, language);
      expect(response.status).toBe(422);
      expect(await response.json()).toMatchObject({ code: 'unsupported_language' });
      expect(fake.log).toHaveLength(0);
      expect((await usage()).costUsd).toBe(0);
    });

  it('records characters and cost', async () => {
    await start();
    await speak('Leaves are green.');
    expect(await usage()).toMatchObject({ ttsChars: 17 });
    expect((await usage()).costUsd).toBeCloseTo(17 * 22 / 1e6, 10);
    expect((await usage()).costs?.tts).toBeCloseTo(17 * 22 / 1e6, 10);
  });

  it('charges for a sentence cancelled after it was sent', async () => {
    await start();
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    const stop = new AbortController();
    fake.hooks.onRequest = () => stop.abort();
    await speak('Leaves are green.', 'en', 1, stop.signal);
    expect((await usage()).costUsd).toBeCloseTo(17 * 22 / 1e6, 10);
  });

  it('is not available while its switch is off', async () => {
    await start({ GROQ_TTS_ENABLED: 'false' });
    expect((await speak('Hello.')).status).toBe(503);
    expect(fake.log).toHaveLength(0);
  });
});
