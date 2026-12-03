/**
 * Nothing about a child goes to an outside service until a grown-up has agreed,
 * for that child, that purpose and that provider.
 */
import { mkdtemp, readFile, rm } from 'node:fs/promises';
import { createServer, type Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import os from 'node:os';
import path from 'node:path';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { DELETE as withdraw, GET as view, POST as agree } from '@/app/api/consent/route';
import { POST as stt } from '@/app/api/stt/route';
import { POST as teachRoute } from '@/app/api/teach/route';
import { POST as tts } from '@/app/api/tts/route';
import { ConsentStore, NOTICE_VERSION } from '@/lib/server/consent';

let server: Server;
let base = '';
let directory = '';
let calls: string[] = [];

beforeAll(async () => {
  server = createServer((req, res) => {
    calls.push(req.url!);
    req.resume();
    req.on('end', () => {
      res.writeHead(200, { 'content-type': 'application/json' });
      res.end(JSON.stringify(req.url === '/speech-to-text' ? { transcript: 'why' } : { audios: [Buffer.from('MP3').toString('base64')] }));
    });
  });
  await new Promise<void>((r) => server.listen(0, '127.0.0.1', r));
  base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
});
afterAll(() => { server.closeAllConnections(); server.close(); });

function start(env: Record<string, string> = {}) {
  const settings = {
    AI_PRIMARY_PROVIDER: 'anthropic', ANTHROPIC_ENABLED: 'true', ANTHROPIC_API_KEY: 'test-key', ANTHROPIC_BASE_URL: base,
    STT_PROVIDER: 'sarvam', TTS_PROVIDER: 'sarvam', SARVAM_API_KEY: 'k', SARVAM_BASE_URL: base,
    PRIVACY_APPROVED_PROVIDERS: 'sarvam,anthropic', PAID_APPROVED_PROVIDERS: 'sarvam,anthropic',
    AVT_DATA_DIR: directory, APP_ACCESS_CODE: 'family-code-for-tests', ADMIN_PASSCODE: '', NEXT_PUBLIC_SUPABASE_URL: '', ...env,
  };
  for (const [key, value] of Object.entries(settings)) vi.stubEnv(key, value);
  delete (globalThis as { __avtRuntime?: unknown }).__avtRuntime;
}
beforeEach(async () => { calls = []; directory = await mkdtemp(path.join(os.tmpdir(), 'avt-consent-')); });
afterEach(async () => { vi.unstubAllEnvs(); vi.restoreAllMocks(); delete (globalThis as { __avtRuntime?: unknown }).__avtRuntime; await rm(directory, { recursive: true, force: true }); });

const CHILD = 'child-000001';
const url = (query = '') => `http://localhost/api/consent${query}`;
const post = (body: Record<string, unknown>) => agree(new Request(url(), { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) }));
const yes = (extra: Record<string, unknown> = {}) => ({
  studentRef: CHILD, purposes: ['teaching', 'speech_to_text', 'text_to_speech'], relationship: 'parent', adult: true,
  version: NOTICE_VERSION, code: 'family-code-for-tests', ...extra,
});
const unlocked = async () => {
  const { issueToken } = await import('@/lib/server/auth');
  const { runtime } = await import('@/lib/server/runtime');
  return `avt_access=${issueToken(runtime().config, 'access', 600)}`;
};
const speak = async (child = CHILD) => tts(new Request('http://localhost/api/tts', {
  method: 'POST', headers: { 'content-type': 'application/json', cookie: await unlocked() },
  body: JSON.stringify({ text: 'Hello.', studentRef: child, sessionRef: 'session-000001' }),
}));
const hear = async () => {
  const form = new FormData();
  form.append('audio', new Blob([new Uint8Array(32_044)], { type: 'audio/wav' }), 'q.wav');
  for (const [k, v] of Object.entries({ studentRef: CHILD, sessionRef: 'session-000001', seconds: '1' })) form.append(k, v);
  return stt(new Request('http://localhost/api/stt', { method: 'POST', body: form, headers: { cookie: await unlocked() } }));
};
const ask = async () => {
  const response = await teachRoute(new Request('http://localhost/api/teach', {
    method: 'POST', headers: { cookie: await unlocked() },
    body: JSON.stringify({ grade: 'c3', mode: 'lesson', message: 'Why do leaves fall?', studentRef: CHILD, sessionRef: 'session-000001' }),
  }));
  return (await response.text()).trim().split('\n').map((l) => JSON.parse(l) as { type: string; code?: string });
};

describe('without a parent’s agreement', () => {
  it('sends nothing to any outside service, and says what is needed', async () => {
    start();
    expect((await ask()).find((e) => e.type === 'error')?.code).toBe('consent_required');
    const heard = await hear();
    expect(heard.status).toBe(403);
    expect(await heard.json()).toMatchObject({ code: 'consent_required' });
    expect((await speak()).status).toBe(403);
    expect(calls).toEqual([]);
  });
});

describe('giving agreement', () => {
  it('shows an itemised notice naming each provider and what it receives', async () => {
    start();
    const body = await (await view(new Request(url(`?studentRef=${CHILD}`)))).json();
    expect(body.version).toBe(NOTICE_VERSION);
    expect(body.items.map((i: { purpose: string; provider: string }) => [i.purpose, i.provider])).toEqual([
      ['teaching', 'Anthropic Claude'], ['speech_to_text', 'Sarvam AI'], ['text_to_speech', 'Sarvam AI'],
      // Tests and uploaded books send different things, so each is asked for on its own.
      ['tests', 'Anthropic Claude'], ['materials', 'Anthropic Claude'],
    ]);
    expect(body.items.every((i: { data: string }) => i.data.length > 20)).toBe(true);
    expect(body.granted).toEqual([]);
    expect(body.codeRequired).toBe(true);
  });

  it.each([
    ['without the family code', { code: undefined }],
    ['with a wrong code', { code: 'guess' }],
    ['without saying they are an adult', { adult: false }],
    ['as someone other than a parent or guardian', { relationship: 'child' }],
    ['to an out of date notice', { version: '2020-01-01' }],
    ['to nothing', { purposes: [] }],
  ])('is refused %s', async (_, change) => {
    start();
    expect((await post(yes(change))).status).toBeGreaterThanOrEqual(400);
    expect((await speak()).status).toBe(403);
    expect(calls).toEqual([]);
  });

  it('slows down guessing of the code', async () => {
    start();
    const results = [];
    for (let i = 0; i < 12; i++) results.push((await post(yes({ code: `guess-${i}` }))).status);
    expect(results).toContain(429);
  });

  it('covers only the child and purposes agreed to', async () => {
    start();
    expect((await post(yes({ purposes: ['text_to_speech'] }))).status).toBe(200);
    expect((await speak()).status).toBe(200);
    expect((await speak('child-000002')).status).toBe(403);
    expect((await hear()).status).toBe(403);
    expect(calls).toEqual(['/text-to-speech']);
  });

  it('stops at once when withdrawn, which needs no code', async () => {
    start();
    await post(yes());
    expect((await hear()).status).toBe(200);
    expect((await withdraw(new Request(url(`?studentRef=${CHILD}`), { method: 'DELETE' }))).status).toBe(200);
    expect((await hear()).status).toBe(403);
    expect(calls).toEqual(['/speech-to-text']);
  });

  it('must be given again when the provider changes', async () => {
    start();
    await post(yes());
    start({ TTS_PROVIDER: 'azure', AZURE_SPEECH_ENABLED: 'true', AZURE_SPEECH_KEY: 'z', AZURE_SPEECH_TTS_URL: `${base}/azure`, PRIVACY_APPROVED_PROVIDERS: 'sarvam,anthropic,azure', PAID_APPROVED_PROVIDERS: 'sarvam,anthropic,azure' });
    expect((await speak()).status).toBe(403);
    expect(calls).toEqual([]);
  });

  it('also unlocks the AI on this device, so the family code is entered once', async () => {
    start();
    const response = await post(yes());
    expect(response.status).toBe(200);
    const cookie = response.headers.get('set-cookie') ?? '';
    expect(cookie).toContain('avt_access=');
    // Later the notice no longer asks for the code on this device.
    const notice = await (await view(new Request(url(`?studentRef=${CHILD}`), { headers: { cookie: cookie.split(';')[0] } }))).json();
    expect(notice.codeRequired).toBe(false);
    expect(notice.canGrant).toBe(true);
    // A wrong code unlocks nothing.
    const wrong = await post(yes({ code: 'nope' }));
    expect(wrong.status).toBe(403);
    expect(wrong.headers.get('set-cookie')).toBeNull();
  });

  it('cannot be given on a public server that has no way to know a parent', async () => {
    start({ APP_ACCESS_CODE: '', NODE_ENV: 'production', ALLOW_ANONYMOUS_AI: '1' });
    expect((await post(yes())).status).toBe(403);
  });

  it('is not needed for a model on the operator’s own network', async () => {
    const { needsConsent } = await import('@/lib/server/consent');
    expect(needsConsent('openai-compatible', 'http://192.168.1.4/v1')).toBe(false);
    expect(needsConsent('openai-compatible', 'https://api.example.com/v1')).toBe(true);
    expect(needsConsent('mock', undefined)).toBe(false);
    for (const vendor of ['gemini', 'anthropic', 'azure', 'sarvam']) expect(needsConsent(vendor, 'http://127.0.0.1:1')).toBe(true);
  });
});

describe('records', () => {
  it('keeps what was agreed and each use, without any words or sound', async () => {
    start();
    await post(yes());
    await hear();
    await withdraw(new Request(url(`?studentRef=${CHILD}`), { method: 'DELETE' }));
    const saved = await readFile(path.join(directory, 'consent.json'), 'utf8');
    const data = JSON.parse(saved);
    expect(data.events.map((e: { event: string }) => e.event)).toEqual(['granted', 'used', 'withdrawn']);
    expect(data.events[1]).toMatchObject({ studentRef: CHILD, purpose: 'speech_to_text', vendor: 'sarvam' });
    expect(saved).not.toMatch(/why|family-code/);
  });

  it('keeps the log for at least a year, however low it is set, and then removes it', async () => {
    let now = new Date('2027-01-01T00:00:00Z');
    const store = new ConsentStore(directory, 30, () => now);
    await store.grant({ studentRef: CHILD, purposes: { teaching: 'anthropic' }, relationship: 'parent', method: 'access-code' });
    now = new Date('2027-12-20T00:00:00Z');
    await store.used(CHILD, 'teaching', 'anthropic');
    expect(await store.events()).toHaveLength(2);
    now = new Date('2028-06-01T00:00:00Z');
    await store.used(CHILD, 'teaching', 'anthropic');
    expect((await store.events()).map((e) => e.event)).toEqual(['used', 'used']);
  });

  it('does not lose agreements given at the same moment', async () => {
    const store = new ConsentStore(directory);
    await Promise.all(Array.from({ length: 10 }, (_, i) => store.grant({ studentRef: `child-${i}`, purposes: { teaching: 'gemini' }, relationship: 'parent', method: 'access-code' })));
    for (let i = 0; i < 10; i++) expect(await store.allows(`child-${i}`, 'teaching', 'gemini')).toBe(true);
  });

  it('refuses to guess when the records cannot be read', async () => {
    const { writeFile } = await import('node:fs/promises');
    await writeFile(path.join(directory, 'consent.json'), 'not json');
    await expect(new ConsentStore(directory).allows(CHILD, 'teaching', 'gemini')).rejects.toThrow();
  });
});

describe('many children behind one connection', () => {
  it('counts only wrong codes against the limit, for unlocking and for permission', async () => {
    start({ ADMIN_PASSCODE: 'admin-code-for-tests' });
    const { POST: unlock } = await import('@/app/api/access/route');
    const { POST: signIn } = await import('@/app/api/admin/session/route');
    const enter = (code: string) => unlock(new Request('http://localhost/api/access', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ code }) }));
    const admin = (passcode: string) => signIn(new Request('http://localhost/api/admin/session', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ passcode }) }));
    for (let i = 0; i < 20; i++) {
      expect((await enter('family-code-for-tests')).status).toBe(200);
      expect((await admin('admin-code-for-tests')).status).toBe(200);
      expect((await post(yes({ studentRef: `child-many-${i}` }))).status).toBe(200);
    }
    const guesses = [];
    for (let i = 0; i < 12; i++) guesses.push((await enter(`guess-${i}`)).status);
    expect(guesses.slice(0, 8)).toEqual(Array(8).fill(401));
    expect(guesses.slice(8)).toEqual(Array(4).fill(429));
    // Once too many wrong codes have been tried, even the right one waits.
    expect((await enter('family-code-for-tests')).status).toBe(429);
  });
});
