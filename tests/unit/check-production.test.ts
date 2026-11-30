/** The check run before putting the app on a server. */
import { describe, expect, it } from 'vitest';
import { checkSettings } from '../../scripts/check-production.mjs';

const long = 'x'.repeat(40);
const good = { APP_SECRET: long, APP_ACCESS_CODE: `${long}a`, ADMIN_PASSCODE: `${long}b`, AVT_DATA_DIR: '/data' };
const failures = (env: Record<string, string>) => checkSettings(env).filter((r: { level: string }) => r.level === 'fail').map((r: { message: string }) => r.message).join(' | ');

describe('production settings', () => {
  it('passes a server with strong codes and every outside service off', () => {
    expect(failures(good)).toBe('');
  });

  it.each([
    ['no signing secret', { APP_SECRET: '' }, 'APP_SECRET'],
    ['a short access code', { APP_ACCESS_CODE: '1234' }, 'APP_ACCESS_CODE'],
    ['no way to know a parent', { APP_ACCESS_CODE: '' }, 'APP_ACCESS_CODE'],
    ['a short administrator passcode', { ADMIN_PASSCODE: 'admin' }, 'ADMIN_PASSCODE'],
    ['the same code for family and administrator', { ADMIN_PASSCODE: `${long}a` }, 'differ'],
    ['the test teacher', { AI_PRIMARY_PROVIDER: 'mock' }, 'mock'],
    ['open access to the AI', { ALLOW_ANONYMOUS_AI: '1' }, 'ALLOW_ANONYMOUS_AI'],
    ['a provider address redirected to a test server', { GEMINI_BASE_URL: 'http://127.0.0.1:1' }, 'GEMINI_BASE_URL'],
    ['the Gemini switch without a written record', { GEMINI_CHILD_APP_APPROVED: 'true' }, 'GEMINI_CHILD_USE_PERMISSION'],
    ['usage records in a folder that is lost on restart', { AVT_DATA_DIR: '/tmp/avt' }, 'AVT_DATA_DIR'],
  ])('fails %s', (_, change, expected) => {
    expect(failures({ ...good, ...change })).toContain(expected);
  });

  it('accepts cloud sign-in in place of an access code', () => {
    expect(failures({ ...good, APP_ACCESS_CODE: '', NEXT_PUBLIC_SUPABASE_URL: 'https://x.supabase.co', NEXT_PUBLIC_SUPABASE_ANON_KEY: 'k' })).toBe('');
  });

  it('never repeats a secret in its messages', () => {
    const text = JSON.stringify(checkSettings({ ...good, APP_ACCESS_CODE: 'hunter2', GEMINI_API_KEY: 'AIzaSecretValue', GEMINI_BASE_URL: 'http://secret-host' }));
    expect(text).not.toMatch(/hunter2|AIzaSecretValue|secret-host/);
  });

  it('always says the app is not cleared for children', () => {
    expect(checkSettings(good).some((r: { level: string; message: string }) => r.level === 'note' && /not cleared for children/i.test(r.message))).toBe(true);
  });
});
