import { describe, expect, it } from 'vitest';
import { AIError, type AIProvider, type AIRequest } from '@/lib/ai/types';
import { readConfig } from '@/lib/server/config';
import { MemoryLedgerStorage, nextPacificMidnight, UsageLedger } from '@/lib/server/ledger';
import { teach, type EngineDeps } from '@/lib/teaching/engine';
import { ReplyCache } from '@/lib/teaching/replies';
import { TeachRequestSchema, type TeachEvent, type TeachRequestInput } from '@/lib/teaching/protocol';

/** Gemini with every approval, against fakes. policy.test.ts covers the approvals. */
const GEMINI = { AI_PRIMARY_PROVIDER: 'gemini', GEMINI_API_KEY: 'g', GEMINI_CHILD_USE_PERMISSION: 'test permission reference', PRIVACY_APPROVED_PROVIDERS: 'gemini,anthropic', PAID_APPROVED_PROVIDERS: 'gemini,anthropic' };

const GOOD = '{"title":"Ice"}\n{"say":"Ice is frozen water.","actions":[]}\n';
type Reply = string | AIError | 'hang' | ['partial', string, AIError];

function scripted(id: AIProvider['id'], ...replies: Reply[]) {
  const calls: string[] = [];
  const provider: AIProvider = {
    id, model: `${id}-model`,
    async *stream({ prompt, signal }: AIRequest) {
      calls.push(prompt);
      const reply = replies[Math.min(calls.length - 1, replies.length - 1)];
      if (reply instanceof AIError) throw reply;
      if (reply === 'hang') await new Promise((_, reject) => signal.addEventListener('abort', () => reject(signal.reason)));
      else if (Array.isArray(reply)) { yield { type: 'text', text: reply[1] } as const; throw reply[2]; }
      else {
        await new Promise((r) => setTimeout(r, 5));
        yield { type: 'text', text: reply } as const;
        yield { type: 'usage', inputTokens: 100, outputTokens: 50 } as const;
      }
    },
  };
  return { provider, calls };
}

function world(env: Record<string, string> = {}, start = '2026-12-01T10:00:00Z') {
  let now = new Date(start);
  const storage = new MemoryLedgerStorage();
  const config = readConfig({ NODE_ENV: 'test', ...GEMINI, LIMIT_PER_MINUTE: '1000', LIMIT_PER_STUDENT_DAILY: '1000', LIMIT_PER_SESSION: '1000', ...env });
  const ledger = () => new UsageLedger(storage, config.limits, config.pricing, () => now);
  const replies = new ReplyCache(() => now.getTime());
  const waits: number[] = [];
  let current = ledger();
  const deps = (provider: AIProvider, extra: Partial<EngineDeps> = {}): EngineDeps => ({
    config, provider, backup: null, ledger: current, replies, signal: new AbortController().signal, authorise: async () => true, clientKey: 'k',
    sleep: async (ms) => { waits.push(ms); }, now: () => now, ...extra,
  });
  return { deps, waits, storage, config, replies, ledger: () => current, restart: () => { current = ledger(); }, advance: (ms: number) => { now = new Date(now.getTime() + ms); } };
}

let counter = 0;
async function ask(deps: EngineDeps, message = `Why does ice melt? ${counter++}`, extra: Partial<TeachRequestInput> = {}) {
  const events: TeachEvent[] = [];
  const request = TeachRequestSchema.parse({ grade: 'c3', mode: 'lesson', message, studentRef: 'student-12345678', sessionRef: 'session-12345678', ...extra });
  for await (const event of teach(request, deps)) events.push(event);
  return events;
}
const error = (events: TeachEvent[]) => events.find((e): e is Extract<TeachEvent, { type: 'error' }> => e.type === 'error');
const taught = (events: TeachEvent[]) => events.some((e) => e.type === 'step');
const down = () => new AIError('unavailable', 'overloaded');
const limited = (retryAfterMs?: number) => new AIError('rate_limited', 'slow down', { retryAfterMs });
const spent = () => new AIError('quota_exhausted', 'daily quota');

describe('retrying temporary failures', () => {
  it('backs off exponentially and succeeds', async () => {
    const w = world();
    const ai = scripted('gemini', down(), down(), GOOD);
    expect(taught(await ask(w.deps(ai.provider)))).toBe(true);
    expect(ai.calls).toHaveLength(3);
    expect(w.waits).toHaveLength(2);
    expect(w.waits[0]).toBeGreaterThanOrEqual(1000);
    expect(w.waits[1]).toBeGreaterThanOrEqual(2000);
    expect(w.waits[1]).toBeLessThanOrEqual(2600);
  });

  it('stops after three calls', async () => {
    const w = world();
    const ai = scripted('gemini', down());
    expect(error(await ask(w.deps(ai.provider)))).toMatchObject({ code: 'ai_unavailable', retryable: true });
    expect(ai.calls).toHaveLength(3);
  });

  it('counts a retry for an unreadable reply inside the same three calls', async () => {
    const w = world();
    const ai = scripted('gemini', down(), 'nonsense', 'nonsense', GOOD);
    expect(error(await ask(w.deps(ai.provider)))?.code).toBe('ai_invalid_response');
    expect(ai.calls).toHaveLength(3);
  });

  it('waits as long as the service asks, when that is short', async () => {
    const w = world();
    const ai = scripted('gemini', limited(4000), GOOD);
    expect(taught(await ask(w.deps(ai.provider)))).toBe(true);
    expect(w.waits[0]).toBeGreaterThanOrEqual(4000);
  });

  it.each(['quota_exhausted', 'auth', 'bad_request', 'model_unavailable', 'refusal'] as const)('never retries %s', async (kind) => {
    const w = world();
    const ai = scripted('gemini', new AIError(kind, 'x'), GOOD);
    expect(error(await ask(w.deps(ai.provider)))).toBeDefined();
    expect(ai.calls).toHaveLength(1);
  });

  it('never repeats a call once part of the answer is on the board', async () => {
    const w = world();
    const ai = scripted('gemini', ['partial', GOOD, down()], GOOD);
    const events = await ask(w.deps(ai.provider));
    expect(taught(events)).toBe(true);
    expect(error(events)?.code).toBe('ai_unavailable');
    expect(ai.calls).toHaveLength(1);
  });

  it('does not retry a timeout', async () => {
    const w = world({ AI_TIMEOUT_MS: '30' });
    const ai = scripted('gemini', 'hang');
    expect(error(await ask(w.deps(ai.provider)))?.code).toBe('ai_timeout');
    expect(ai.calls).toHaveLength(1);
  });
});

describe('quota protection', () => {
  it('stops all AI calls until the quota resets at midnight Pacific time', async () => {
    const w = world();
    const ai = scripted('gemini', spent(), GOOD);
    const first = error(await ask(w.deps(ai.provider)))!;
    expect(first).toMatchObject({ code: 'quota_exhausted', retryable: false });
    expect(first.message).toContain('today');
    for (let i = 0; i < 3; i++) expect(error(await ask(w.deps(ai.provider)))?.code).toBe('quota_exhausted');
    expect(ai.calls).toHaveLength(1);
    // Built-in lessons keep working.
    expect(taught(await ask(w.deps(ai.provider), 'What is 2 + 3?'))).toBe(true);
    w.restart();
    expect(error(await ask(w.deps(ai.provider)))?.code).toBe('quota_exhausted');
    expect((await w.ledger().pause(w.config.ai.identity))?.until).toBe('2026-12-02T08:00:00.000Z');
    w.advance(23 * 3600_000);
    expect(taught(await ask(w.deps(ai.provider)))).toBe(true);
  });

  it('finds the next Pacific midnight in winter and summer', () => {
    expect(nextPacificMidnight(new Date('2026-12-01T10:00:00Z')).toISOString()).toBe('2026-12-02T08:00:00.000Z');
    expect(nextPacificMidnight(new Date('2027-07-01T10:00:00Z')).toISOString()).toBe('2027-07-02T07:00:00.000Z');
  });

  it('pauses for a minute when a rate limit does not clear', async () => {
    const w = world();
    const ai = scripted('gemini', limited(), limited(), limited(), GOOD);
    expect(error(await ask(w.deps(ai.provider)))).toMatchObject({ code: 'rate_limited', retryable: true });
    expect(error(await ask(w.deps(ai.provider)))?.code).toBe('rate_limited');
    expect(ai.calls).toHaveLength(3);
    w.advance(61_000);
    expect(taught(await ask(w.deps(ai.provider)))).toBe(true);
  });

  it('does not wait out a long retry delay', async () => {
    const w = world();
    const ai = scripted('gemini', limited(120_000), GOOD);
    expect(error(await ask(w.deps(ai.provider)))?.code).toBe('rate_limited');
    expect(ai.calls).toHaveLength(1);
    expect(w.waits).toEqual([]);
    w.advance(60_000);
    expect(error(await ask(w.deps(ai.provider)))?.code).toBe('rate_limited');
  });

  it('forgets the pause when the key or model changes, or an administrator clears it', async () => {
    const w = world();
    await ask(w.deps(scripted('gemini', spent()).provider));
    const other = readConfig({ ...GEMINI, GEMINI_API_KEY: 'another' });
    expect(await w.ledger().pause(other.ai.identity)).toBeNull();
    await w.ledger().clearPause();
    expect(await w.ledger().pause(w.config.ai.identity)).toBeNull();
  });

  it('honours the optional daily and per minute call caps, counting every call', async () => {
    const daily = world({ AI_DAILY_CALL_LIMIT: '2' });
    const ai = scripted('gemini', down(), GOOD);
    expect(taught(await ask(daily.deps(ai.provider)))).toBe(true);
    expect(error(await ask(daily.deps(ai.provider)))?.code).toBe('quota_exhausted');
    expect(ai.calls).toHaveLength(2);

    const minute = world({ AI_CALLS_PER_MINUTE: '1' });
    const other = scripted('gemini', GOOD);
    await ask(minute.deps(other.provider));
    expect(error(await ask(minute.deps(other.provider)))?.code).toBe('rate_limited');
    minute.advance(61_000);
    expect(taught(await ask(minute.deps(other.provider)))).toBe(true);
  });

  it('records calls, tokens, rate limits and quota hits for the provider day', async () => {
    const w = world();
    await ask(w.deps(scripted('gemini', GOOD).provider));
    await ask(w.deps(scripted('gemini', limited(10), spent()).provider));
    const report = await w.ledger().report();
    expect(report.provider).toMatchObject({ day: '2026-12-01', calls: 3, inputTokens: 100, outputTokens: 50, rateLimited: 1, quotaExhausted: 1 });
  });
});

describe('duplicate and repeated questions', () => {
  it('sends one request for two identical questions asked at once', async () => {
    const w = world();
    const ai = scripted('gemini', GOOD);
    const [a, b] = await Promise.all([ask(w.deps(ai.provider), 'Why is the sky blue?'), ask(w.deps(ai.provider), '  why is the SKY blue? ')]);
    expect(ai.calls).toHaveLength(1);
    expect(taught(a) && taught(b)).toBe(true);
  });

  it('reuses a recent answer for the same child only', async () => {
    const w = world();
    const ai = scripted('gemini', GOOD);
    await ask(w.deps(ai.provider), 'Why is the sky blue?');
    expect(taught(await ask(w.deps(ai.provider), 'Why is the sky blue?'))).toBe(true);
    expect(ai.calls).toHaveLength(1);
    expect((await w.ledger().report()).provider.cacheHits).toBe(1);
    await ask(w.deps(ai.provider), 'Why is the sky blue?', { studentRef: 'student-bbbbbbbb' });
    await ask(w.deps(ai.provider), 'Why is the sky blue?', { grade: 'c5' });
    await ask(w.deps(ai.provider), 'Why is the sky blue?', { mode: 'doubt', lesson: { title: 'Rain', request: 'rain', currentNarration: 'Clouds form.' } });
    expect(ai.calls).toHaveLength(4);
    w.advance(11 * 60_000);
    await ask(w.deps(ai.provider), 'Why is the sky blue?');
    expect(ai.calls).toHaveLength(5);
  });

  it('does not reuse a failed answer', async () => {
    const w = world();
    const ai = scripted('gemini', new AIError('bad_request', 'x'), GOOD);
    await ask(w.deps(ai.provider), 'Why is rain wet?');
    expect(taught(await ask(w.deps(ai.provider), 'Why is rain wet?'))).toBe(true);
  });

  it('does not serve a stored answer to a caller who is not allowed', async () => {
    const w = world();
    const ai = scripted('gemini', GOOD);
    await ask(w.deps(ai.provider), 'Why is grass green?');
    const events = await ask(w.deps(ai.provider, { authorise: async () => false }), 'Why is grass green?');
    expect(error(events)?.code).toBe('access_required');
    expect(taught(events)).toBe(false);
  });

  it('lets a waiting duplicate continue if the first one was abandoned', async () => {
    const w = world();
    const ai = scripted('gemini', 'hang', GOOD);
    const leaving = new AbortController();
    const first = ask(w.deps(ai.provider, { signal: leaving.signal }), 'Why is the sea salty?');
    const second = ask(w.deps(ai.provider), 'Why is the sea salty?');
    await new Promise((r) => setTimeout(r, 20));
    leaving.abort();
    await first;
    expect(taught(await second)).toBe(true);
    expect(ai.calls).toHaveLength(2);
  });
});

describe('the backup provider', () => {
  it.each([spent(), limited(120_000), down(), new AIError('auth', 'x'), new AIError('refusal', 'x')])('is never used while disabled (%s)', async (failure) => {
    const w = world({ ANTHROPIC_API_KEY: 'a' });
    const primary = scripted('gemini', failure);
    expect(error(await ask(w.deps(primary.provider, { backup: null })))).toBeDefined();
    expect(w.config.backup.enabled).toBe(false);
  });

  it('when enabled, steps in only for an outage', async () => {
    const w = world({ ANTHROPIC_API_KEY: 'a', AI_BACKUP_ENABLED: 'true' });
    const backup = scripted('anthropic', GOOD);
    const events = await ask(w.deps(scripted('gemini', down()).provider, { backup: backup.provider }));
    expect(taught(events)).toBe(true);
    expect(events[0]).toMatchObject({ type: 'meta', model: 'anthropic-model' });
    expect(backup.calls).toHaveLength(1);
  });

  it.each([spent(), limited(120_000), new AIError('auth', 'x'), new AIError('refusal', 'x'), new AIError('bad_request', 'x'), new AIError('model_unavailable', 'x')])('when enabled, still stays out of %s', async (failure) => {
    const w = world({ ANTHROPIC_API_KEY: 'a', AI_BACKUP_ENABLED: 'true' });
    const backup = scripted('anthropic', GOOD);
    await ask(w.deps(scripted('gemini', failure).provider, { backup: backup.provider }));
    expect(backup.calls).toHaveLength(0);
  });
});

describe('other languages', () => {
  it('lets the teacher reply in the language the child uses, and protects distressed children in any language', async () => {
    const ai = scripted('gemini', GOOD);
    await ask(world().deps(ai.provider), 'ஏன் மழை பெய்கிறது?');
    expect(ai.calls[0]).toContain('unless the child writes in another Indian language or asks for one');
    const { SYSTEM_PROMPT } = await import('@/lib/teaching/prompt');
    expect(SYSTEM_PROMPT).toContain('Childline on 1098');
    expect(SYSTEM_PROMPT).toContain('in any language');
  });
});
