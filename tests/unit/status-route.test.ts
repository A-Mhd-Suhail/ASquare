import { afterEach, describe, expect, it, vi } from 'vitest';
import { GET } from '@/app/api/status/route';

async function status(env: Record<string, string>) {
  const settings = { APP_ACCESS_CODE: '', ADMIN_PASSCODE: '', ALLOW_ANONYMOUS_AI: '', NEXT_PUBLIC_SUPABASE_URL: '', AVT_DATA_DIR: 'test-results/data-status', ...env };
  for (const [key, value] of Object.entries(settings)) vi.stubEnv(key, value);
  delete (globalThis as { __avtRuntime?: unknown }).__avtRuntime;
  return (await GET(new Request('http://localhost/api/status'))).text();
}
afterEach(() => vi.unstubAllEnvs());

describe('what the status reply reveals', () => {
  const env = { AI_PRIMARY_PROVIDER: 'openai-compatible', AI_BASE_URL: 'http://10.1.2.3:8000/v1', AI_MODEL: 'm', STT_PROVIDER: 'openai-compatible', STT_BASE_URL: 'http://speech.internal/v1', STT_API_KEY: 'secret-key', STT_MODEL: 'w' };

  it('tells someone allowed to use the AI why a service is off', async () => {
    const body = await status({ ...env, ALLOW_ANONYMOUS_AI: '1' });
    expect(body).toContain('10.1.2.3');
    expect(body).not.toContain('secret-key');
  });

  it('does not tell a locked-out visitor the names of private servers', async () => {
    const body = await status({ ...env, APP_ACCESS_CODE: 'family-code' });
    for (const hidden of ['10.1.2.3', 'speech.internal', 'secret-key']) expect(body).not.toContain(hidden);
    expect(JSON.parse(body).ai.blocked).toEqual(['Unlock the AI teacher or sign in as administrator to see what is needed.']);
  });
});
