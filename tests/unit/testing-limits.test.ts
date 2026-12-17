import { describe, expect, it, vi } from 'vitest';
import { GroqProvider } from '@/lib/ai/groq';
import { MemoryLedgerStorage, UsageLedger } from '@/lib/server/ledger';
import { readConfig } from '@/lib/server/config';

describe('usage limits while the app is being tested', () => {
  it('gives each student a large allowance for testing', () => {
    const { limits } = readConfig({ NODE_ENV: 'test' });
    expect(limits).toMatchObject({ perStudentDaily: 2_363, perSessionRequests: 1_575, dailySttMinutes: 1_800, dailyTtsChars: 7_875_000 });
  });

  it('opens the shared limits as far as the free plan allows', () => {
    const { limits } = readConfig({ NODE_ENV: 'test', GROQ_FREE_TIER_ONLY: 'true' });
    expect(limits).toMatchObject({ dailyRequests: 3_750, perMinute: 0, dailyUsd: 1, monthlyUsd: 15 });
  });
});

describe('no per-minute limit of our own', () => {
  it('lets a child ask many times in one minute, and ignores a saved per-minute number', async () => {
    const { limits, pricing } = readConfig({ NODE_ENV: 'test' });
    const ledger = new UsageLedger(new MemoryLedgerStorage(), limits, pricing);
    await ledger.setLimits({ perMinute: 2 });
    for (let i = 0; i < 40; i += 1) {
      const verdict = await ledger.reserve({ kind: 'ai', studentRef: 'student-aaaaaaaa', sessionRef: 'session-12345678', clientKey: 'same-device' });
      expect(verdict.ok).toBe(true);
    }
  });
});

describe('what is left of the allowance', () => {
  const limits = readConfig({ NODE_ENV: 'test' }).limits;
  const pricing = readConfig({ NODE_ENV: 'test' }).pricing;

  it('counts one student apart from everyone', async () => {
    const ledger = new UsageLedger(new MemoryLedgerStorage(), limits, pricing);
    for (const studentRef of ['student-aaaaaaaa', 'student-aaaaaaaa', 'student-bbbbbbbb']) await ledger.reserve({ kind: 'ai', studentRef, sessionRef: 'session-12345678', clientKey: studentRef });
    expect(await ledger.studentToday('student-aaaaaaaa')).toEqual({ used: 2, limit: 2_363, perLesson: 1_575, everyoneUsed: 3, everyoneLimit: limits.dailyRequests });
  });

  it('keeps what Groq says is left, as Groq said it', async () => {
    const headers = { 'x-ratelimit-limit-requests': '100', 'x-ratelimit-remaining-requests': '94', 'x-ratelimit-limit-tokens': '8000', 'x-ratelimit-remaining-tokens': '1238' };
    vi.stubGlobal('fetch', async () => new Response('data: {"choices":[{"delta":{"content":"hi"},"finish_reason":"stop"}]}\n\n', { headers }));
    const provider = new GroqProvider('openai/gpt-oss-120b', { apiKey: 'gsk-test', baseURL: 'https://groq.test', reasoningEffort: 'low', maxCompletionTokens: 100 });
    for await (const chunk of provider.stream({ system: 's', prompt: 'p', maxTokens: 10, signal: new AbortController().signal })) void chunk;
    vi.unstubAllGlobals();
    const ledger = new UsageLedger(new MemoryLedgerStorage(), limits, pricing);
    await ledger.recordAllowance(provider.model, provider.allowance!);
    expect((await ledger.report()).allowances['openai/gpt-oss-120b']).toMatchObject({ requestsPerDay: 100, requestsLeft: 94, tokensPerMinute: 8000, tokensLeft: 1238 });
  });
});
