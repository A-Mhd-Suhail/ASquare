/** Zero-billing mode: nothing that is not shown to be free can be used, and a used-up free allowance pauses safely. */
import { mkdtemp, rm } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createBackupProvider, readConfig } from '@/lib/server/config';
import { MemoryLedgerStorage, quotaResumeAt, UsageLedger } from '@/lib/server/ledger';
import { zeroBillingOn } from '@/lib/providers/policy';
import { FREE_TIER_ALLOWLIST, freeToUse, zeroBillingBlockers, zeroBillingStatus } from '@/lib/providers/zero-billing';

/** Everything Groq needs, with spending approved on paper: zero-billing mode must still hold. */
const GROQ = {
  AI_PRIMARY_PROVIDER: 'groq', GROQ_API_KEY: 'gsk-test', GROQ_FREE_TIER_ONLY: 'true', GROQ_ACCOUNT_HOLDER_ADULT: 'true', GROQ_CHILD_APP_APPROVED: 'true',
  GROQ_CHILD_USE_REVIEW: 'unit test review note', PRIVACY_APPROVED_PROVIDERS: 'groq,gemini,anthropic,sarvam,azure', PAID_APPROVED_PROVIDERS: 'groq,gemini,anthropic,sarvam,azure',
  ZERO_BILLING_MODE: 'true', STT_PROVIDER: '', TTS_PROVIDER: '', NEXT_PUBLIC_SUPABASE_URL: '', APP_ACCESS_CODE: '', AVT_DATA_DIR: '/tmp/avt-zb',
};
const config = (extra: Record<string, string> = {}) => readConfig({ ...GROQ, ...extra });

describe('the one switch', () => {
  it('is on by default on a live server, off in tests and development, and the setting wins', () => {
    expect(zeroBillingOn({ NODE_ENV: 'production' })).toBe(true);
    expect(zeroBillingOn({ NODE_ENV: 'test' })).toBe(false);
    expect(zeroBillingOn({})).toBe(false);
    expect(zeroBillingOn({ NODE_ENV: 'production', ZERO_BILLING_MODE: 'false' })).toBe(false);
    expect(zeroBillingOn({ NODE_ENV: 'test', ZERO_BILLING_MODE: 'true' })).toBe(true);
  });
  it('adds nothing when it is off, so the older approvals decide', () => {
    expect(zeroBillingBlockers('anthropic', 'chat', 'claude-opus-5-5', { ZERO_BILLING_MODE: 'false' })).toEqual([]);
  });
});

describe('the free-tier allowlist (unknown cost fails closed)', () => {
  const zero = { ZERO_BILLING_MODE: 'true' };
  it('lets the verified Groq models teach and listen', () => {
    expect(freeToUse('groq', 'chat', 'openai/gpt-oss-120b', zero)).toBe(true);
    expect(freeToUse('groq', 'chat', 'openai/gpt-oss-20b', zero)).toBe(true);
    expect(freeToUse('groq', 'stt', 'whisper-large-v3-turbo', zero)).toBe(true);
  });
  it('blocks a model whose price is not known, scenario 8', () => {
    expect(freeToUse('groq', 'chat', 'some/brand-new-model', zero)).toBe(false);
    expect(zeroBillingBlockers('groq', 'chat', 'some/brand-new-model', zero)[0]).toContain('not on the free-tier list');
  });
  it('blocks everything not shown to be free, even with every approval written down', () => {
    for (const [vendor, feature, model] of [['groq', 'tts', 'canopylabs/orpheus-v1-english'], ['groq', 'vision', 'some/other-vision-model'], ['gemini', 'stt', 'gemini-3.5-transcribe'], ['gemini', 'tts', 'gemini-3.8-flash-lite-tts'],
      ['anthropic', 'chat', 'claude-opus-5-5'], ['azure', 'stt', 'azure-speech-to-text'], ['azure', 'tts', 'azure-neural-voice']] as const) {
      expect(freeToUse(vendor, feature, model, zero), `${vendor} ${feature}`).toBe(false);
    }
  });
  it('allows the one photo reader Groq lists with free limits, and only that one', () => {
    expect(freeToUse('groq', 'vision', 'qwen/qwen3.8-27b', zero)).toBe(true);
    expect(freeToUse('groq', 'vision', 'meta-models/muse-spark-open', zero)).toBe(false);
  });
  it('treats promotional credits as spending unless allowed on purpose', () => {
    expect(freeToUse('sarvam', 'stt', 'saaras:v4', zero)).toBe(false);
    expect(freeToUse('sarvam', 'stt', 'saaras:v4', { ...zero, ALLOW_PROMOTIONAL_CREDITS: 'true' })).toBe(false); // model list is empty: still not verified
  });
  it('allows a server on your own network and blocks one outside it, scenario 11', () => {
    expect(freeToUse('openai-compatible', 'chat', 'local', zero, 'http://192.168.1.5:11434/v1')).toBe(true);
    expect(freeToUse('openai-compatible', 'chat', 'x', zero, 'https://api.unknown-vendor.example/v1')).toBe(false);
  });
  it('allows only Gemini models whose free tier is listed', () => {
    expect(freeToUse('gemini', 'chat', 'gemini-3.1-flash-lite', zero)).toBe(true);
    expect(freeToUse('gemini', 'chat', 'gemini-3.8-pro', zero)).toBe(false);
  });
  it('lists a source and a check date for every entry', () => {
    for (const e of FREE_TIER_ALLOWLIST) { expect(e.source, `${e.vendor} ${e.feature}`).toMatch(/^https:\/\//); expect(e.verified).toMatch(/^2026-/); }
  });
});

describe('what the configuration will route to', () => {
  it('uses Groq chat and listening on the verified models', () => {
    const c = config({ STT_PROVIDER: 'groq' });
    expect(c.zeroBilling).toBe(true);
    expect(c.ai.provider).toBe('groq');
    expect(c.stt?.provider).toBe('groq');
  });
  it('refuses a teaching or listening model that is not on the list', () => {
    expect(config({ GROQ_CHAT_MODEL: 'some/unlisted-model' }).ai.provider).toBeNull();
    expect(config({ STT_PROVIDER: 'groq', GROQ_STT_MODEL: 'some/unlisted-stt' }).stt).toBeNull();
  });
  it('switches off paid speech, Gemini speech and Azure', () => {
    expect(config({ TTS_PROVIDER: 'groq', GROQ_TTS_ENABLED: 'true' }).tts).toBeNull();
    expect(config({ STT_PROVIDER: 'gemini', GEMINI_API_KEY: 'g', GEMINI_CHILD_APP_APPROVED: 'true', GEMINI_CHILD_USE_PERMISSION: 'Google letter 123 dated 2027-02-01' }).stt).toBeNull();
    expect(config({ STT_PROVIDER: 'azure', AZURE_SPEECH_KEY: 'a', AZURE_SPEECH_ENDPOINT: 'https://x.example', AZURE_SPEECH_ENABLED: 'true' }).stt).toBeNull();
  });
  it('reads photos only when switched on, with the listed model', () => {
    expect(config().vision).toBeNull();
    expect(config({ GROQ_VISION_ENABLED: 'true' }).vision?.model).toBe('qwen/qwen3.8-27b');
    expect(config({ GROQ_VISION_ENABLED: 'true', GROQ_VISION_MODEL: 'some/other-vision-model' }).vision).toBeNull();
  });
  it('never switches to a paid backup, scenario 2 and 12: Claude stays off with every switch on', () => {
    const c = config({ AI_BACKUP_ENABLED: 'true', ANTHROPIC_API_KEY: 'k', ANTHROPIC_ENABLED: 'true' });
    expect(c.backup.provider).toBeNull();
    expect(c.backup.missing.join(' ')).toContain('not shown to be free');
  });
  it('only falls back to another model that is itself on the list', () => {
    expect(createBackupProvider(config())?.model).toBe('openai/gpt-oss-20b');
    expect(createBackupProvider(config({ GROQ_FALLBACK_MODEL: 'some/paid-model' }))).toBeNull();
  });
  it('keeps a Gemini model off when its standby is not free, and blocks Gemini as the main teacher without the child-use records', () => {
    const gemini = { AI_PRIMARY_PROVIDER: 'gemini', GEMINI_API_KEY: 'g', GEMINI_CHILD_APP_APPROVED: 'true', GEMINI_CHILD_USE_PERMISSION: 'Google letter 123 dated 2027-02-01' };
    expect(config({ ...gemini, GEMINI_TEACHING_FALLBACK_MODEL: 'gemini-3.8-pro' }).ai.blocked.join(' ')).toContain('gemini-3.8-pro');
    expect(config({ ...gemini, GEMINI_FREE_PLAN: 'true' }).ai.provider).toBeNull();
  });
  it('lets a mock teacher and a private server through, since neither can cost anything', () => {
    expect(readConfig({ ...GROQ, AI_PRIMARY_PROVIDER: 'mock', AVT_ALLOW_MOCK: '1' }).ai.provider).toBe('mock');
  });
  it('makes the Admin report say plainly that billing is not verified, and lists blocked services', () => {
    const status = zeroBillingStatus(config());
    expect(status.billing).toBe('unverified');
    expect(status.services.find((s) => s.service.startsWith('groq · Teaching'))?.status).toBe('In use');
    expect(status.services.find((s) => s.service.startsWith('anthropic'))?.status).toContain('Blocked');
    expect(status.platform.map((p) => p.name).join()).toMatch(/Supabase.*Vercel/);
  });
});

describe('pausing and resuming', () => {
  const now = new Date('2026-12-02T10:00:00Z');
  it('rests Gemini and Groq until midnight Pacific, OpenRouter until midnight UTC, and anyone else for an hour, scenarios 1, 3 and 10', () => {
    expect(quotaResumeAt('gemini', undefined, now).toISOString()).toBe('2026-12-03T08:00:00.000Z');
    expect(quotaResumeAt('groq', undefined, now).toISOString()).toBe('2026-12-03T08:00:00.000Z');
    expect(quotaResumeAt('openrouter', undefined, now).toISOString()).toBe('2026-12-03T00:00:00.000Z');
    expect(quotaResumeAt('openrouter', 3_600_000, now).getTime() - now.getTime()).toBe(3_600_000);
    expect(quotaResumeAt('someone-else', undefined, now).getTime() - now.getTime()).toBe(3_600_000);
    expect(quotaResumeAt('groq', 120_000, now).getTime() - now.getTime()).toBe(120_000);
    expect(quotaResumeAt('groq', 1_000, now).getTime() - now.getTime()).toBe(60_000);
    expect(quotaResumeAt('groq', 9 * 86_400_000, now).getTime() - now.getTime()).toBe(86_400_000);
  });
  it('tells a child, in plain words, that the lesson is saved and the teacher will be back', async () => {
    const { teach } = await import('@/lib/teaching/engine');
    const source = readFileSync('src/lib/teaching/engine.ts', 'utf8');
    expect(source).toContain('free usage limit has been reached');
    expect(source).toContain('Your lesson is saved');
    expect(typeof teach).toBe('function');
  });
});

describe('simultaneous students, scenario 9', () => {
  it('cannot be let in beyond the daily limit however many ask at once', async () => {
    const limits = { dailyRequests: 5, perStudentDaily: 99, perSessionRequests: 99, perMinute: 99, dailyUsd: 100, monthlyUsd: 100, dailySttMinutes: 60, dailyTtsChars: 1e6 };
    const price = { inputPerMTok: 0, outputPerMTok: 0, sttPerMinute: 0, ttsPerMChar: 0, known: true };
    const ledger = new UsageLedger(new MemoryLedgerStorage(), limits, price);
    const verdicts = await Promise.all(Array.from({ length: 12 }, (_, i) => ledger.reserve({ kind: 'ai', studentRef: `student-0000000${i % 10}`, sessionRef: `session-0000000${i}`, clientKey: `c${i}` })));
    expect(verdicts.filter((v) => v.ok)).toHaveLength(5);
    expect(verdicts.filter((v) => !v.ok)).toHaveLength(7);
  });
});

describe('no hidden background work, scenario 12', () => {
  const files = (dir: string): string[] => readdirSync(dir).flatMap((n) => { const f = path.join(dir, n); return statSync(f).isDirectory() ? files(f) : /\.(ts|tsx)$/.test(f) ? [f] : []; });
  it('has no timers or scheduled jobs on the server that could call a provider', () => {
    const server = [...files('src/lib/server'), ...files('src/app/api')];
    for (const file of server) expect(readFileSync(file, 'utf8'), file).not.toMatch(/setInterval\(|node-cron|\bcron\b/);
  });
  it('has no scheduled jobs configured for the host', () => {
    // The only host setting is where the server runs (beside the database). Nothing is scheduled.
    expect(Object.keys(JSON.parse(readFileSync('vercel.json', 'utf8')))).toEqual(['regions']);
  });
});

describe('uploads pause when stored books reach their ceiling, scenario 4', () => {
  let directory: string;
  beforeEach(async () => { directory = await mkdtemp(path.join(os.tmpdir(), 'avt-zb-')); });
  afterEach(async () => { vi.unstubAllEnvs(); delete (globalThis as { __avtRuntime?: unknown }).__avtRuntime; await rm(directory, { recursive: true, force: true }); });

  it('refuses a new book with a clear message, and counts what is stored', async () => {
    for (const [k, v] of Object.entries({ NODE_ENV: 'test', AVT_DATA_DIR: directory, MATERIALS_MAX_TOTAL_MB: '1', APP_ACCESS_CODE: '', NEXT_PUBLIC_SUPABASE_URL: '' })) vi.stubEnv(k, v);
    delete (globalThis as { __avtRuntime?: unknown }).__avtRuntime;
    const { POST } = await import('@/app/api/materials/route');
    const form = new FormData();
    form.set('file', new Blob([Buffer.concat([Buffer.from('%PDF-1.4\n'), Buffer.alloc(5 * 1024 * 1024)])], { type: 'application/pdf' }), 'big.pdf');
    form.set('studentRef', 'student-zerobill-0001');
    const response = await POST(new Request('http://localhost/api/materials', { method: 'POST', body: form, headers: { origin: 'http://localhost', host: 'localhost' } }));
    expect(response.status).toBe(507);
    expect(await response.json()).toMatchObject({ code: 'storage_full', error: expect.stringContaining('full for now') });
  });
});
