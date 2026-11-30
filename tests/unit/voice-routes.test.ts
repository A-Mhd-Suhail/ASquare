/**
 * The speech routes against a local imitation of a speech service. Concurrency,
 * privacy, quotas and caching are checked here; no provider is contacted.
 */
import { mkdtemp, rm } from 'node:fs/promises';
import { createServer, type Server, type ServerResponse } from 'node:http';
import type { AddressInfo } from 'node:net';
import os from 'node:os';
import path from 'node:path';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { POST as stt } from '@/app/api/stt/route';
import { POST as tts } from '@/app/api/tts/route';
import { runtime } from '@/lib/server/runtime';

let server: Server;
let base = '';
let directory = '';
let calls: { url: string; body: string }[] = [];
let running = 0;
let most = 0;
let respond: (res: ServerResponse, url: string) => void;

const ok = (res: ServerResponse, url: string) => {
  res.writeHead(200, { 'content-type': 'application/json' });
  res.end(JSON.stringify(url === '/speech-to-text' ? { transcript: 'my phone is 9876543210 why does ice melt' } : { audios: [Buffer.from('MP3').toString('base64')] }));
};

beforeAll(async () => {
  server = createServer((req, res) => {
    const parts: Buffer[] = [];
    most = Math.max(most, ++running);
    req.on('data', (c) => parts.push(c));
    req.on('end', () => {
      calls.push({ url: req.url!, body: Buffer.concat(parts).toString('utf8') });
      setTimeout(() => { running--; respond(res, req.url!); }, 15);
    });
  });
  await new Promise<void>((r) => server.listen(0, '127.0.0.1', r));
  base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
});
afterAll(() => { server.closeAllConnections(); server.close(); });

async function start(env: Record<string, string> = {}) {
  const settings = {
    STT_PROVIDER: 'sarvam', TTS_PROVIDER: 'sarvam', SARVAM_API_KEY: 'sarvam-test-key', SARVAM_BASE_URL: base,
    PRIVACY_APPROVED_PROVIDERS: 'sarvam', PAID_APPROVED_PROVIDERS: 'sarvam', AVT_DATA_DIR: directory, APP_ACCESS_CODE: '', NEXT_PUBLIC_SUPABASE_URL: '', ...env,
  };
  for (const [key, value] of Object.entries(settings)) vi.stubEnv(key, value);
  delete (globalThis as { __avtRuntime?: unknown }).__avtRuntime;
  // These tests are about the speech routes, so every child here has permission. consent.test.ts covers that rule.
  for (let i = 0; i < 12; i++) {
    await runtime().consents.grant({ studentRef: `child-${String(i).padStart(6, '0')}`, purposes: { speech_to_text: 'sarvam', text_to_speech: 'sarvam' }, relationship: 'parent', method: 'local-development' });
  }
}

beforeEach(async () => { calls = []; running = 0; most = 0; respond = ok; directory = await mkdtemp(path.join(os.tmpdir(), 'avt-voice-')); });
afterEach(async () => { vi.unstubAllEnvs(); vi.restoreAllMocks(); await rm(directory, { recursive: true, force: true }); });

function record(child = 'child-000001', extra: Record<string, string> = {}, audio = new Blob([new Uint8Array(32_044)], { type: 'audio/wav' })) {
  const form = new FormData();
  form.append('audio', audio, 'question.wav');
  for (const [key, value] of Object.entries({ studentRef: child, sessionRef: 'session-000001', seconds: '1', language: 'ta', ...extra })) form.append(key, value);
  return stt(new Request('http://localhost/api/stt', { method: 'POST', body: form }));
}
const speak = (text: string, child = 'child-000001', language = 'ta') => tts(new Request('http://localhost/api/tts', {
  method: 'POST', headers: { 'content-type': 'application/json' },
  body: JSON.stringify({ text, language, speed: 0.9, studentRef: child, sessionRef: 'session-000001' }),
}));

describe('speech to text route', () => {
  it('transcribes in the chosen language and strips personal details from the text', async () => {
    await start();
    const body = await (await record()).json();
    expect(body.text).toBe('my phone is [phone number] why does ice melt');
    expect(calls[0].body).toContain('ta-IN');
  });

  it('sends nothing when the provider is not approved', async () => {
    await start({ PRIVACY_APPROVED_PROVIDERS: '' });
    expect((await record()).status).toBe(503);
    expect((await speak('hello')).status).toBe(503);
    expect(calls).toHaveLength(0);
  });

  it('runs only as many recordings at once as allowed, and all ten children get an answer', async () => {
    await start({ STT_MAX_CONCURRENT: '3' });
    const replies = await Promise.all(Array.from({ length: 10 }, (_, i) => record(`child-${String(i).padStart(6, '0')}`)));
    expect(replies.map((r) => r.status)).toEqual(Array(10).fill(200));
    expect(most).toBe(3);
    expect((await runtime().ledger.report()).usage.sttSeconds).toBeCloseTo(10 * 32_044 / 32_000, 1);
  });

  it('turns a child away politely when no turn comes free, without counting it', async () => {
    await start({ STT_MAX_CONCURRENT: '1', QUEUE_WAIT_MS: '1' });
    const [first, second] = await Promise.all([record('child-000001'), record('child-000002')]);
    expect([first.status, second.status].sort()).toEqual([200, 429]);
    expect((await runtime().ledger.report()).usage.requests).toBe(1);
  });

  it('pauses after a rate limit instead of calling again, and asks the child to type', async () => {
    await start();
    respond = (res) => { res.writeHead(429, { 'retry-after': '60' }); res.end('{}'); };
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    const first = await record();
    expect(first.status).toBe(429);
    expect((await first.json()).error).toMatch(/type/i);
    expect((await record()).status).toBe(429);
    expect(calls).toHaveLength(1);
  });

  it('reports a rejected key to the grown-up and does not leak it', async () => {
    await start();
    respond = (res) => { res.writeHead(403); res.end('{}'); };
    const log = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    const reply = await record();
    expect(reply.status).toBe(502);
    expect(await reply.text()).not.toContain('sarvam-test-key');
    expect(runtime().problem?.message).toContain('Speech');
    expect(JSON.stringify(log.mock.calls)).not.toContain('sarvam-test-key');
  });

  it('refuses a WAV recording longer than thirty seconds', async () => {
    await start();
    expect((await record('child-000001', {}, new Blob([new Uint8Array(31 * 32_000)], { type: 'audio/wav' }))).status).toBe(413);
    expect(calls).toHaveLength(0);
  });
});

describe('text to speech route', () => {
  it('pays once for a sentence, however many children hear it', async () => {
    await start();
    const first = await speak('Three plus two is five.');
    expect(Buffer.from(await first.arrayBuffer()).toString()).toBe('MP3');
    const again = await speak('Three plus two is five.', 'child-000002');
    expect(Buffer.from(await again.arrayBuffer()).toString()).toBe('MP3');
    expect(again.headers.get('content-type')).toBe('audio/mpeg');
    expect(calls).toHaveLength(1);
    expect((await runtime().ledger.report()).usage.ttsChars).toBe('Three plus two is five.'.length);
  });

  it('removes personal details before the text leaves the server', async () => {
    await start();
    await speak('Call 9876543210 now.');
    expect(calls[0].body).not.toContain('9876543210');
  });

  it('stops at the daily speaking limit', async () => {
    await start({ LIMIT_DAILY_TTS_CHARS: '10' });
    expect((await speak('a sentence that is too long')).status).toBe(429);
    expect(calls).toHaveLength(0);
  });
});
