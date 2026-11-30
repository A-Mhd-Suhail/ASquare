import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { ACCESS_COOKIE, AttemptLimiter, codeMatches, issueToken, mayUsePaidServices, sameOrigin, verifyToken } from '@/lib/server/auth';
import { createProvider, readConfig } from '@/lib/server/config';
import { dayKey, FileLedgerStorage, MemoryLedgerStorage, UsageLedger, type ReserveInput } from '@/lib/server/ledger';

const price = { inputPerMTok: 4, outputPerMTok: 20, sttPerMinute: 0.006, ttsPerMChar: 15, known: true };
const ai = (student = 's1', session = 'x1'): ReserveInput => ({ kind: 'ai', studentRef: student, sessionRef: session, clientKey: 'ip' });

function ledger(limits: Partial<ReturnType<typeof readConfig>['limits']> = {}, now = () => new Date('2026-12-01T06:00:00Z'), storage = new MemoryLedgerStorage()) {
  return new UsageLedger(storage, { ...readConfig({}).limits, ...limits }, price, now);
}

describe('configuration', () => {
  it('has no AI provider without credentials and says what is missing', () => {
    const config = readConfig({});
    expect(config.ai.provider).toBeNull();
    expect(config.ai.missing).toEqual(['GEMINI_API_KEY']);
    expect(createProvider(config)).toBeNull();
  });
  it('prices Claude when it is chosen on purpose', () => {
    const config = readConfig({ AI_PRIMARY_PROVIDER: 'anthropic', ANTHROPIC_ENABLED: 'true', ANTHROPIC_API_KEY: 'k', PRIVACY_APPROVED_PROVIDERS: 'anthropic', PAID_APPROVED_PROVIDERS: 'anthropic' });
    expect(config.ai).toMatchObject({ provider: 'anthropic', model: 'claude-opus-5-5', effort: 'low' });
    expect(config.pricing).toMatchObject({ inputPerMTok: 4, outputPerMTok: 20, known: true });
    expect(createProvider(config)?.id).toBe('anthropic');
  });
  it('prices unknown models high until told otherwise', () => {
    const base = { AI_PROVIDER: 'openai-compatible', AI_BASE_URL: 'http://x', AI_MODEL: 'm', PRIVACY_APPROVED_PROVIDERS: 'x', PAID_APPROVED_PROVIDERS: 'x' };
    expect(readConfig(base).pricing).toMatchObject({ inputPerMTok: 10, known: false });
    expect(readConfig({ ...base, PRICE_INPUT_PER_MTOK: '1', PRICE_OUTPUT_PER_MTOK: '2' }).pricing).toMatchObject({ inputPerMTok: 1, known: true });
  });
  it('refuses the mock provider in production', () => {
    expect(readConfig({ NODE_ENV: 'production', AI_PROVIDER: 'mock' }).ai.provider).toBeNull();
    expect(readConfig({ NODE_ENV: 'production', AI_PROVIDER: 'mock', AVT_ALLOW_MOCK: '1' }).ai.provider).toBe('mock');
  });
  it('needs every voice setting before enabling server voice', () => {
    expect(readConfig({ STT_BASE_URL: 'u', STT_API_KEY: 'k' }).stt).toBeNull();
    expect(readConfig({ STT_BASE_URL: 'http://localhost:9', STT_API_KEY: 'k', STT_MODEL: 'm', PRIVACY_APPROVED_PROVIDERS: 'localhost' }).stt).not.toBeNull();
  });
});

describe('usage limits', () => {
  it.each([
    ['perMinute', { perMinute: 2 }, 'rate_limited'],
    ['dailyRequests', { dailyRequests: 2 }, 'budget_reached'],
    ['perStudentDaily', { perStudentDaily: 2 }, 'budget_reached'],
    ['perSessionRequests', { perSessionRequests: 2 }, 'budget_reached'],
  ])('enforces %s', async (_name, limits, code) => {
    const l = ledger(limits);
    expect((await l.reserve(ai())).ok).toBe(true);
    expect((await l.reserve(ai())).ok).toBe(true);
    expect(await l.reserve(ai())).toMatchObject({ ok: false, code });
  });

  it('counts money still in flight, so parallel requests cannot overshoot', async () => {
    // One request is estimated at $0.066.
    const l = ledger({ dailyUsd: 0.15, perMinute: 100 });
    const results = await Promise.all(Array.from({ length: 10 }, () => l.reserve(ai())));
    expect(results.filter((r) => r.ok)).toHaveLength(2);
  });

  it('enforces the monthly budget across days and resets daily counts at Indian midnight', async () => {
    let now = new Date('2026-12-01T18:00:00Z');
    const l = ledger({ monthlyUsd: 0.1, dailyUsd: 100, perStudentDaily: 1 }, () => now);
    const first = await l.reserve(ai());
    if (!first.ok) throw new Error('expected a reservation');
    await l.settle(first.reservation, { inputTokens: 10_000, outputTokens: 2_000, ok: true });
    now = new Date('2026-12-01T19:00:00Z');
    expect(dayKey(now)).toBe('2026-12-02');
    expect(await l.reserve(ai())).toMatchObject({ ok: false, code: 'budget_reached' });
    now = new Date('2027-01-01T06:00:00Z');
    expect((await l.reserve(ai())).ok).toBe(true);
  });

  it('limits voice minutes and characters', async () => {
    const l = ledger({ dailySttMinutes: 1, dailyTtsChars: 100 });
    const stt: ReserveInput = { ...ai(), kind: 'stt', sttSeconds: 40 };
    expect((await l.reserve(stt)).ok).toBe(true);
    expect((await l.reserve(stt)).ok).toBe(false);
    expect((await l.reserve({ ...ai(), kind: 'tts', ttsChars: 101 })).ok).toBe(false);
  });

  it('applies administrator overrides', async () => {
    const l = ledger();
    await l.setLimits({ perStudentDaily: 0 });
    expect((await l.reserve(ai())).ok).toBe(false);
    expect((await l.limits()).perStudentDaily).toBe(0);
  });

  it('persists to disk and refuses to silently reset a corrupt record', async () => {
    const dir = await mkdtemp(path.join(os.tmpdir(), 'avt-ledger-'));
    const l = new UsageLedger(new FileLedgerStorage(dir), readConfig({}).limits, price);
    await Promise.all(Array.from({ length: 20 }, () => l.recordBuiltin('s', 1)));
    const saved = JSON.parse(await readFile(path.join(dir, 'usage.json'), 'utf8'));
    expect(Object.values(saved.days as Record<string, { builtinRequests: number }>)[0].builtinRequests).toBe(20);
    await writeFile(path.join(dir, 'usage.json'), '{broken');
    await expect(l.reserve(ai())).rejects.toThrow('could not be read');
    await rm(dir, { recursive: true, force: true });
  });
});

describe('access control', () => {
  const config = readConfig({ APP_ACCESS_CODE: 'family-code', ADMIN_PASSCODE: 'admin-code', NODE_ENV: 'production' });
  const withCookie = (token: string) => new Request('http://localhost/api/teach', { headers: { cookie: `a=1; ${ACCESS_COOKIE}=${token}` } });

  it('accepts only signed, unexpired tokens of the right role', () => {
    const token = issueToken(config, 'access', 60, 1_000_000);
    expect(verifyToken(config, 'access', token, 1_000_000)).toBe(true);
    expect(verifyToken(config, 'access', token, 1_000_000 + 61_000)).toBe(false);
    expect(verifyToken(config, 'admin', token, 1_000_000)).toBe(false);
    expect(verifyToken(config, 'access', `9999999999.${token.split('.')[1]}`)).toBe(false);
    expect(verifyToken(readConfig({ APP_ACCESS_CODE: 'changed' }), 'access', token, 1_000_000)).toBe(false);
    expect(codeMatches(config, 'access', 'family-code')).toBe(true);
    expect(codeMatches(config, 'access', 'family-cod')).toBe(false);
    expect(codeMatches(readConfig({}), 'admin', '')).toBe(false);
  });

  it('requires the access cookie when a code is set', async () => {
    expect(await mayUsePaidServices(config, withCookie('nope'))).toBe(false);
    expect(await mayUsePaidServices(config, withCookie(issueToken(config, 'access', 60)))).toBe(true);
  });

  it('is closed by default in production', async () => {
    const request = new Request('http://localhost/');
    expect(await mayUsePaidServices(readConfig({ NODE_ENV: 'production' }), request)).toBe(false);
    expect(await mayUsePaidServices(readConfig({ NODE_ENV: 'production', ALLOW_ANONYMOUS_AI: '1' }), request)).toBe(true);
    expect(await mayUsePaidServices(readConfig({ NODE_ENV: 'development' }), request)).toBe(true);
    expect(await mayUsePaidServices(readConfig({ NODE_ENV: 'production', NEXT_PUBLIC_SUPABASE_URL: 'http://127.0.0.1:1', NEXT_PUBLIC_SUPABASE_ANON_KEY: 'k' }), request)).toBe(false);
  });

  it('blocks other origins', () => {
    const make = (headers: Record<string, string>) => new Request('http://app.test/api/teach', { method: 'POST', headers: { host: 'app.test', ...headers } });
    expect(sameOrigin(make({ origin: 'http://app.test' }))).toBe(true);
    expect(sameOrigin(make({ origin: 'http://evil.test' }))).toBe(false);
    expect(sameOrigin(make({ 'sec-fetch-site': 'cross-site' }))).toBe(false);
  });

  it('slows down code guessing', () => {
    const limiter = new AttemptLimiter(3, 1000);
    expect([0, 1, 2, 3].map((t) => limiter.allow('ip', t))).toEqual([true, true, true, false]);
    expect(limiter.allow('ip', 5000)).toBe(true);
  });
});
