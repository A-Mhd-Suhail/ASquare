/**
 * Contract tests for the Azure and Sarvam speech adapters against a local server
 * that imitates their documented wire formats (checked 1 December 2026). No
 * provider is contacted and no key is used, so these are not live tests.
 */
import { createServer, type IncomingMessage, type Server, type ServerResponse } from 'node:http';
import type { AddressInfo } from 'node:net';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { LANGUAGE_IDS, languageTag, LANGUAGES } from '@/lib/languages';
import { AudioCache } from '@/lib/voice/cache';
import { synthesise, transcribe } from '@/lib/voice/server';
import type { SttConfig, TtsConfig } from '@/lib/server/config';

let server: Server;
let base = '';
let seen: { url: string; headers: IncomingMessage['headers']; body: string }[] = [];
let respond: (res: ServerResponse) => void;

beforeAll(async () => {
  server = createServer((req, res) => {
    const parts: Buffer[] = [];
    req.on('data', (c) => parts.push(c));
    req.on('end', () => { seen.push({ url: req.url!, headers: req.headers, body: Buffer.concat(parts).toString('utf8') }); respond(res); });
  });
  await new Promise<void>((r) => server.listen(0, '127.0.0.1', r));
  base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
});
afterAll(() => { server.closeAllConnections(); server.close(); });
beforeEach(() => { seen = []; });

const reply = (status: number, body: unknown, headers: Record<string, string> = {}) => (res: ServerResponse) => {
  res.writeHead(status, { 'content-type': 'application/json', ...headers });
  res.end(typeof body === 'string' ? body : JSON.stringify(body));
};
const signal = () => new AbortController().signal;
const wav = () => new Blob(['RIFFdata'], { type: 'audio/wav' });
const bytes = async (body: ReadableStream<Uint8Array> | Uint8Array) => Buffer.from(await new Response(body as BodyInit).arrayBuffer()).toString('utf8');

const azureStt = (): SttConfig => ({ provider: 'azure', apiKey: 'azure-key', baseURL: base, model: 'azure-speech-to-text' });
const azureTts = (): TtsConfig => ({ provider: 'azure', apiKey: 'azure-key', baseURL: `${base}/cognitiveservices/v1`, model: 'azure-neural-voice', voice: '' });
const sarvamStt = (): SttConfig => ({ provider: 'sarvam', apiKey: 'sarvam-key', baseURL: base, model: 'saaras:v4' });
const sarvamTts = (model = 'bulbul:v3', voice = ''): TtsConfig => ({ provider: 'sarvam', apiKey: 'sarvam-key', baseURL: base, model, voice });

describe('languages', () => {
  it('offers English and ten Indian languages, each with a voice', () => {
    expect(LANGUAGE_IDS).toEqual(['en', 'hi', 'ta', 'te', 'kn', 'ml', 'mr', 'bn', 'gu', 'pa', 'or']);
    expect(languageTag('en')).toBe('en-IN');
    expect(languageTag('ta')).toBe('ta-IN');
    for (const id of LANGUAGE_IDS) expect(LANGUAGES[id].azureVoice.startsWith(`${id}-IN-`)).toBe(true);
  });
});

describe('Azure speech', () => {
  it('sends WAV audio with the child’s language and reads the text', async () => {
    respond = reply(200, { RecognitionStatus: 'Success', DisplayText: 'பனி ஏன் உருகுகிறது?' });
    expect(await transcribe(azureStt(), wav(), 'ta', signal())).toBe('பனி ஏன் உருகுகிறது?');
    expect(seen[0].url).toBe('/stt/speech/recognition/conversation/cognitiveservices/v1?language=ta-IN&format=simple&profanity=masked');
    expect(seen[0].headers['ocp-apim-subscription-key']).toBe('azure-key');
    expect(seen[0].headers['content-type']).toBe('audio/wav; codecs=audio/pcm; samplerate=16000');
    expect(seen[0].body).toBe('RIFFdata');
  });

  it.each(['NoMatch', 'InitialSilenceTimeout', 'BabbleTimeout'])('reports %s as nothing heard', async (RecognitionStatus) => {
    respond = reply(200, { RecognitionStatus });
    expect(await transcribe(azureStt(), wav(), 'en', signal())).toBe('');
  });

  it('refuses a recording format Azure does not accept, without sending it', async () => {
    await expect(transcribe(azureStt(), new Blob(['x'], { type: 'audio/webm' }), 'en', signal())).rejects.toMatchObject({ kind: 'bad_request' });
    expect(seen).toHaveLength(0);
  });

  it('speaks with the voice for the language, escaping the text', async () => {
    respond = reply(200, 'MP3', { 'content-type': 'audio/mpeg' });
    const audio = await synthesise(azureTts(), '3 < 5 & "so" on', 0.9, 'hi', signal());
    expect(audio.contentType).toBe('audio/mpeg');
    expect(await bytes(audio.body)).toBe('MP3');
    expect(seen[0].headers['content-type']).toBe('application/ssml+xml');
    expect(seen[0].headers['x-microsoft-outputformat']).toBe('audio-24khz-48kbitrate-mono-mp3');
    expect(seen[0].headers['user-agent']).toBe('ai-visual-teacher');
    expect(seen[0].body).toContain("xml:lang='hi-IN'");
    expect(seen[0].body).toContain("name='hi-IN-AnanyaNeural'");
    expect(seen[0].body).toContain("rate='-10%'");
    expect(seen[0].body).toContain('3 &lt; 5 &amp; &quot;so&quot; on');
  });
});

describe('Sarvam speech', () => {
  it('uploads the recording with its model and language code', async () => {
    respond = reply(200, { request_id: '1', transcript: ' ଜଳ ', language_code: 'od-IN' });
    expect(await transcribe(sarvamStt(), wav(), 'or', signal())).toBe('ଜଳ');
    expect(seen[0].url).toBe('/speech-to-text');
    expect(seen[0].headers['api-subscription-key']).toBe('sarvam-key');
    for (const part of ['name="model"\r\n\r\nsaaras:v4', 'name="mode"\r\n\r\ntranscribe', 'name="language_code"\r\n\r\nod-IN', 'filename="question.wav"']) expect(seen[0].body).toContain(part);
  });

  it('asks for speech and decodes the returned audio', async () => {
    respond = reply(200, { request_id: '1', audios: [Buffer.from('MP3').toString('base64')] });
    const audio = await synthesise(sarvamTts(), 'வணக்கம்', 0.85, 'ta', signal());
    expect(audio.contentType).toBe('audio/mpeg');
    expect(await bytes(audio.body)).toBe('MP3');
    expect(seen[0].url).toBe('/text-to-speech');
    expect(JSON.parse(seen[0].body)).toEqual({ text: 'வணக்கம்', language_code: 'ta-IN', model: 'bulbul:v3', pace: 0.85, output_audio_codec: 'mp3' });
  });

  it('passes a chosen speaker, and refuses a language the newer voice model lacks', async () => {
    respond = reply(200, { audios: ['TVAz'] });
    await synthesise(sarvamTts('bulbul:v4-flash', 'ishita_hi_ads'), 'नमस्ते', 1, 'hi', signal());
    expect(JSON.parse(seen[0].body)).toMatchObject({ speaker: 'ishita_hi_ads', model: 'bulbul:v4-flash' });
    await expect(synthesise(sarvamTts('bulbul:v4-flash'), 'x', 1, 'ml', signal())).rejects.toMatchObject({ kind: 'bad_request' });
    expect(seen).toHaveLength(1);
  });

  it('treats a reply without audio as a failure', async () => {
    respond = reply(200, { audios: [] });
    await expect(synthesise(sarvamTts(), 'x', 1, 'en', signal())).rejects.toMatchObject({ kind: 'unavailable' });
  });

  it.each([
    [402, {}, 'quota'], [429, { 'retry-after': '7' }, 'rate_limited'], [403, {}, 'auth'], [401, {}, 'auth'], [400, {}, 'bad_request'], [503, {}, 'unavailable'],
  ])('reads status %i as %s', async (status, headers, kind) => {
    respond = reply(status, { error: { message: 'no', code: 'x' } }, headers as Record<string, string>);
    const failure = await transcribe(sarvamStt(), wav(), 'en', signal()).catch((e) => e);
    expect(failure).toMatchObject({ kind, ...(status === 429 ? { retryAfterMs: 7000 } : {}) });
    expect(failure.message).not.toContain('sarvam-key');
  });

  it('reports an unreachable service', async () => {
    await expect(transcribe({ ...sarvamStt(), baseURL: 'http://127.0.0.1:1' }, wav(), 'en', signal())).rejects.toMatchObject({ kind: 'unavailable' });
  });
});

describe('spoken audio cache', () => {
  const clip = (size: number) => ({ bytes: new Uint8Array(size), contentType: 'audio/mpeg' });

  it('returns what it stored, keyed by everything that changes the sound', () => {
    const cache = new AudioCache(100);
    const key = AudioCache.key(azureTts(), 'Hello', 1, 'en');
    cache.set(key, clip(10));
    expect(cache.get(key)?.bytes).toHaveLength(10);
    for (const other of [AudioCache.key(azureTts(), 'Hello.', 1, 'en'), AudioCache.key(azureTts(), 'Hello', 0.9, 'en'), AudioCache.key(azureTts(), 'Hello', 1, 'hi'), AudioCache.key(sarvamTts(), 'Hello', 1, 'en')]) expect(other).not.toBe(key);
  });

  it('drops the least recently used audio to stay within its size', () => {
    const cache = new AudioCache(25);
    cache.set('a', clip(10));
    cache.set('b', clip(10));
    cache.get('a');
    cache.set('c', clip(10));
    expect([cache.get('a'), cache.get('b'), cache.get('c')].map(Boolean)).toEqual([true, false, true]);
    cache.set('huge', clip(26));
    expect(cache.get('huge')).toBeUndefined();
    expect(cache.get('a')).toBeDefined();
  });
});
