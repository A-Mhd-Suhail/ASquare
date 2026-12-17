/** Groq, then OpenRouter, then Gemini: the next one answers when the one before cannot, and a used-up one is skipped until it resets. */
import { afterEach, describe, expect, it, vi } from 'vitest';
import { AIError, type AIProvider, type ProviderId } from '@/lib/ai/types';
import { createChain, readConfig, type AppConfig } from '@/lib/server/config';
import { MemoryLedgerStorage, UsageLedger } from '@/lib/server/ledger';
import { teach, type EngineDeps } from '@/lib/teaching/engine';
import { TeachRequestSchema, type TeachEvent } from '@/lib/teaching/protocol';
import { ReplyCache } from '@/lib/teaching/replies';

afterEach(() => vi.restoreAllMocks());

const all = {
  NODE_ENV: 'test' as const,
  GROQ_API_KEY: 'gsk-test', GROQ_CHILD_APP_APPROVED: 'true', GROQ_CHILD_USE_REVIEW: 'unit test only, nothing sent',
  OPENROUTER_API_KEY: 'sk-or-test', GEMINI_API_KEY: 'g-test', GEMINI_CHILD_APP_APPROVED: 'true', GEMINI_CHILD_USE_PERMISSION: 'unit test record, nothing sent',
  PRIVACY_APPROVED_PROVIDERS: 'groq openrouter gemini', PAID_APPROVED_PROVIDERS: 'groq openrouter gemini',
};

describe('the order and what each provider needs', () => {
  it('goes openrouter, then gemini, unless AI_FALLBACK_CHAIN says otherwise', () => {
    expect(readConfig(all).chain).toEqual(['openrouter', 'gemini']);
    expect(readConfig({ ...all, AI_FALLBACK_CHAIN: 'gemini, openrouter' }).chain).toEqual(['gemini', 'openrouter']);
    const odd = readConfig({ ...all, AI_FALLBACK_CHAIN: 'openrouter,openrouter,claude' });
    expect(odd.chain).toEqual(['openrouter']);
    expect(odd.chainIgnored).toEqual(['claude']);
  });

  it('builds the chain in that order, each with its own second model of the same service', () => {
    const links = createChain(readConfig(all));
    expect(links.map((l) => [l.id, l.provider.id, l.provider.model, l.backup?.model])).toEqual([
      ['openrouter', 'openrouter', 'google/gemma-4-31b-it:free', 'google/gemma-4-26b-a4b-it:free'],
      ['gemini', 'gemini', 'gemini-3.1-flash-lite', 'gemini-3.5-flash-lite'],
    ]);
    expect(createChain(readConfig({ ...all, AI_FALLBACK_CHAIN: 'gemini,openrouter' })).map((l) => l.id)).toEqual(['gemini', 'openrouter']);
  });

  it.each([
    ['its key', { OPENROUTER_API_KEY: '' }],
    ['the privacy approval', { PRIVACY_APPROVED_PROVIDERS: 'groq gemini' }],
    ['the spending approval', { PAID_APPROVED_PROVIDERS: 'groq gemini' }],
  ])('leaves OpenRouter out without %s', (_, change) => {
    expect(createChain(readConfig({ ...all, ...change })).map((l) => l.id)).toEqual(['gemini']);
  });

  it('keeps Gemini off without the child-use switch and the written record, whatever else is set', () => {
    for (const change of [{ GEMINI_CHILD_APP_APPROVED: '' }, { GEMINI_CHILD_USE_PERMISSION: '' }, { GEMINI_CHILD_USE_PERMISSION: 'yes' }, { GEMINI_API_KEY: '' }]) {
      const config = readConfig({ ...all, ...change });
      expect(createChain(config).map((l) => l.id)).toEqual(['openrouter']);
    }
    const off = readConfig({ ...all, GEMINI_CHILD_APP_APPROVED: '' });
    expect(off.teachers.gemini.blocked.join(' ')).toMatch(/under-18/);
  });

  it('does not list the main provider again, and never adds a provider that was not named', () => {
    expect(createChain(readConfig({ ...all, AI_FALLBACK_CHAIN: 'groq,openrouter' })).map((l) => l.id)).toEqual(['openrouter']);
    expect(createChain(readConfig({ ...all, AI_FALLBACK_CHAIN: 'none' }))).toEqual([]);
  });

  it('with zero billing on, allows only OpenRouter models ending in :free, and needs no spending approval for them', () => {
    const zero = { ...all, ZERO_BILLING_MODE: 'true', GROQ_ACCOUNT_HOLDER_ADULT: 'true', PAID_APPROVED_PROVIDERS: '' };
    expect(readConfig(zero).teachers.openrouter.provider).toBe('openrouter');
    const paid = readConfig({ ...zero, OPENROUTER_MODEL: 'openai/gpt-4o' });
    expect(paid.teachers.openrouter.provider).toBeNull();
    expect(paid.teachers.openrouter.blocked.join(' ')).toContain(':free');
    expect(createChain(paid).map((l) => l.id)).not.toContain('openrouter');
    // Its second model is held to the same rule.
    const standby = readConfig({ ...zero, OPENROUTER_FALLBACK_MODEL: 'anthropic/claude-sonnet-5' });
    expect(standby.teachers.openrouter.provider).toBeNull();
    expect(readConfig({ ...zero, OPENROUTER_FALLBACK_MODEL: 'none' }).teachers.openrouter.provider).toBe('openrouter');
  });

  it('keeps free models at no cost, so the money limit is not used on a fallback', async () => {
    const config = readConfig(all);
    const ledger = new UsageLedger(new MemoryLedgerStorage(), config.limits, config.pricing);
    const verdict = await ledger.reserve({ kind: 'ai', studentRef: 'student-12345678', sessionRef: 'session-12345678', clientKey: 'k' });
    if (!verdict.ok) throw new Error('refused');
    expect(await ledger.settle(verdict.reservation, { model: 'google/gemma-4-31b-it:free', inputTokens: 3000, outputTokens: 900, ok: true })).toBe(0);
    expect(await ledger.settle({ ...verdict.reservation, id: 99 }, { model: 'gemini-3.1-flash-lite', inputTokens: 1_000_000, outputTokens: 0, ok: true })).toBeCloseTo(1.5);
  });
});

const lesson = '{"say":"Ice melts when it gets warm.","actions":[]}\n';
const failing = (kind: ConstructorParameters<typeof AIError>[0], retryAfterMs?: number) => () => { throw new AIError(kind, 'test failure', { retryAfterMs }); };

function fake(id: ProviderId, model: string, act: () => string, calls: string[]): AIProvider {
  return { id, model, async *stream() { calls.push(model); yield { type: 'text', text: act() }; } };
}

/** One question, asked with a stand-in for each provider. */
function setup(behaviour: Record<string, () => string>, options: { env?: Record<string, string>; consent?: (id: string) => boolean; clock?: { now: Date } } = {}) {
  vi.spyOn(console, 'error').mockImplementation(() => undefined);
  const config: AppConfig = readConfig({ ...all, ...options.env });
  const clock = options.clock ?? { now: new Date('2026-12-17T10:00:00Z') };
  const ledger = new UsageLedger(new MemoryLedgerStorage(), config.limits, config.pricing, () => clock.now);
  const calls: string[] = [];
  const act = (model: string) => behaviour[model] ?? (() => lesson);
  const deps: EngineDeps = {
    config,
    provider: fake('groq', 'openai/gpt-oss-120b', act('openai/gpt-oss-120b'), calls),
    backup: fake('groq', 'openai/gpt-oss-20b', act('openai/gpt-oss-20b'), calls),
    chain: [
      { provider: fake('openrouter', 'google/gemma-4-31b-it:free', act('google/gemma-4-31b-it:free'), calls), backup: fake('openrouter', 'google/gemma-4-26b-a4b-it:free', act('google/gemma-4-26b-a4b-it:free'), calls), identity: 'openrouter:test' },
      { provider: fake('gemini', 'gemini-3.1-flash-lite', act('gemini-3.1-flash-lite'), calls), backup: fake('gemini', 'gemini-3.5-flash-lite', act('gemini-3.5-flash-lite'), calls), identity: 'gemini:test' },
    ],
    ledger, replies: new ReplyCache(), signal: new AbortController().signal,
    sleep: vi.fn(async (ms: number) => { clock.now = new Date(clock.now.getTime() + ms); }), now: () => clock.now,
    authorise: async () => true, clientKey: 'k',
    consent: options.consent ? async (id) => options.consent!(id) : undefined,
  };
  let count = 0;
  const ask = async (message = 'Why does ice melt?') => {
    const request = TeachRequestSchema.parse({ grade: 'c3', mode: 'doubt', message: `${message} ${'?'.repeat(0)}${count++ ? ` (again ${count})` : ''}`, studentRef: 'student-12345678', sessionRef: 'session-12345678' });
    const events: TeachEvent[] = [];
    calls.length = 0;
    for await (const event of teach(request, { ...deps, replies: new ReplyCache() })) events.push(event);
    return { events, calls: [...calls], error: events.find((e): e is Extract<TeachEvent, { type: 'error' }> => e.type === 'error'), meta: events.find((e) => e.type === 'meta') };
  };
  return { ask, ledger, deps, clock };
}

const G = 'openai/gpt-oss-120b', G2 = 'openai/gpt-oss-20b', O = 'google/gemma-4-31b-it:free', O2 = 'google/gemma-4-26b-a4b-it:free', M = 'gemini-3.1-flash-lite';

describe('switching while answering', () => {
  it('uses Groq alone when Groq answers', async () => {
    const { ask } = setup({});
    const { calls, error } = await ask();
    expect(error).toBeUndefined();
    expect(calls).toEqual([G]);
  });

  it('goes Groq 120b, then 20b, then OpenRouter, then Gemini after minute limits, without waiting', async () => {
    const { ask, deps } = setup({ [G]: failing('rate_limited'), [G2]: failing('rate_limited'), [O]: failing('rate_limited') });
    const { calls, error, meta } = await ask();
    expect(error).toBeUndefined();
    expect(calls).toEqual([G, G2, O, M]);
    expect(meta).toMatchObject({ type: 'meta', source: 'ai', model: M });
    expect(deps.sleep).not.toHaveBeenCalled();
  });

  it('passes a used-up day on to the next provider, and never to its own second model', async () => {
    const { ask } = setup({ [G]: failing('quota_exhausted') });
    const { calls, error, meta } = await ask();
    expect(error).toBeUndefined();
    expect(calls).toEqual([G, O]);
    expect(meta).toMatchObject({ model: O });
  });

  it('covers an outage with the same service first, then the next provider', async () => {
    const { ask } = setup({ [G]: failing('unavailable'), [G2]: failing('unavailable') });
    expect((await ask()).calls).toEqual([G, G2, O]);
  });

  it('covers a silent provider after its time-out', async () => {
    const { ask } = setup({ [G]: failing('timeout'), [G2]: failing('timeout') });
    expect((await ask()).calls).toEqual([G, G2, O]);
  });

  it('skips a provider whose second model works: OpenRouter 31b out, 26b in', async () => {
    const { ask } = setup({ [G]: failing('quota_exhausted'), [O]: failing('model_unavailable') });
    expect((await ask()).calls).toEqual([G, O, O2]);
  });

  it('never switches on a refused key, a refusal, or a rejected request', async () => {
    for (const kind of ['auth', 'refusal'] as const) {
      const { ask } = setup({ [G]: failing(kind) });
      const { calls, error } = await ask();
      expect(calls).toEqual([G]);
      expect(error).toBeDefined();
    }
    const refused = await setup({ [O]: failing('auth'), [G]: failing('quota_exhausted') }).ask();
    expect(refused.calls).toEqual([G, O]);
    expect(refused.error).toMatchObject({ code: 'ai_setup' });
  });

  it('leaves a provider without the parent’s permission out, silently, and never sends to it', async () => {
    const { ask } = setup({ [G]: failing('quota_exhausted') }, { consent: (id) => id !== 'openrouter' });
    const { calls, error } = await ask();
    expect(error).toBeUndefined();
    expect(calls).toEqual([G, M]);
    const none = await setup({ [G]: failing('quota_exhausted') }, { consent: (id) => id === 'groq' }).ask();
    expect(none.error).toMatchObject({ type: 'error' });
    expect(none.calls).toEqual([G]);
  });

  it('asks for permission when no provider has it', async () => {
    const { ask } = setup({}, { consent: () => false });
    const { calls, error } = await ask();
    expect(calls).toEqual([]);
    expect(error).toMatchObject({ code: 'consent_required' });
  });

  it('can start with a chain provider when Groq is not set up', async () => {
    const { ask, deps } = setup({});
    deps.provider = null;
    deps.backup = null;
    expect((await ask()).calls).toEqual([O]);
  });
});

describe('a provider that cannot answer is skipped, then comes back', () => {
  it('skips a used-up Groq on the next question, with no call and no wait, and uses it again after Pacific midnight', async () => {
    const { ask, ledger, deps, clock } = setup({ [G]: failing('quota_exhausted') });
    expect((await ask()).calls).toEqual([G, O]);
    const second = await ask();
    expect(second.calls).toEqual([O]);
    expect(deps.sleep).not.toHaveBeenCalled();
    const pause = (await ledger.report()).pauses.find((p) => p.reason === 'quota');
    expect(pause?.until).toBe('2026-12-18T08:00:00.000Z');
    clock.now = new Date('2026-12-18T08:00:01Z');
    expect((await ask()).calls).toEqual([G, O]);
  });

  it('rests OpenRouter until midnight UTC, whatever it was told', async () => {
    const { ask, ledger } = setup({ [G]: failing('quota_exhausted'), [O]: failing('quota_exhausted') });
    expect((await ask()).calls).toEqual([G, O, M]);
    const untils = (await ledger.report()).pauses.map((p) => [p.identity, p.until]);
    expect(untils).toContainEqual(['openrouter:test', '2026-12-18T00:00:00.000Z']);
  });

  it('rests a rate-limited provider for a short time, and skips it meanwhile', async () => {
    const { ask, clock } = setup({ [G]: failing('rate_limited'), [G2]: failing('rate_limited') });
    expect((await ask()).calls).toEqual([G, G2, O]);
    expect((await ask()).calls).toEqual([O]);
    clock.now = new Date(clock.now.getTime() + 11 * 60_000);
    expect((await ask()).calls).toEqual([G, G2, O]);
  });

  it('rests a provider that is down for a minute', async () => {
    const { ask, clock } = setup({ [G]: failing('unavailable'), [G2]: failing('unavailable') });
    expect((await ask()).calls).toEqual([G, G2, O]);
    expect((await ask()).calls).toEqual([O]);
    clock.now = new Date(clock.now.getTime() + 61_000);
    expect((await ask()).calls).toEqual([G, G2, O]);
  });

  it('tells the child the free limit is reached only when every provider is used up', async () => {
    const { ask } = setup({ [G]: failing('quota_exhausted'), [O]: failing('quota_exhausted'), [M]: failing('quota_exhausted') });
    const first = await ask();
    expect(first.calls).toEqual([G, O, M]);
    expect(first.error).toMatchObject({ code: 'quota_exhausted', retryable: false });
    expect(first.error?.message).toMatch(/free usage limit/);
    // Every one is now used up: nothing is called at all.
    const next = await ask();
    expect(next.calls).toEqual([]);
    expect(next.error).toMatchObject({ code: 'quota_exhausted' });
  });

  it('says "busy", not "used up", when the providers are only rate limited', async () => {
    const limited = failing('rate_limited', 60_000);
    const { ask } = setup({ [G]: limited, [G2]: limited, [O]: limited, [M]: limited });
    const first = await ask();
    expect(first.calls).toEqual([G, G2, O, M]);
    expect(first.error).toMatchObject({ code: 'rate_limited', retryable: true });
    expect((await ask()).error).toMatchObject({ code: 'rate_limited' });
  });

  it('still answers when only some are paused', async () => {
    const { ask, ledger, deps } = setup({});
    await ledger.setPause('openrouter:test', new Date('2026-12-18T00:00:00Z'), 'quota');
    await ledger.setPause(deps.config.ai.identity, new Date('2026-12-18T00:00:00Z'), 'quota');
    const { calls, error } = await ask();
    expect(error).toBeUndefined();
    expect(calls).toEqual([M]);
  });

  it('counts each provider’s calls for the day', async () => {
    const { ask, ledger } = setup({ [G]: failing('quota_exhausted') });
    await ask();
    expect((await ledger.report()).provider.byProvider).toEqual({ groq: 1, openrouter: 1 });
  });
});

describe('short rate limits on the free plan', () => {
  /** A provider that is told to wait for some calls, then answers. */
  const flaky = (limits: number, retryAfterMs: number) => { let n = 0; return () => { if (n++ < limits) throw new AIError('rate_limited', 'wait', { retryAfterMs }); return lesson; }; };

  it('waits as long as the providers ask and asks the chain again, instead of turning the child away', async () => {
    const limit = (ms: number) => failing('rate_limited', ms);
    const { ask, deps } = setup({ [G]: flaky(1, 9_000), [G2]: limit(9_000), [O]: limit(12_000), [M]: limit(15_000) });
    const { calls, error } = await ask();
    expect(error).toBeUndefined();
    expect(calls).toEqual([G, G2, O, M, G]);
    expect(deps.sleep).toHaveBeenCalledTimes(1);
    expect(vi.mocked(deps.sleep!).mock.calls[0][0]).toBe(9_250);
  });

  it('asks again at most twice, then says it is busy', async () => {
    const limited = failing('rate_limited', 5_000);
    const { ask, deps } = setup({ [G]: limited, [G2]: limited, [O]: limited, [M]: limited });
    const { calls, error } = await ask();
    expect(error).toMatchObject({ code: 'rate_limited' });
    expect(calls).toHaveLength(12);
    expect(deps.sleep).toHaveBeenCalledTimes(2);
  });

  it('does not wait for a long limit', async () => {
    const { ask, deps } = setup({ [G]: failing('rate_limited', 45_000), [G2]: failing('rate_limited', 45_000), [O]: failing('rate_limited', 45_000), [M]: failing('rate_limited', 45_000) });
    expect((await ask()).error).toMatchObject({ code: 'rate_limited' });
    expect(deps.sleep).not.toHaveBeenCalled();
  });

  it('rests a provider for exactly the time it named, three seconds at least', async () => {
    const { ask, ledger } = setup({ [G]: failing('rate_limited', 5_000), [G2]: failing('rate_limited', 1_000) });
    await ask();
    const until = Object.fromEntries((await ledger.report()).pauses.map((p) => [p.identity, p.until]));
    expect(Object.values(until)).toContain('2026-12-17T10:00:03.000Z');
  });

  it('waits at the start when every provider is resting only a few seconds', async () => {
    const { ask, ledger, deps, clock } = setup({});
    const soon = new Date(clock.now.getTime() + 6_000);
    for (const key of [deps.config.ai.identity, 'openrouter:test', 'gemini:test']) await ledger.setPause(key, soon, 'rate_limit');
    vi.mocked(deps.sleep!).mockImplementation(async () => { clock.now = new Date(clock.now.getTime() + 7_000); });
    const { calls, error } = await ask();
    expect(error).toBeUndefined();
    expect(calls).toEqual([G]);
    expect(deps.sleep).toHaveBeenCalledOnce();
  });

  it('still says busy at once when the providers rest for longer than a few seconds', async () => {
    const { ask, ledger, deps, clock } = setup({});
    const later = new Date(clock.now.getTime() + 120_000);
    for (const key of [deps.config.ai.identity, 'openrouter:test', 'gemini:test']) await ledger.setPause(key, later, 'rate_limit');
    expect((await ask()).error).toMatchObject({ code: 'rate_limited' });
    expect(deps.sleep).not.toHaveBeenCalled();
  });
});

describe('the teacher prompt stays small', () => {
  // Groq's free plan allows 8,000 tokens a minute for each model: the longer this is, the fewer questions fit in a minute.
  it('is under 11,200 characters before the per-request text', async () => {
    const { SYSTEM_PROMPT } = await import('@/lib/teaching/prompt');
    expect(SYSTEM_PROMPT.length).toBeLessThan(11_200);
  });
});
