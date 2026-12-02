/**
 * Free-tier-only mode: Groq's free plan and nothing that charges. The approvals
 * about children stay exactly as they are; only the approval to be charged is
 * not needed, because the app then refuses everything that could be charged.
 */
import { afterEach, describe, expect, it, vi } from 'vitest';
import { createBackupProvider, createProvider, readConfig } from '@/lib/server/config';

const REVIEW = 'Terms and DPDP review by S. on 2027-01-12';
const free = {
  GROQ_FREE_TIER_ONLY: 'true', GROQ_ACCOUNT_HOLDER_ADULT: 'true', GROQ_API_KEY: 'gsk-test',
  GROQ_CHILD_APP_APPROVED: 'true', GROQ_CHILD_USE_REVIEW: REVIEW, PRIVACY_APPROVED_PROVIDERS: 'groq',
};
const off = (env: Record<string, string>) => { const c = readConfig(env); return [c.ai.provider, c.stt, c.tts]; };

afterEach(() => vi.unstubAllGlobals());

describe('what free-tier-only mode needs', () => {
  it('works without any approval to be charged', () => {
    const config = readConfig(free);
    expect(config.ai).toMatchObject({ provider: 'groq', model: 'openai/gpt-oss-120b', blocked: [] });
    expect(config.stt).toMatchObject({ provider: 'groq', model: 'whisper-large-v3-turbo' });
    expect(config.tts).toBeNull();
    expect(createBackupProvider(config)).toMatchObject({ model: 'openai/gpt-oss-20b' });
  });

  it.each(['GROQ_ACCOUNT_HOLDER_ADULT', 'GROQ_CHILD_APP_APPROVED', 'GROQ_CHILD_USE_REVIEW', 'PRIVACY_APPROVED_PROVIDERS', 'GROQ_API_KEY'])('stays off without %s', (name) => {
    expect(off({ ...free, [name]: '' })).toEqual([null, null, null]);
  });

  it('says the account holder must be 18 or older', () => {
    expect(readConfig({ ...free, GROQ_ACCOUNT_HOLDER_ADULT: 'false' }).ai.blocked.join(' ')).toContain('18 or older');
  });

  it('changes nothing when it is off: Groq still needs the approval to charge', () => {
    expect(off({ ...free, GROQ_FREE_TIER_ONLY: '' })).toEqual([null, null, null]);
  });
});

describe('what free-tier-only mode refuses, whatever else is approved', () => {
  const all = { PRIVACY_APPROVED_PROVIDERS: 'groq,gemini,anthropic,sarvam,azure', PAID_APPROVED_PROVIDERS: 'groq,gemini,anthropic,sarvam,azure' };

  it.each([
    ['another teacher', { AI_PRIMARY_PROVIDER: 'anthropic', ANTHROPIC_API_KEY: 'k', ANTHROPIC_ENABLED: 'true' }],
    ['an outside OpenAI compatible server, even at Groq', { AI_PRIMARY_PROVIDER: 'openai-compatible', AI_BASE_URL: 'https://api.groq.com/openai/v1', AI_MODEL: 'm', PRIVACY_APPROVED_PROVIDERS: 'api.groq.com', PAID_APPROVED_PROVIDERS: 'api.groq.com' }],
    ['a Groq address that is not Groq', { GROQ_BASE_URL: 'https://example.com/v1' }],
    ['a teaching model outside the allowed list', { GROQ_CHAT_MODEL: 'some/dearer-model' }],
  ])('%s', (_, settings) => {
    const config = readConfig({ ...free, ...all, ...settings });
    expect(config.ai.provider).toBeNull();
    expect(config.ai.blocked.join(' ')).toContain('Free-tier-only');
  });

  it('Gemini, unless its own approvals and the approval to be charged are all given', () => {
    const voice = { ...free, TTS_PROVIDER: 'gemini', GEMINI_API_KEY: 'g', GEMINI_CHILD_APP_APPROVED: 'true', GEMINI_CHILD_USE_PERMISSION: 'Google letter ref 123, 2027-02-01', PRIVACY_APPROVED_PROVIDERS: 'groq,gemini' };
    expect(readConfig({ ...voice, PAID_APPROVED_PROVIDERS: 'gemini' }).tts).toMatchObject({ provider: 'gemini' });
    // Groq stays the free teacher meanwhile.
    expect(readConfig({ ...voice, PAID_APPROVED_PROVIDERS: 'gemini' }).ai.provider).toBe('groq');
    for (const missing of ['GEMINI_API_KEY', 'GEMINI_CHILD_APP_APPROVED', 'GEMINI_CHILD_USE_PERMISSION', 'PAID_APPROVED_PROVIDERS']) {
      expect(readConfig({ ...voice, PAID_APPROVED_PROVIDERS: 'gemini', [missing]: '' }).tts, missing).toBeNull();
    }
    expect(readConfig({ ...voice, PAID_APPROVED_PROVIDERS: 'gemini', PRIVACY_APPROVED_PROVIDERS: 'groq' }).tts).toBeNull();
    expect(readConfig({ ...voice, PAID_APPROVED_PROVIDERS: 'gemini', GEMINI_TTS_VOICE: 'Nobody' }).tts).toBeNull();
    expect(readConfig({ ...voice, PAID_APPROVED_PROVIDERS: 'gemini', GEMINI_TTS_VOICE: 'Sulafat' }).tts).toMatchObject({ voice: 'Sulafat' });
  });

  it('a Claude backup', () => {
    const config = readConfig({ ...free, ...all, AI_BACKUP_ENABLED: 'true', ANTHROPIC_API_KEY: 'k', ANTHROPIC_ENABLED: 'true' });
    expect(config.backup.provider).toBeNull();
  });

  it('other speech services, Groq’s preview voice and unlisted models', () => {
    expect(readConfig({ ...free, ...all, STT_PROVIDER: 'sarvam', SARVAM_API_KEY: 'k' }).stt).toBeNull();
    expect(readConfig({ ...free, ...all, GROQ_TTS_ENABLED: 'true' }).tts).toBeNull();
    expect(readConfig({ ...free, GROQ_STT_MODEL: 'some/other' }).stt).toBeNull();
    expect(createBackupProvider(readConfig({ ...free, GROQ_FALLBACK_MODEL: 'some/dearer-model' }))).toBeNull();
  });

  it('limits above what the free plan allows', () => {
    const config = readConfig({ ...free, LIMIT_DAILY_REQUESTS: '100000', LIMIT_PER_MINUTE: '500', LIMIT_DAILY_STT_MINUTES: '9000', LIMIT_DAILY_USD: '1' });
    expect(config.limits).toMatchObject({ dailyRequests: 1000, perMinute: 30, dailySttMinutes: 480, dailyUsd: 1 });
  });

  it('asks Groq for its on-demand tier only, never a paid one', async () => {
    const bodies: Record<string, unknown>[] = [];
    vi.stubGlobal('fetch', async (_: unknown, init: RequestInit) => { bodies.push(JSON.parse(String(init.body))); return new Response('data: {"choices":[{"delta":{},"finish_reason":"stop"}]}\n\ndata: [DONE]\n\n'); });
    const config = readConfig(free);
    for (const provider of [createProvider(config)!, createBackupProvider(config)!]) {
      for await (const chunk of provider.stream({ system: 's', prompt: 'p', maxTokens: 10, signal: new AbortController().signal })) void chunk;
    }
    expect(bodies.map((b) => b.service_tier)).toEqual(['on_demand', 'on_demand']);
  });
});

describe('what the Parent area is told', () => {
  it('shows which steps are done, without any secret', () => {
    const { setup } = readConfig({ ...free, GROQ_CHILD_USE_REVIEW: '' }).groq;
    expect(setup).toEqual({ key: true, freeTierOnly: true, adult: true, childUse: false, privacy: true, spending: false });
    expect(JSON.stringify(setup)).not.toContain('gsk-test');
  });
});

describe('waiting for Groq', () => {
  it('gives up on a silent answer after 20 seconds, early enough for the second model', () => {
    expect(readConfig(free).ai.timeoutMs).toBe(20_000);
    expect(readConfig({ ...free, AI_TIMEOUT_MS: '30000' }).ai.timeoutMs).toBe(30_000);
  });
});
