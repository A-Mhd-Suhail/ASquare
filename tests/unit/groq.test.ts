/** The Groq teaching adapter and the teaching engine on top of it, against a local imitation. */
import type { AddressInfo } from 'node:net';
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { createFakeGroq, FAILURES } from '../fakes/groq-fake.mjs';
import { GroqProvider } from '@/lib/ai/groq';
import { AIError, type AIChunk } from '@/lib/ai/types';
import { readConfig } from '@/lib/server/config';
import { MemoryLedgerStorage, UsageLedger } from '@/lib/server/ledger';
import { teach, type EngineDeps } from '@/lib/teaching/engine';
import { TeachRequestSchema, type TeachEvent, type TeachRequestInput } from '@/lib/teaching/protocol';
import { ReplyCache } from '@/lib/teaching/replies';

interface Entry { method: string; path: string; headers: Record<string, string>; body: Record<string, unknown>; abandoned: boolean }
const fake = createFakeGroq({ delays: { firstToken: 5, chunk: 1 } }) as { server: import('node:http').Server; log: Entry[]; queue: unknown[] };
let base = '';
beforeAll(async () => {
  await new Promise<void>((r) => fake.server.listen(0, '127.0.0.1', r));
  base = `http://127.0.0.1:${(fake.server.address() as AddressInfo).port}/openai/v1`;
});
afterAll(() => { fake.server.closeAllConnections(); fake.server.close(); });
beforeEach(() => { fake.log.length = 0; fake.queue.length = 0; });

const KEY = 'gsk-secret-test-key';
const adapter = (model = 'openai/gpt-oss-120b', extra = {}) => new GroqProvider(model, { apiKey: KEY, baseURL: base, reasoningEffort: 'low', maxCompletionTokens: 4096, ...extra });
const ask = (signal = new AbortController().signal) => ({ system: 'You teach.', prompt: '<student_question>\nWhy does ice melt?\n</student_question>', maxTokens: 8000, signal });
async function collect(provider: GroqProvider, signal?: AbortSignal) {
  const chunks: AIChunk[] = [];
  for await (const chunk of provider.stream(ask(signal))) chunks.push(chunk);
  return chunks;
}
const failure = (provider = adapter()) => collect(provider).then(() => { throw new Error('expected a failure'); }, (e: unknown) => e as AIError);

describe('Groq chat completions', () => {
  it('sends one streaming request with the documented fields and the key in a header', async () => {
    await collect(adapter());
    expect(fake.log).toHaveLength(1);
    const [{ path, headers, body }] = fake.log;
    expect(path).toBe('/chat/completions');
    expect(headers.authorization).toBe(`Bearer ${KEY}`);
    expect(body).toEqual({
      model: 'openai/gpt-oss-120b', stream: true, max_completion_tokens: 4096, temperature: 0.5,
      reasoning_effort: 'low', include_reasoning: false, tool_choice: 'none',
      messages: [{ role: 'system', content: 'You teach.' }, { role: 'user', content: ask().prompt }],
    });
  });

  // Without this, real Groq took many lesson replies for tool calls and returned an empty answer.
  it('says there are no tools, so a reply in JSON lines is not discarded', async () => {
    await collect(adapter('openai/gpt-oss-20b'));
    expect(fake.log[0].body.tool_choice).toBe('none');
    expect(fake.log[0].body).not.toHaveProperty('tools');
  });

  it('sends reasoning settings only to models that take them', async () => {
    await collect(adapter('llama-next'));
    expect(fake.log[0].body).not.toHaveProperty('reasoning_effort');
    expect(fake.log[0].body).not.toHaveProperty('include_reasoning');
    expect(fake.log[0].body).not.toHaveProperty('tool_choice');
  });

  it('never asks for more output than the request allows', async () => {
    await collect(adapter('openai/gpt-oss-120b', { maxCompletionTokens: 100_000 }));
    expect(fake.log[0].body.max_completion_tokens).toBe(8000);
  });

  it('yields the text and then the usage Groq counted', async () => {
    const chunks = await collect(adapter());
    const text = chunks.flatMap((c) => (c.type === 'text' ? [c.text] : [])).join('');
    expect(text).toContain('Why does ice melt?');
    expect(chunks.at(-1)).toEqual({ type: 'usage', inputTokens: 2000, outputTokens: 500 });
  });

  it('reads usage from the top level too, and ignores reasoning and unreadable lines', async () => {
    fake.queue.push({ chunks: [
      'not json', { choices: [{ delta: { reasoning: 'private thoughts' }, finish_reason: null }] },
      { choices: [{ delta: { content: 'Hi' }, finish_reason: 'stop' }], usage: { prompt_tokens: 7, completion_tokens: 3 } }, '[DONE]',
    ] });
    expect(await collect(adapter())).toEqual([{ type: 'text', text: 'Hi' }, { type: 'usage', inputTokens: 7, outputTokens: 3 }]);
  });

  it.each([
    ['quota', FAILURES.quota, 'quota_exhausted'], ['rate', FAILURES.rate, 'rate_limited'], ['flex capacity', FAILURES.capacity, 'rate_limited'],
    ['outage', FAILURES.overloaded, 'unavailable'], ['missing model', FAILURES.missingModel, 'model_unavailable'],
    ['request too large', FAILURES.tooLarge, 'bad_request'], ['rejected key', FAILURES.denied, 'auth'], ['bad request', FAILURES.invalid, 'bad_request'],
  ])('names a %s failure', async (_, planned, kind) => {
    fake.queue.push(planned);
    const error = await failure();
    expect(error).toBeInstanceOf(AIError);
    expect(error.kind).toBe(kind);
    expect(fake.log).toHaveLength(1);
  });

  it('passes on how long Groq asked us to wait', async () => {
    fake.queue.push(FAILURES.rate);
    expect((await failure()).retryAfterMs).toBe(1000);
  });

  it('never repeats the key in a message', async () => {
    fake.queue.push([400, `bad value near ${KEY}`, 'invalid_request_error']);
    expect((await failure()).message).not.toContain(KEY);
    fake.queue.push([401, `Invalid API Key ${KEY}`, 'invalid_request_error']);
    expect((await failure()).message).not.toContain(KEY);
  });

  it('treats a refusal, a cut connection and an error part way as failures', async () => {
    fake.queue.push({ chunks: [{ choices: [{ delta: { refusal: 'no' }, finish_reason: null }] }] });
    expect((await failure()).kind).toBe('refusal');
    fake.queue.push({ chunks: [{ choices: [{ delta: { content: 'Hi' }, finish_reason: null }] }] });
    expect((await failure()).kind).toBe('unavailable');
    fake.queue.push({ chunks: [{ choices: [{ delta: {}, finish_reason: null }], x_groq: { error: 'over capacity' } }, '[DONE]'] });
    expect((await failure()).kind).toBe('unavailable');
    fake.queue.push({ chunks: [{ error: { message: 'x', type: 'internal_server_error' } }] });
    expect((await failure()).kind).toBe('unavailable');
  });

  it('closes the connection when the child interrupts', async () => {
    const stop = new AbortController();
    const seen: AIChunk[] = [];
    await expect((async () => {
      for await (const chunk of adapter().stream({ ...ask(stop.signal), prompt: '<student_question>\nfake-slow ice\n</student_question>' })) { seen.push(chunk); stop.abort(); }
    })()).rejects.toThrow();
    expect(seen).toHaveLength(1);
    await vi.waitFor(() => expect(fake.log[0].abandoned).toBe(true));
  });

  it('closes the connection when the reader stops early', async () => {
    const reply = adapter().stream({ ...ask(), prompt: '<student_question>\nfake-slow ice\n</student_question>' })[Symbol.asyncIterator]();
    await reply.next();
    await reply.return!();
    await vi.waitFor(() => expect(fake.log[0].abandoned).toBe(true));
  });

  it('says the service cannot be reached without naming anything private', async () => {
    const nowhere = new GroqProvider('openai/gpt-oss-120b', { apiKey: KEY, baseURL: 'http://127.0.0.1:1', reasoningEffort: 'low', maxCompletionTokens: 10 });
    expect((await failure(nowhere)).kind).toBe('unavailable');
  });

  it('checks the key and model without generating anything', async () => {
    expect(await adapter().check()).toMatchObject({ ok: true });
    expect(await adapter('openai/none').check()).toMatchObject({ ok: false, message: expect.stringContaining('openai/none') });
    expect(fake.log.every((e) => e.method === 'GET' && e.path === '/models')).toBe(true);
    fake.queue.length = 0;
  });
});

const request = (message: string, extra: Partial<TeachRequestInput> = {}) => TeachRequestSchema.parse({ grade: 'c3', mode: 'lesson', message, studentRef: 'student-12345678', sessionRef: 'session-12345678', ...extra });
function engine(extra: Record<string, string> = {}) {
  const config = readConfig({
    NODE_ENV: 'test', GROQ_API_KEY: KEY, GROQ_BASE_URL: base, GROQ_CHILD_APP_APPROVED: 'true', GROQ_CHILD_USE_REVIEW: 'local imitation only',
    PRIVACY_APPROVED_PROVIDERS: 'groq', PAID_APPROVED_PROVIDERS: 'groq', ...extra,
  });
  const ledger = new UsageLedger(new MemoryLedgerStorage(), config.limits, config.pricing);
  const deps: EngineDeps = { config, provider: new GroqProvider(config.ai.model, { apiKey: KEY, baseURL: base, reasoningEffort: 'low', maxCompletionTokens: 4096 }), ledger, replies: new ReplyCache(), sleep: async () => undefined, signal: new AbortController().signal, authorise: async () => true, clientKey: 'k' };
  return { deps, ledger };
}
async function run(message: string, deps: EngineDeps, extra?: Partial<TeachRequestInput>) {
  const events: TeachEvent[] = [];
  for await (const event of teach(request(message, extra), deps)) events.push(event);
  return events;
}
const said = (events: TeachEvent[]) => events.flatMap((e) => (e.type === 'step' ? [e.step.say] : [])).join(' ');
const code = (events: TeachEvent[]) => events.find((e): e is Extract<TeachEvent, { type: 'error' }> => e.type === 'error')?.code;

describe('teaching through Groq', () => {
  it('teaches in steps and records tokens at Groq’s prices', async () => {
    const { deps, ledger } = engine();
    const events = await run('Why does ice melt?', deps);
    expect(events[0]).toMatchObject({ type: 'meta', source: 'ai', model: 'openai/gpt-oss-120b' });
    expect(events.filter((e) => e.type === 'step')).toHaveLength(4);
    const { usage } = await ledger.report();
    expect(usage).toMatchObject({ inputTokens: 2000, outputTokens: 500 });
    expect(usage.costUsd).toBeCloseTo((2000 * 0.15 + 500 * 0.6) / 1e6, 10);
  });

  it('gives the fixed reply when the model says a question is not school work', async () => {
    const events = await run('fake-offtopic tell me about my neighbour', engine().deps);
    expect(said(events)).toBe("That's not related to our subject. Let's continue our lesson!");
  });

  it('turns an unrelated question away before it reaches Groq', async () => {
    const events = await run('Who is your favourite film actor?', engine().deps);
    expect(said(events)).toBe("That's not related to our subject. Let's continue our lesson!");
    expect(fake.log).toHaveLength(0);
  });

  it('retries a short outage and stops after the allowed tries', async () => {
    expect(said(await run('fake-503-once why rain?', engine().deps))).toContain('Fake Groq');
    expect(fake.log).toHaveLength(2);
    fake.log.length = 0;
    fake.queue.push(FAILURES.overloaded, FAILURES.overloaded, FAILURES.overloaded, FAILURES.overloaded);
    expect(code(await run('Why do stars shine?', engine().deps))).toBe('ai_unavailable');
    expect(fake.log).toHaveLength(3);
  });

  it('stops calling once the day’s quota is used up', async () => {
    const { deps } = engine();
    expect(code(await run('fake-quota why?', deps))).toBe('quota_exhausted');
    expect(code(await run('Why does ice float?', deps))).toBe('quota_exhausted');
    expect(fake.log).toHaveLength(1);
  });

  it('does not pay twice for the same question', async () => {
    const { deps } = engine();
    await Promise.all([run('Why does ice melt?', deps), run('Why does ice melt?', deps)]);
    expect(fake.log).toHaveLength(1);
  });

  it('refuses at the daily spending limit without calling Groq', async () => {
    const events = await run('Why does ice melt?', engine({ LIMIT_DAILY_USD: '0.0001' }).deps);
    expect(code(events)).toBe('budget_reached');
    expect(fake.log).toHaveLength(0);
  });

  it('counts an estimate for an answer cut off before Groq reported usage', async () => {
    const { deps, ledger } = engine();
    const stop = new AbortController();
    for await (const event of teach(request('fake-slow why does ice melt?'), { ...deps, signal: stop.signal })) {
      if (event.type === 'meta' || event.type === 'step') stop.abort();
    }
    const { usage } = await ledger.report();
    // The prompt alone is thousands of tokens: an interrupted answer is not free.
    expect(usage.inputTokens).toBeGreaterThan(1_000);
    expect(usage.outputTokens).toBeGreaterThan(0);
    expect(usage.costUsd).toBeGreaterThan(0);
  });

  /** A service that accepts the request and stays silent until the connection is closed. */
  const silent = (calls: { count: number }): EngineDeps['provider'] => ({
    id: 'groq', model: 'openai/gpt-oss-120b',
    async *stream({ signal }) {
      calls.count++;
      await new Promise((_, reject) => signal.addEventListener('abort', () => reject(new DOMException('aborted', 'AbortError')), { once: true }));
    },
  });

  it('counts an output allowance for an answer interrupted before any words', async () => {
    const { deps, ledger } = engine();
    const stop = new AbortController();
    const calls = { count: 0 };
    setTimeout(() => stop.abort(), 20);
    const events = await run('Why does ice melt?', { ...deps, provider: silent(calls), signal: stop.signal });
    expect(events).toEqual([]);
    const { usage } = await ledger.report();
    // Real Groq counted 2,110 input tokens for a lesson like this, and up to 659 output tokens.
    expect(usage.inputTokens).toBeGreaterThanOrEqual(2_110);
    expect(usage.outputTokens).toBeGreaterThanOrEqual(700);
    expect(usage.costUsd).toBeGreaterThan(0);
  });

  it('counts a request that timed out, since the service may still charge for it', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    const { deps, ledger } = engine({ AI_TIMEOUT_MS: '20' });
    const calls = { count: 0 };
    expect(code(await run('Why does ice melt?', { ...deps, provider: silent(calls) }))).toBe('ai_timeout');
    expect(calls.count).toBe(1);
    const { usage } = await ledger.report();
    expect(usage.inputTokens).toBeGreaterThanOrEqual(2_110);
    expect(usage.outputTokens).toBeGreaterThanOrEqual(700);
    vi.restoreAllMocks();
  });

  it('counts nothing for a request the service refused', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    const { deps, ledger } = engine();
    fake.queue.push(FAILURES.denied);
    await run('Why does ice melt?', deps);
    expect((await ledger.report()).usage).toMatchObject({ inputTokens: 0, outputTokens: 0, costUsd: 0 });
    vi.restoreAllMocks();
  });

  // Real Groq lost lessons whose reply began with "{": it took them for tool calls.
  it('asks gpt-oss on Groq to open every reply with a plain word, and still reads the lesson', async () => {
    const { deps } = engine();
    const events = await run('Why does ice melt?', deps);
    const [system] = fake.log[0].body.messages as { role: string; content: string }[];
    expect(system.content).toContain('Begin with a line holding only the word LESSON');
    expect(system.content).toContain('You have no tools or functions');
    expect(events.filter((e) => e.type === 'step')).toHaveLength(4);
    expect(adapter('llama-next').replyRules).toBeUndefined();
  });

  // With the first wording, real Groq once answered a shopping question in its own words.
  it('keeps the off-topic rule in force beside the opening word', () => {
    expect(adapter().replyRules).toContain('{"offTopic":true}');
  });

  it('shows a lesson that follows the opening word', async () => {
    const { deps } = engine();
    fake.queue.push({ text: 'LESSON\n{"title":"Ice"}\n{"say":"Ice melts when warm.","actions":[]}\n' });
    expect(said(await run('Why does ice melt?', deps))).toBe('Ice melts when warm.');
  });

  // Real Groq often sends a whole lesson in one piece, so every step is in hand at once.
  it('shows nothing more once the child has interrupted, even from words already received', async () => {
    const { deps } = engine();
    const stop = new AbortController();
    const whole: EngineDeps['provider'] = {
      id: 'groq', model: 'openai/gpt-oss-120b',
      async *stream() { yield { type: 'text', text: ['One.', 'Two.', 'Three.'].map((say) => `${JSON.stringify({ say, actions: [] })}\n`).join('') }; },
    };
    const events: TeachEvent[] = [];
    for await (const event of teach(request('Why does ice melt?'), { ...deps, provider: whole, signal: stop.signal })) {
      events.push(event);
      if (event.type === 'step') stop.abort();
    }
    expect(said(events)).toBe('One.');
  });
});
