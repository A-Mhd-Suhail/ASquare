import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { POST as teach } from '@/app/api/teach/route';
import { ACCESS_COOKIE, issueToken } from '@/lib/server/auth';
import { runtime } from '@/lib/server/runtime';
import { GET as readPermission, POST as givePermission, DELETE as withdrawPermission } from '@/app/api/consent/route';

/** The database address does not exist: what the live site sees when its free project is paused or deleted. */
beforeEach(() => {
  const settings = {
    AVT_STATE_STORE: 'supabase', NEXT_PUBLIC_SUPABASE_URL: 'https://unreachable.invalid', NEXT_PUBLIC_SUPABASE_ANON_KEY: 'anon', SUPABASE_SERVICE_ROLE_KEY: 'service',
    AI_PRIMARY_PROVIDER: 'groq', AI_BACKUP_PROVIDER: '', GROQ_API_KEY: 'gsk-test', GROQ_CHILD_APP_APPROVED: 'true', GROQ_CHILD_USE_REVIEW: 'unit test only, nothing sent',
    GROQ_ACCOUNT_HOLDER_ADULT: 'true', GROQ_FREE_TIER_ONLY: 'true', PRIVACY_APPROVED_PROVIDERS: 'groq', PAID_APPROVED_PROVIDERS: 'groq', ZERO_BILLING_MODE: 'true',
    APP_ACCESS_CODE: 'family-code', APP_SECRET: 'unit-test-secret-of-sufficient-length-1234', ADMIN_PASSCODE: '', ALLOW_ANONYMOUS_AI: '', TEACHING_MODE: '',
  };
  for (const [key, value] of Object.entries(settings)) vi.stubEnv(key, value);
  delete (globalThis as { __avtRuntime?: unknown }).__avtRuntime;
  vi.spyOn(console, 'error').mockImplementation(() => undefined);
});
afterEach(() => { vi.unstubAllEnvs(); vi.restoreAllMocks(); delete (globalThis as { __avtRuntime?: unknown }).__avtRuntime; });

const post = (url: string, body: unknown) => new Request(`http://localhost${url}`, { method: 'POST', headers: { origin: 'http://localhost', host: 'localhost', 'content-type': 'application/json', cookie: `${ACCESS_COOKIE}=${issueToken(runtime().config, 'access', 600)}` }, body: JSON.stringify(body) });

async function lesson(message: string) {
  const response = await teach(post('/api/teach', { studentRef: 'student-1234', sessionRef: 'session-1234', message, grade: 'c1', mode: 'lesson', language: 'en' }));
  const events = (await response.text()).trim().split('\n').map((line) => JSON.parse(line) as { type: string; source?: string; message?: string });
  return { status: response.status, events };
}

// The database client retries an unreachable address for a few seconds before giving up.
describe('when the database cannot be reached', { timeout: 60_000 }, () => {
  it('still teaches a built-in lesson', async () => {
    const { status, events } = await lesson('I have four apples. Two are green.');
    expect(status).toBe(200);
    expect(events.find((e) => e.type === 'meta')?.source).toBe('builtin');
    expect(events.some((e) => e.type === 'step')).toBe(true);
  });

  it('says plainly why the AI teacher cannot answer', async () => {
    const { status, events } = await lesson('why is the sky blue');
    expect(status).toBe(200);
    expect(events.find((e) => e.type === 'error')?.message).toMatch(/database/i);
    expect(events.at(-1)?.type).toBe('done');
  });

  it('says the same when the site has no database settings at all', async () => {
    vi.stubEnv('SUPABASE_SERVICE_ROLE_KEY', '');
    delete (globalThis as { __avtRuntime?: unknown }).__avtRuntime;
    const response = await readPermission(new Request('http://localhost/api/consent?studentRef=student-1234'));
    expect(response.status).toBe(503);
    expect((await lesson('I have four apples. Two are green.')).events.some((e) => e.type === 'step')).toBe(true);
  });

  it('answers the permission screen with the reason, not a bare crash', async () => {
    for (const response of [
      await readPermission(new Request('http://localhost/api/consent?studentRef=student-1234')),
      await givePermission(post('/api/consent', { studentRef: 'student-1234', purposes: ['teaching'], relationship: 'parent', adult: true, version: '2026-12-01' })),
      await withdrawPermission(new Request('http://localhost/api/consent?studentRef=student-1234', { method: 'DELETE', headers: { origin: 'http://localhost', host: 'localhost' } })),
    ]) {
      expect(response.status).toBe(503);
      expect(((await response.json()) as { error: string }).error).toMatch(/database/i);
    }
  });
});
