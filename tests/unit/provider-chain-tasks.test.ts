/** Tests and marking use the same chain: a used-up Groq hands over to OpenRouter, with the parent's permission, and is then skipped. */
import { mkdtemp, rm } from 'node:fs/promises';
import { createServer, type Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import os from 'node:os';
import path from 'node:path';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { ConsentStore } from '@/lib/server/consent';
import { runTask } from '@/lib/server/ai-task';

let server: Server;
let base = '';
let directory = '';
let seen: string[] = [];
let groqReply: () => { status: number; body: string; headers?: Record<string, string> } = () => ({ status: 200, body: '' });

const stream = (text: string) => `data: ${JSON.stringify({ choices: [{ delta: { content: text }, finish_reason: 'stop' }], usage: { prompt_tokens: 5, completion_tokens: 2 } })}\n\ndata: [DONE]\n\n`;

beforeAll(async () => {
  server = createServer((req, res) => {
    seen.push(`${req.url}|${req.headers.authorization}`);
    req.resume();
    req.on('end', () => {
      const groq = req.url!.startsWith('/groq');
      const { status, body, headers } = groq ? groqReply() : { status: 200, body: stream('Marked by OpenRouter.'), headers: {} };
      res.writeHead(status, { 'content-type': status === 200 ? 'text/event-stream' : 'application/json', ...headers });
      res.end(body);
    });
  });
  await new Promise<void>((r) => server.listen(0, '127.0.0.1', r));
  base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
});
afterAll(() => { server.closeAllConnections(); server.close(); });

const CHILD = 'child-000001';
function start(env: Record<string, string> = {}) {
  const settings = {
    NODE_ENV: 'test', GROQ_API_KEY: 'gsk-test', GROQ_BASE_URL: `${base}/groq`, GROQ_CHILD_APP_APPROVED: 'true', GROQ_CHILD_USE_REVIEW: 'unit test only, nothing sent',
    OPENROUTER_API_KEY: 'sk-or-test', OPENROUTER_BASE_URL: `${base}/openrouter`, GEMINI_API_KEY: '', AI_PRIMARY_PROVIDER: '', AI_FALLBACK_CHAIN: '',
    PRIVACY_APPROVED_PROVIDERS: 'groq,openrouter', PAID_APPROVED_PROVIDERS: 'groq,openrouter', AVT_DATA_DIR: directory,
    APP_ACCESS_CODE: '', ADMIN_PASSCODE: '', NEXT_PUBLIC_SUPABASE_URL: '', ...env,
  };
  for (const [key, value] of Object.entries(settings)) vi.stubEnv(key, value);
  delete (globalThis as { __avtRuntime?: unknown }).__avtRuntime;
}
const agree = (vendors: string) => new ConsentStore(directory).grant({ studentRef: CHILD, purposes: { tests: vendors }, relationship: 'parent', method: 'local-development' });
const task = () => runTask(new Request('http://localhost/api/tests/mark', { method: 'POST' }), { purposes: ['tests'], studentRef: CHILD, sessionRef: 'session-12345678', system: 'Mark it.', prompt: '2+2=4', maxTokens: 200 });

beforeEach(async () => {
  seen = [];
  directory = await mkdtemp(path.join(os.tmpdir(), 'avt-task-'));
  vi.spyOn(console, 'error').mockImplementation(() => undefined);
  groqReply = () => ({ status: 429, body: JSON.stringify({ error: { message: 'Rate limit reached for model on tokens per day (TPD): Limit 200000' } }) });
});
afterEach(async () => { vi.unstubAllEnvs(); vi.restoreAllMocks(); delete (globalThis as { __avtRuntime?: unknown }).__avtRuntime; await rm(directory, { recursive: true, force: true }); });

describe('tests and marking', () => {
  it('hand over to OpenRouter after a used-up Groq day, then skip Groq on the next request', async () => {
    start();
    await agree('groq+openrouter');
    expect(await task()).toMatchObject({ ok: true, text: 'Marked by OpenRouter.', model: 'google/gemma-4-31b-it:free' });
    expect(seen).toEqual(['/groq/chat/completions|Bearer gsk-test', '/openrouter/chat/completions|Bearer sk-or-test']);
    seen = [];
    expect(await task()).toMatchObject({ ok: true });
    expect(seen).toEqual(['/openrouter/chat/completions|Bearer sk-or-test']);
  });

  it('never sends to OpenRouter without the parent’s permission for it', async () => {
    start();
    await agree('groq');
    const result = await task();
    expect(result).toMatchObject({ ok: false, code: 'quota_exhausted' });
    expect(seen.some((s) => s.includes('/openrouter'))).toBe(false);
  });

  it('does not switch on a refused key', async () => {
    start();
    await agree('groq+openrouter');
    groqReply = () => ({ status: 401, body: '{"error":{"message":"bad key"}}' });
    expect(await task()).toMatchObject({ ok: false, code: 'ai_setup' });
    expect(seen).toHaveLength(1);
  });

  it('says the free limit is reached only when every provider is used up', async () => {
    start();
    await agree('groq+openrouter');
    start({ OPENROUTER_BASE_URL: `${base}/groq` });
    expect(await task()).toMatchObject({ ok: false, code: 'quota_exhausted' });
    seen = [];
    expect(await task()).toMatchObject({ ok: false, code: 'quota_exhausted' });
    expect(seen).toEqual([]);
  });
});
