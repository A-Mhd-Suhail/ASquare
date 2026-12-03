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

  it.each([
    ['a Groq child-use switch without a review', { GROQ_CHILD_APP_APPROVED: 'true', GROQ_CHILD_USE_REVIEW: 'short' }, 'GROQ_CHILD_USE_REVIEW'],
    ['a Groq child-use switch with no review at all', { GROQ_CHILD_APP_APPROVED: 'true' }, 'GROQ_CHILD_USE_REVIEW'],
    ['a provider address redirected for Groq', { GROQ_BASE_URL: 'http://127.0.0.1:1' }, 'GROQ_BASE_URL'],
    ['a daily spending limit that is not a number', { LIMIT_DAILY_USD: 'lots' }, 'LIMIT_DAILY_USD'],
    ['a negative monthly limit', { LIMIT_MONTHLY_USD: '-5' }, 'LIMIT_MONTHLY_USD'],
    ['an infinite per-minute limit', { LIMIT_PER_MINUTE: 'Infinity' }, 'LIMIT_PER_MINUTE'],
    ['a bad token cap', { GROQ_MAX_COMPLETION_TOKENS: 'many' }, 'GROQ_MAX_COMPLETION_TOKENS'],
    ['an unknown primary AI provider', { AI_PRIMARY_PROVIDER: 'nonsense' }, 'AI_PRIMARY_PROVIDER'],
    ['an unknown speech to text provider', { STT_PROVIDER: 'whisper' }, 'STT_PROVIDER'],
    ['an unknown text to speech provider', { TTS_PROVIDER: 'polly' }, 'TTS_PROVIDER'],
  ])('fails %s', (_, change, expected) => {
    expect(failures({ ...good, ...change })).toContain(expected);
  });

  it('accepts a Groq child-use review, zero limits and known providers', () => {
    expect(failures({
      ...good, GROQ_CHILD_APP_APPROVED: 'true', GROQ_CHILD_USE_REVIEW: 'local test review only', LIMIT_DAILY_USD: '0', LIMIT_PER_MINUTE: '12.5',
      AI_PRIMARY_PROVIDER: 'groq', STT_PROVIDER: 'groq', TTS_PROVIDER: 'none',
    })).toBe('');
  });

  it('warns that Groq speech is a preview, English only, when it is switched on', () => {
    const warnings = checkSettings({ ...good, GROQ_TTS_ENABLED: 'true' }).filter((r: { level: string }) => r.level === 'warn').map((r: { message: string }) => r.message);
    expect(warnings.some((m: string) => /preview/i.test(m) && /English/.test(m))).toBe(true);
    expect(failures({ ...good, GROQ_TTS_ENABLED: 'true' })).toBe('');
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

describe('records on a host with no durable disk', () => {
  const base = { APP_SECRET: 'x'.repeat(40), APP_ACCESS_CODE: 'a-long-access-code', ADMIN_PASSCODE: 'another-long-passcode' };
  const store = (env: Record<string, string>) => checkSettings({ ...base, ...env }).find((r) => r.message.includes('kept in Supabase'));
  it('needs all three Supabase values when records are kept in the database', () => {
    expect(store({ AVT_STATE_STORE: 'supabase' })?.level).toBe('fail');
    expect(store({ VERCEL: '1' })?.level).toBe('fail');
    expect(store({ VERCEL: '1', NEXT_PUBLIC_SUPABASE_URL: 'https://a.supabase.co', NEXT_PUBLIC_SUPABASE_ANON_KEY: 'k', SUPABASE_SERVICE_ROLE_KEY: 's' })?.level).toBe('pass');
  });
  it('does not ask for a data folder then', () => {
    expect(checkSettings({ ...base, VERCEL: '1' }).some((r) => r.message.includes('AVT_DATA_DIR'))).toBe(false);
  });
});
