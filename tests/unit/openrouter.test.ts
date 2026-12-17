/** The OpenRouter adapter, with a stand-in for the network: no real request is made and no real key is used. */
import { afterEach, describe, expect, it, vi } from 'vitest';
import { OpenRouterProvider } from '@/lib/ai/openrouter';
import { AIError, type AIChunk } from '@/lib/ai/types';

afterEach(() => vi.unstubAllGlobals());

const encoder = new TextEncoder();
const sse = (lines: string[]) => new Response(new ReadableStream({ start(c) { for (const l of lines) c.enqueue(encoder.encode(l)); c.close(); } }), { status: 200, headers: { 'content-type': 'text/event-stream' } });

function network(reply: Response) {
  const fetcher = vi.fn(async (...args: [string | URL | Request, RequestInit?]) => { void args; return reply; });
  vi.stubGlobal('fetch', fetcher);
  return fetcher;
}
async function run(provider: OpenRouterProvider): Promise<AIChunk[]> {
  const out: AIChunk[] = [];
  for await (const chunk of provider.stream({ system: 'Be kind.', prompt: 'Why does ice melt?', maxTokens: 500, signal: new AbortController().signal })) out.push(chunk);
  return out;
}
const failure = async (reply: Response) => { network(reply); return run(new OpenRouterProvider('google/gemma-4-31b-it:free', { apiKey: 'sk-or-test' })).then(() => null, (e: unknown) => e as AIError); };
const json = (status: number, message: string, headers: Record<string, string> = {}) => new Response(JSON.stringify({ error: { message } }), { status, headers });

describe('OpenRouterProvider', () => {
  it('sends to openrouter.ai with a bearer key and the optional app headers', async () => {
    const fetcher = network(sse(['data: {"choices":[{"delta":{"content":"Hi"}}]}\n\n', 'data: [DONE]\n\n']));
    await run(new OpenRouterProvider('google/gemma-4-31b-it:free', { apiKey: 'sk-or-test', referer: 'https://example.test', title: 'AI Visual Teacher' }));
    expect(fetcher).toHaveBeenCalledOnce();
    const [url, init] = fetcher.mock.calls[0];
    expect(String(url)).toBe('https://openrouter.ai/api/v1/chat/completions');
    const headers = new Headers(init?.headers);
    expect(headers.get('Authorization')).toBe('Bearer sk-or-test');
    expect(headers.get('HTTP-Referer')).toBe('https://example.test');
    expect(headers.get('X-Title')).toBe('AI Visual Teacher');
    expect(JSON.parse(String(init?.body))).toMatchObject({ model: 'google/gemma-4-31b-it:free', stream: true, messages: [{ role: 'system', content: 'Be kind.' }, { role: 'user', content: 'Why does ice melt?' }] });
  });

  it('leaves the app headers out when they are not set, and has its own id', async () => {
    const fetcher = network(sse(['data: [DONE]\n\n']));
    const provider = new OpenRouterProvider('m:free', { apiKey: 'sk-or-test' });
    await run(provider);
    expect(provider.id).toBe('openrouter');
    const headers = new Headers(fetcher.mock.calls[0][1]?.headers);
    expect(headers.has('HTTP-Referer')).toBe(false);
    expect(headers.has('X-Title')).toBe(false);
  });

  it('reads a streamed reply, comment lines and the usage count', async () => {
    network(sse([
      ': OPENROUTER PROCESSING\n\n',
      'data: {"choices":[{"delta":{"content":"Ice "}}]}\n\ndata: {"choices":[{"delta":{"con',
      'tent":"melts."}}]}\n\n',
      'data: {"choices":[],"usage":{"prompt_tokens":12,"completion_tokens":4}}\n\n', 'data: [DONE]\n\n',
    ]));
    const chunks = await run(new OpenRouterProvider('m:free', { apiKey: 'sk-or-test' }));
    expect(chunks).toEqual([{ type: 'text', text: 'Ice ' }, { type: 'text', text: 'melts.' }, { type: 'usage', inputTokens: 12, outputTokens: 4 }]);
  });

  it('turns an error in the middle of a stream into an outage', async () => {
    network(sse(['data: {"error":{"message":"Provider disconnected"}}\n\n']));
    await expect(run(new OpenRouterProvider('m:free', { apiKey: 'sk-or-test' }))).rejects.toMatchObject({ kind: 'unavailable' });
  });

  it('tells today’s free allowance (use another provider) from a minute limit (try soon)', async () => {
    const reset = Date.now() + 3 * 3_600_000;
    const day = await failure(json(429, 'Rate limit exceeded: free-models-per-day. Add 10 credits to unlock 1000 free model requests per day', { 'x-ratelimit-reset': String(reset) }));
    expect(day).toMatchObject({ kind: 'quota_exhausted' });
    expect(day?.retryAfterMs).toBeGreaterThan(2.9 * 3_600_000);
    const minute = await failure(json(429, 'Rate limit exceeded: free-models-per-min', { 'retry-after': '12' }));
    expect(minute).toMatchObject({ kind: 'rate_limited', retryAfterMs: 12_000 });
    expect(await failure(json(429, 'Provider returned error'))).toMatchObject({ kind: 'rate_limited' });
  });

  it.each([
    [401, 'auth'], [403, 'auth'], [402, 'quota_exhausted'], [404, 'model_unavailable'], [400, 'bad_request'], [408, 'timeout'], [502, 'unavailable'], [503, 'unavailable'],
  ])('maps status %i to %s', async (status, kind) => {
    expect(await failure(json(status, 'x'))).toMatchObject({ kind });
  });

  it('treats a question flagged by moderation as a refusal, not a key problem', async () => {
    const flagged = new Response(JSON.stringify({ error: { message: 'flagged', metadata: { reasons: ['x'] } } }), { status: 403 });
    expect(await failure(flagged)).toMatchObject({ kind: 'refusal' });
  });

  it('says it could not reach the service when the network fails, and never puts the key in a message', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => { throw new TypeError('fetch failed'); }));
    const error = await run(new OpenRouterProvider('m:free', { apiKey: 'sk-or-secret' })).then(() => null, (e: unknown) => e as AIError);
    expect(error).toMatchObject({ kind: 'unavailable' });
    expect(error?.message).not.toContain('sk-or-secret');
  });
});
