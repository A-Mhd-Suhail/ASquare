/** What a parent is told, what the administrator sees, and that no key leaks. */
import { mkdtemp, rm } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { GET as view, POST as agree } from '@/app/api/consent/route';
import { GET as status } from '@/app/api/status/route';
import { ConsentStore } from '@/lib/server/consent';

let directory = '';
const CHILD = 'child-000001';
const env = {
  NODE_ENV: 'test', GROQ_API_KEY: 'gsk-secret-1', GROQ_CHILD_APP_APPROVED: 'true', GROQ_CHILD_USE_REVIEW: 'unit test only, nothing sent',
  OPENROUTER_API_KEY: 'sk-or-secret-2', GEMINI_API_KEY: '', PRIVACY_APPROVED_PROVIDERS: 'groq,openrouter', PAID_APPROVED_PROVIDERS: 'groq,openrouter',
  APP_ACCESS_CODE: '', ADMIN_PASSCODE: '', NEXT_PUBLIC_SUPABASE_URL: '', AI_PRIMARY_PROVIDER: '', AI_FALLBACK_CHAIN: '', GEMINI_CHILD_APP_APPROVED: '', GEMINI_CHILD_USE_PERMISSION: '',
};
function start(change: Record<string, string> = {}) {
  for (const [key, value] of Object.entries({ ...env, AVT_DATA_DIR: directory, ...change })) vi.stubEnv(key, value);
  delete (globalThis as { __avtRuntime?: unknown }).__avtRuntime;
}
beforeEach(async () => { directory = await mkdtemp(path.join(os.tmpdir(), 'avt-chain-')); });
afterEach(async () => { vi.unstubAllEnvs(); delete (globalThis as { __avtRuntime?: unknown }).__avtRuntime; await rm(directory, { recursive: true, force: true }); });

const notice = async () => (await view(new Request(`http://localhost/api/consent?studentRef=${CHILD}`))).json();
const post = (body: Record<string, unknown>) => agree(new Request('http://localhost/api/consent', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) }));

describe('the parent’s permission screen', () => {
  it('lists OpenRouter beside Groq, with its data note and terms, and leaves Gemini out while it is not approved', async () => {
    start();
    const { items } = await notice();
    const teaching = items.find((i: { purpose: string }) => i.purpose === 'teaching');
    expect(teaching.vendor).toBe('groq+openrouter');
    expect(teaching.provider).toBe('Groq and OpenRouter');
    expect(teaching.data).toMatch(/train/);
    expect(teaching.terms).toContain('https://openrouter.ai/terms');
    expect(JSON.stringify(items)).not.toMatch(/Gemini/);
  });

  it('lists Gemini only once its child-use record is in place', async () => {
    start({ GEMINI_API_KEY: 'g', GEMINI_CHILD_APP_APPROVED: 'true', GEMINI_CHILD_USE_PERMISSION: 'unit test record, nothing sent', PRIVACY_APPROVED_PROVIDERS: 'groq,openrouter,gemini', PAID_APPROVED_PROVIDERS: 'groq,openrouter,gemini' });
    expect((await notice()).items.find((i: { purpose: string }) => i.purpose === 'teaching').vendor).toBe('groq+openrouter+gemini');
  });

  it('saves the permission for each provider, and a child who agreed only to Groq is asked again once OpenRouter is on', async () => {
    start({ OPENROUTER_API_KEY: '' });
    expect((await post({ studentRef: CHILD, purposes: ['teaching'], relationship: 'parent', adult: true, version: (await notice()).version })).status).toBe(200);
    start();
    const store = new ConsentStore(directory);
    expect(await store.allows(CHILD, 'teaching', 'groq')).toBe(true);
    expect(await store.allows(CHILD, 'teaching', 'openrouter')).toBe(false);
    const after = await notice();
    expect(after.stale).toContain('teaching');
    expect(after.granted).not.toContain('teaching');
    await post({ studentRef: CHILD, purposes: ['teaching'], relationship: 'parent', adult: true, version: after.version });
    expect(await store.allows(CHILD, 'teaching', 'openrouter')).toBe(true);
    expect(await store.countFor('teaching')).toEqual({ groq: 1, openrouter: 1 });
  });
});

describe('the administrator’s view of the chain', () => {
  it('shows each provider in order, with its state, and never a key', async () => {
    start();
    const body = await (await status(new Request('http://localhost/api/status'))).text();
    expect(body).not.toMatch(/gsk-secret|sk-or-secret/);
    const { chain } = JSON.parse(body);
    expect(chain.order.map((r: { id: string }) => r.id)).toEqual(['groq', 'openrouter', 'gemini']);
    expect(chain.order.map((r: { state: string }) => r.state)).toEqual(['ready', 'ready', 'off']);
    expect(chain.order[2]).toMatchObject({ keyPresent: false, approved: false });
    expect(chain.order[1]).toMatchObject({ keyPresent: true, approved: true, model: 'google/gemma-4-31b-it:free' });
  });
});
