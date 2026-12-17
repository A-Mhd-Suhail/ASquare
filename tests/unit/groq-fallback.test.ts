/** gpt-oss-20b stands in when gpt-oss-120b cannot answer, under the same approvals, and never to get round a day's limit or a refused key. */
import { describe, expect, it, vi } from 'vitest';
import { AIError, type AIProvider } from '@/lib/ai/types';
import { createBackupProvider, readConfig } from '@/lib/server/config';
import { MemoryLedgerStorage, UsageLedger } from '@/lib/server/ledger';
import { teach } from '@/lib/teaching/engine';
import { TeachRequestSchema, type TeachEvent } from '@/lib/teaching/protocol';
import { ReplyCache } from '@/lib/teaching/replies';

const approved = {
  NODE_ENV: 'test' as const, GROQ_API_KEY: 'gsk-test', GROQ_CHILD_APP_APPROVED: 'true', GROQ_CHILD_USE_REVIEW: 'unit test only, nothing sent',
  PRIVACY_APPROVED_PROVIDERS: 'groq', PAID_APPROVED_PROVIDERS: 'groq',
};

describe('which model stands in', () => {
  it('is gpt-oss-20b on Groq, once Groq itself is approved', () => {
    expect(createBackupProvider(readConfig(approved))).toMatchObject({ id: 'groq', model: 'openai/gpt-oss-20b' });
  });

  it.each(['GROQ_CHILD_APP_APPROVED', 'GROQ_CHILD_USE_REVIEW', 'PRIVACY_APPROVED_PROVIDERS', 'PAID_APPROVED_PROVIDERS', 'GROQ_API_KEY'])('does not exist without %s', (name) => {
    expect(createBackupProvider(readConfig({ ...approved, [name]: '' }))).toBeNull();
  });

  it('can be switched off, and is never the main model twice', () => {
    expect(createBackupProvider(readConfig({ ...approved, GROQ_FALLBACK_MODEL: 'none' }))).toBeNull();
    expect(createBackupProvider(readConfig({ ...approved, GROQ_CHAT_MODEL: 'openai/gpt-oss-20b' }))).toBeNull();
  });
});

const lesson = '{"say":"Ice melts when it gets warm.","actions":[]}\n';
function model(name: string, act: () => string, calls: string[]): AIProvider {
  return { id: 'groq', model: name, async *stream() { calls.push(name); yield { type: 'text', text: act() }; } };
}
const failing = (kind: ConstructorParameters<typeof AIError>[0]) => () => { throw new AIError(kind, 'test failure'); };

async function ask(main: () => string, env: Record<string, string> = {}, backup: AIProvider | null | undefined = undefined) {
  vi.spyOn(console, 'error').mockImplementation(() => undefined);
  const config = readConfig({ ...approved, ...env });
  const calls: string[] = [];
  const events: TeachEvent[] = [];
  const request = TeachRequestSchema.parse({ grade: 'c3', mode: 'doubt', message: 'Why does ice melt?', studentRef: 'student-12345678', sessionRef: 'session-12345678' });
  const deps = {
    config, provider: model('openai/gpt-oss-120b', main, calls), backup: backup === null ? null : model('openai/gpt-oss-20b', () => lesson, calls),
    ledger: new UsageLedger(new MemoryLedgerStorage(), config.limits, config.pricing), replies: new ReplyCache(), signal: new AbortController().signal,
    sleep: async () => undefined, authorise: async () => true, clientKey: 'k',
  };
  for await (const event of teach(request, deps)) events.push(event);
  vi.restoreAllMocks();
  return { events, calls, error: events.find((e) => e.type === 'error') };
}

describe('answering a doubt', () => {
  it.each([['an outage', failing('unavailable')], ['a retired model', failing('model_unavailable')], ['empty replies', () => '']])('uses the second model after %s, and says which answered', async (_, main) => {
    const { events, calls, error } = await ask(main);
    expect(error).toBeUndefined();
    expect(calls.at(-1)).toBe('openai/gpt-oss-20b');
    expect(events[0]).toMatchObject({ type: 'meta', source: 'ai', model: 'openai/gpt-oss-20b' });
  });

  it.each([['a used-up day', failing('quota_exhausted')], ['a rejected key', failing('auth')]])('does not use it to get round %s', async (_, main) => {
    const { calls, error } = await ask(main);
    expect(calls).not.toContain('openai/gpt-oss-20b');
    expect(error).toBeDefined();
  });

  // Groq counts every model's minute on its own, so the second model answers when the first has used its minute.
  it('uses the second model, with no waiting, when the first has used its minute', async () => {
    const { calls, error, events } = await ask(failing('rate_limited'));
    expect(error).toBeUndefined();
    expect(calls).toEqual(['openai/gpt-oss-120b', 'openai/gpt-oss-20b']);
    expect(events[0]).toMatchObject({ type: 'meta', model: 'openai/gpt-oss-20b' });
  });

  // Groq now and then rejects one request (HTTP 400), which the same question on the other model often survives.
  it('uses the second model when the first rejects the request', async () => {
    const { calls, error, events } = await ask(failing('bad_request'));
    expect(error).toBeUndefined();
    expect(calls).toEqual(['openai/gpt-oss-120b', 'openai/gpt-oss-20b']);
    expect(events[0]).toMatchObject({ type: 'meta', model: 'openai/gpt-oss-20b' });
  });

  it('asks the child to try again, not to fix the setup, when the request is still rejected', async () => {
    const { error } = await ask(failing('bad_request'), { GROQ_FALLBACK_MODEL: 'none' }, null);
    expect(error).toMatchObject({ code: 'ai_unavailable', retryable: true, message: expect.stringContaining('ask again') });
  });

  it('says it is waiting for approval, not that nothing is set up, when a key is there', async () => {
    const config = readConfig({ ...approved, PAID_APPROVED_PROVIDERS: '' });
    const events: TeachEvent[] = [];
    const request = TeachRequestSchema.parse({ grade: 'c3', mode: 'doubt', message: 'Why does ice melt?', studentRef: 'student-12345678', sessionRef: 'session-12345678' });
    for await (const event of teach(request, { config, provider: null, ledger: new UsageLedger(new MemoryLedgerStorage(), config.limits, config.pricing), replies: new ReplyCache(), signal: new AbortController().signal, authorise: async () => true, clientKey: 'k' })) events.push(event);
    expect(events[0]).toMatchObject({ type: 'error', code: 'ai_not_configured', message: expect.stringContaining('switched off until a grown-up approves it') });
  });

  it('says it is not set up when there is no key', async () => {
    const config = readConfig({ NODE_ENV: 'test' });
    const events: TeachEvent[] = [];
    const request = TeachRequestSchema.parse({ grade: 'c3', mode: 'doubt', message: 'Why does ice melt?', studentRef: 'student-12345678', sessionRef: 'session-12345678' });
    for await (const event of teach(request, { config, provider: null, ledger: new UsageLedger(new MemoryLedgerStorage(), config.limits, config.pricing), replies: new ReplyCache(), signal: new AbortController().signal, authorise: async () => true, clientKey: 'k' })) events.push(event);
    expect(events[0]).toMatchObject({ type: 'error', message: expect.stringContaining('not set up yet') });
  });
});
