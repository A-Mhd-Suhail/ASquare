/** Contract tests for the real Gemini adapter against a local imitation of Google's API. No key, no network. */
import type { AddressInfo } from 'node:net';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { GeminiProvider } from '@/lib/ai/gemini';
import { AIError, type AIChunk } from '@/lib/ai/types';
// A plain JavaScript test double, shared with the browser tests.
import { createFakeGemini, FAILURES as RAW_FAILURES } from '../fakes/gemini-fake.mjs';

const FAILURES: Record<string, unknown[]> = RAW_FAILURES;
const fake = createFakeGemini();
let base = '';
beforeAll(async () => {
  await new Promise<void>((r) => fake.server.listen(0, '127.0.0.1', r));
  base = `http://127.0.0.1:${(fake.server.address() as AddressInfo).port}`;
});
afterAll(() => { fake.server.closeAllConnections(); fake.server.close(); });
beforeEach(() => { fake.log.length = 0; fake.queue.length = 0; });

const make = (model = 'gemini-3.8-flash') => new GeminiProvider(model, { apiKey: 'test-key-not-real', baseURL: base, thinkingLevel: 'low' });
async function collect(provider = make(), signal = new AbortController().signal) {
  const chunks: AIChunk[] = [];
  for await (const chunk of provider.stream({ system: 'SYSTEM', prompt: 'Class: Class 2 (x)\n<student_question>\nstars\n</student_question>', maxTokens: 900, signal })) chunks.push(chunk);
  return chunks;
}
const failure = (provider = make()) => collect(provider).then(() => { throw new Error('expected a failure'); }, (e: AIError) => e);

describe('Gemini adapter', () => {
  it('asks for a private, streamed, strictly filtered reply from the configured model', async () => {
    await collect();
    expect(fake.log).toHaveLength(1);
    const { path, headers, body } = fake.log[0];
    expect(path).toBe('/v1beta/interactions');
    expect(headers['x-goog-api-key']).toBe('test-key-not-real');
    expect(body).toMatchObject({
      model: 'gemini-3.8-flash', stream: true, store: false, system_instruction: 'SYSTEM',
      generation_config: { thinking_level: 'low', max_output_tokens: 900 },
    });
    expect(body.input).toContain('stars');
    expect(body.safety_settings).toEqual(['hate_speech', 'dangerous_content', 'harassment', 'sexually_explicit'].map((type) => ({ type, threshold: 'block_low_and_above' })));
    for (const removed of ['temperature', 'top_p', 'top_k', 'tools', 'previous_interaction_id']) expect(JSON.stringify(body)).not.toContain(`"${removed}"`);
  });

  it('streams the text and counts thinking tokens as output', async () => {
    const chunks = await collect();
    const text = chunks.map((c) => (c.type === 'text' ? c.text : '')).join('');
    expect(text).toContain('Fake Gemini for Class 2');
    expect(chunks.filter((c) => c.type === 'text').length).toBeGreaterThan(3);
    expect(chunks.at(-1)).toEqual({ type: 'usage', inputTokens: 1800, outputTokens: 500 });
  });

  it.each([
    ['quota', 'quota_exhausted'], ['rate', 'rate_limited'], ['overloaded', 'unavailable'], ['missingModel', 'model_unavailable'],
    ['denied', 'auth'], ['invalid', 'bad_request'], ['safety', 'refusal'],
  ])('maps a %s response to %s, after exactly one request', async (name, kind) => {
    fake.queue.push(FAILURES[name]);
    const error = await failure();
    expect(error).toBeInstanceOf(AIError);
    expect(error.kind).toBe(kind);
    expect(fake.log, 'the SDK must not retry on its own').toHaveLength(1);
  });

  // Google's servers also answer in the older Google RPC shape, wrapped in a list.
  const rpc = (status: number, name: string, message: string, details: unknown[] = []) => ({ status, raw: [{ error: { code: status, message, status: name, details } }] });
  const quota = (quotaId: string) => ({ '@type': 'type.googleapis.com/google.rpc.QuotaFailure', violations: [{ quotaId }] });

  it('recognises an invalid key exactly as Google reports it', async () => {
    // Captured from the real service on 1 December 2026 using a deliberately invalid key.
    fake.queue.push(rpc(400, 'INVALID_ARGUMENT', 'API key not valid. Please pass a valid API key.', [{ '@type': 'type.googleapis.com/google.rpc.ErrorInfo', reason: 'API_KEY_INVALID', domain: 'googleapis.com' }]));
    expect((await failure()).kind).toBe('auth');
  });

  it('tells a used up daily quota from a short rate limit in that shape', async () => {
    fake.queue.push(rpc(429, 'RESOURCE_EXHAUSTED', 'You exceeded your current quota.', [quota('GenerateRequestsPerDayPerProjectPerModel-FreeTier')]));
    expect((await failure()).kind).toBe('quota_exhausted');
    fake.queue.push(rpc(429, 'RESOURCE_EXHAUSTED', 'You exceeded your current quota.', [quota('GenerateRequestsPerMinutePerProjectPerModel-FreeTier'), { '@type': 'type.googleapis.com/google.rpc.RetryInfo', retryDelay: '37s' }]));
    const limited = await failure();
    expect(limited.kind).toBe('rate_limited');
    expect(limited.retryAfterMs).toBe(37_000);
  });

  it.each([[404, 'NOT_FOUND', 'model_unavailable'], [403, 'PERMISSION_DENIED', 'auth'], [503, 'UNAVAILABLE', 'unavailable'], [400, 'INVALID_ARGUMENT', 'bad_request']])('maps HTTP %i %s to %s', async (status, name, kind) => {
    fake.queue.push(rpc(status, name, 'something happened'));
    expect((await failure()).kind).toBe(kind);
  });

  it('names the model when it is not available', async () => {
    fake.queue.push(FAILURES.missingModel);
    expect((await failure(make('gemini-9-imaginary'))).message).toContain('gemini-9-imaginary');
  });

  it('passes on how long to wait after a rate limit', async () => {
    fake.queue.push(FAILURES.rate);
    expect((await failure()).retryAfterMs).toBe(1000);
  });

  it.each([
    [{ code: 'safety', message: 'blocked' }, 'refusal'],
    [{ code: 'prohibited_content', message: 'blocked' }, 'refusal'],
    [{ code: 'quota_exceeded', message: 'daily' }, 'quota_exhausted'],
    [{ code: 'api_error', message: 'boom' }, 'unavailable'],
  ])('reports a mid stream error %o as %s', async (error, kind) => {
    fake.queue.push({ events: [['error', { event_type: 'error', error }]] });
    expect((await failure()).kind).toBe(kind);
  });

  it('treats a failed interaction and a cut off stream as unavailable', async () => {
    fake.queue.push({ events: [['interaction.completed', { event_type: 'interaction.completed', interaction: { id: 'i', status: 'failed' } }]] });
    expect((await failure()).kind).toBe('unavailable');
    fake.queue.push({ events: [['interaction.created', { event_type: 'interaction.created', interaction: { id: 'i', status: 'in_progress' } }]] });
    expect((await failure()).kind).toBe('unavailable');
  });

  it('reports an unreachable server', async () => {
    const offline = new GeminiProvider('gemini-3.8-flash', { apiKey: 'k', baseURL: 'http://127.0.0.1:1', thinkingLevel: 'low' });
    expect((await failure(offline)).kind).toBe('unavailable');
  });

  it('never puts the key in an error message', async () => {
    fake.queue.push([403, 'permission_denied', 'API key test-key-not-real is not valid.']);
    expect((await failure()).message).not.toContain('test-key-not-real');
  });

  it('says why a request was not accepted, with the key removed', async () => {
    fake.queue.push([400, 'parameter_unknown', 'Unknown parameter safety_settings for key test-key-not-real']);
    const { message } = await failure();
    expect(message).toContain('Unknown parameter safety_settings');
    expect(message).toContain('[key]');
    expect(message).not.toContain('test-key-not-real');
  });

  it('checks the key and model without generating anything', async () => {
    expect(await make().check()).toEqual({ ok: true, message: 'The key works and gemini-3.8-flash is available to it.' });
    const bad = await make('imaginary-model').check();
    expect(bad.ok).toBe(false);
    expect(bad.message).toContain('imaginary-model');
    expect(bad.message).toContain('not available');
    expect(fake.log.every((entry: { method: string }) => entry.method === 'GET')).toBe(true);
  });
});
