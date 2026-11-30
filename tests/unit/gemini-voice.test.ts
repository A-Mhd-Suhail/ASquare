/**
 * Contract tests for Gemini speech to text and text to speech. The adapters use
 * Google's SDK against a local server that imitates the documented Interactions
 * API (checked 1 December 2026). Google is not contacted, so these are not live
 * tests.
 */
import { createServer, type Server, type ServerResponse } from 'node:http';
import type { AddressInfo } from 'node:net';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { synthesise, transcribe } from '@/lib/voice/server';
import type { SttConfig, TtsConfig } from '@/lib/server/config';

interface Seen { url: string; key: string | undefined; body: Record<string, any> } // eslint-disable-line @typescript-eslint/no-explicit-any

let server: Server;
let base = '';
let seen: Seen[] = [];
let respond: (res: ServerResponse) => void;

beforeAll(async () => {
  server = createServer((req, res) => {
    const parts: Buffer[] = [];
    req.on('data', (c) => parts.push(c));
    req.on('end', () => {
      seen.push({ url: req.url!, key: req.headers['x-goog-api-key'] as string | undefined, body: JSON.parse(Buffer.concat(parts).toString('utf8') || '{}') });
      respond(res);
    });
  });
  await new Promise<void>((r) => server.listen(0, '127.0.0.1', r));
  base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
});
afterAll(() => { server.closeAllConnections(); server.close(); });
beforeEach(() => { seen = []; });

const reply = (status: number, body: unknown, headers: Record<string, string> = {}) => (res: ServerResponse) => {
  res.writeHead(status, { 'content-type': 'application/json', ...headers });
  res.end(JSON.stringify(body));
};
const completed = (content: unknown[], status = 'completed') => ({
  id: 'int_1', object: 'interaction', status,
  steps: [{ type: 'model_output', content }],
  usage: { total_input_tokens: 120, total_output_tokens: 40 },
});
const signal = () => new AbortController().signal;
const wav = () => new Blob(['RIFFdata'], { type: 'audio/wav' });
const hear = (): SttConfig => ({ provider: 'gemini', apiKey: 'g-key', baseURL: base, model: 'gemini-3.5-transcribe' });
const speak = (model = 'gemini-3.8-flash-lite-tts'): TtsConfig => ({ provider: 'gemini', apiKey: 'g-key', baseURL: base, model, voice: 'Kore' });
const audio = Buffer.from('RIFF-fake-wave').toString('base64');

describe('Gemini speech to text', () => {
  it('sends the recording inline with the learner’s language and does not let Google store it', async () => {
    respond = reply(200, completed([{ type: 'text', text: 'చంద్రుడు ఎందుకు మారతాడు?' }]));
    const usage: unknown[] = [];
    expect(await transcribe(hear(), wav(), 'te', signal(), (u) => usage.push(u))).toBe('చంద్రుడు ఎందుకు మారతాడు?');
    expect(seen).toHaveLength(1);
    expect(seen[0].url).toBe('/v1beta/interactions');
    expect(seen[0].key).toBe('g-key');
    expect(seen[0].body).toMatchObject({
      model: 'gemini-3.5-transcribe', store: false,
      input: [{ type: 'audio', mime_type: 'audio/wav', data: Buffer.from('RIFFdata').toString('base64') }],
      generation_config: { transcription_config: { language_codes: ['te-IN'] } },
    });
    expect(usage).toEqual([{ inputTokens: 120, outputTokens: 40 }]);
  });

  it('gives no language hint for Tamil, which Google’s transcription list does not show, so it is detected instead', async () => {
    respond = reply(200, completed([{ type: 'text', text: 'வணக்கம்' }]));
    expect(await transcribe(hear(), wav(), 'ta', signal())).toBe('வணக்கம்');
    expect(seen[0].body.generation_config.transcription_config.language_codes).toEqual([]);
    for (const language of ['en', 'hi', 'te', 'or'] as const) await transcribe(hear(), wav(), language, signal());
    expect(seen.slice(1).map((r) => r.body.generation_config.transcription_config.language_codes)).toEqual([['en-IN'], ['hi-IN'], ['te-IN'], ['or-IN']]);
  });

  it('sends browser recordings under a type Google accepts', async () => {
    respond = reply(200, completed([{ type: 'text', text: 'hello' }]));
    await transcribe(hear(), new Blob(['x'], { type: 'audio/webm;codecs=opus' }), 'en', signal());
    expect(seen[0].body.input[0].mime_type).toBe('audio/webm');
    await transcribe(hear(), new Blob(['x'], { type: 'audio/mp4' }), 'en', signal());
    expect(seen[1].body.input[0].mime_type).toBe('audio/m4a');
  });

  it('returns an empty answer when nothing was said', async () => {
    respond = reply(200, completed([]));
    expect(await transcribe(hear(), wav(), 'en', signal())).toBe('');
  });
});

describe('Gemini text to speech', () => {
  it('sends only the teacher’s words, with a voice and a gentle style, and returns WAV', async () => {
    respond = reply(200, completed([{ type: 'audio', data: audio, mime_type: 'audio/wav' }]));
    const speech = await synthesise(speak(), 'Two and two make four.', 1, 'en', signal());
    expect(speech.contentType).toBe('audio/wav');
    expect(Buffer.from(await new Response(speech.body as BodyInit).arrayBuffer()).toString()).toBe('RIFF-fake-wave');
    expect(seen[0].body).toMatchObject({
      model: 'gemini-3.8-flash-lite-tts', store: false, response_format: { type: 'audio' },
      generation_config: { speech_config: [{ voice: 'Kore' }] },
    });
    const [turn] = seen[0].body.input;
    expect(turn.type).toBe('user_input');
    expect(turn.content[0].text).toBe('Two and two make four.');
    expect(turn.content[0].annotations[0]).toMatchObject({ type: 'speech_metadata', style: expect.stringContaining('teacher') });
  });

  it('asks for a slower or quicker pace through the style, never through the words', async () => {
    respond = reply(200, completed([{ type: 'audio', data: audio, mime_type: 'audio/wav' }]));
    await synthesise(speak(), 'One.', 0.8, 'hi', signal());
    await synthesise(speak(), 'One.', 1.3, 'te', signal());
    expect(seen[0].body.input[0].content[0].annotations[0].style).toContain('slowly');
    expect(seen[1].body.input[0].content[0].annotations[0].style).toContain('briskly');
    expect(seen[1].body.input[0].content[0].text).toBe('One.');
  });

  it('removes angle brackets, which the model would read as sound effects', async () => {
    respond = reply(200, completed([{ type: 'audio', data: audio, mime_type: 'audio/wav' }]));
    await synthesise(speak(), '<laugh> 3 < 5 and 7 > 2', 1, 'en', signal());
    expect(seen[0].body.input[0].content[0].text).toBe('3 is less than 5 and 7 is more than 2');
  });

  it('fails clearly when no audio comes back', async () => {
    respond = reply(200, completed([{ type: 'text', text: 'no sound' }]));
    await expect(synthesise(speak(), 'Hi.', 1, 'en', signal())).rejects.toMatchObject({ kind: 'unavailable' });
  });
});

describe('Gemini speech failures', () => {
  it.each([
    [403, 'permission_denied', 'auth'],
    [429, 'rate_limit_exceeded', 'rate_limited'],
    [429, 'quota_exceeded', 'quota'],
    [400, 'invalid_request', 'bad_request'],
    [404, 'model_not_found', 'bad_request'],
    [503, 'service_unavailable', 'unavailable'],
  ])('turns HTTP %i %s into "%s" after one attempt, without repeating the service’s words', async (status, code, kind) => {
    respond = reply(status, { error: { code, message: 'the child said SECRET' } });
    const failure = await transcribe(hear(), wav(), 'en', signal()).catch((e) => e);
    expect(failure.kind).toBe(kind);
    expect(failure.message).not.toContain('SECRET');
    expect(failure.message).not.toContain('g-key');
    expect(seen).toHaveLength(1);
  });

  it('reads the wait the service asks for', async () => {
    respond = reply(429, { error: { code: 'rate_limit_exceeded', message: 'slow down' } }, { 'retry-after': '7' });
    await expect(synthesise(speak(), 'Hi.', 1, 'en', signal())).rejects.toMatchObject({ kind: 'rate_limited', retryAfterMs: 7000 });
  });
});
