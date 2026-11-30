/**
 * Contract tests for the real AI and voice adapters against a local HTTP server
 * that imitates the documented wire formats. They check what is sent and how
 * responses are read. They are NOT a live integration test: no provider is
 * contacted and no key is used.
 */
import { createServer, type IncomingMessage, type Server, type ServerResponse } from 'node:http';
import type { AddressInfo } from 'node:net';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { AnthropicProvider } from '@/lib/ai/anthropic';
import { OpenAICompatibleProvider } from '@/lib/ai/openai-compatible';
import { AIError, type AIChunk, type AIProvider } from '@/lib/ai/types';
import { synthesise, transcribe } from '@/lib/voice/server';

let server: Server;
let base = '';
let seen: { url: string; headers: IncomingMessage['headers']; body: string }[] = [];
let respond: (res: ServerResponse) => void;

beforeAll(async () => {
  server = createServer((req, res) => {
    const parts: Buffer[] = [];
    req.on('data', (c) => parts.push(c));
    req.on('end', () => { seen.push({ url: req.url!, headers: req.headers, body: Buffer.concat(parts).toString('latin1') }); respond(res); });
  });
  await new Promise<void>((r) => server.listen(0, '127.0.0.1', r));
  base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
});
afterAll(() => { server.closeAllConnections(); server.close(); });
beforeEach(() => { seen = []; });

const sse = (res: ServerResponse, events: [string | null, unknown][]) => {
  res.writeHead(200, { 'content-type': 'text/event-stream' });
  for (const [name, data] of events) res.write(`${name ? `event: ${name}\n` : ''}data: ${typeof data === 'string' ? data : JSON.stringify(data)}\n\n`);
  res.end();
};

const claudeReply = (stopReason: string): [string, unknown][] => [
  ['message_start', { type: 'message_start', message: { id: 'msg_1', type: 'message', role: 'assistant', model: 'claude-opus-5-5', content: [], stop_reason: null, stop_sequence: null, usage: { input_tokens: 40, output_tokens: 1, cache_read_input_tokens: 1000, cache_creation_input_tokens: 0 } } }],
  ['content_block_start', { type: 'content_block_start', index: 0, content_block: { type: 'text', text: '' } }],
  ['content_block_delta', { type: 'content_block_delta', index: 0, delta: { type: 'text_delta', text: '{"title":' } }],
  ['content_block_delta', { type: 'content_block_delta', index: 0, delta: { type: 'text_delta', text: '"Ice"}' } }],
  ['content_block_stop', { type: 'content_block_stop', index: 0 }],
  ['message_delta', { type: 'message_delta', delta: { stop_reason: stopReason, stop_sequence: null }, usage: { output_tokens: 12 } }],
  ['message_stop', { type: 'message_stop' }],
];

async function collect(provider: AIProvider, signal = new AbortController().signal) {
  const chunks: AIChunk[] = [];
  for await (const chunk of provider.stream({ system: 'SYSTEM', prompt: 'PROMPT', maxTokens: 500, signal })) chunks.push(chunk);
  return chunks;
}
const textOf = (chunks: AIChunk[]) => chunks.map((c) => (c.type === 'text' ? c.text : '')).join('');

describe('Anthropic adapter', () => {
  const make = (model = 'claude-opus-5-5') => new AnthropicProvider(model, { apiKey: 'test-key-not-real', baseURL: base, effort: 'low' });

  it('streams text and usage, with caching, low effort and refusal fallback', async () => {
    respond = (res) => sse(res, claudeReply('end_turn'));
    const chunks = await collect(make());
    expect(textOf(chunks)).toBe('{"title":"Ice"}');
    expect(chunks.at(-1)).toEqual({ type: 'usage', inputTokens: 1040, outputTokens: 12 });
    const body = JSON.parse(seen[0].body);
    expect(seen[0].url).toContain('/v1/messages');
    // This SDK version sends an API key as a bearer token.
    expect(seen[0].headers.authorization).toBe('Bearer test-key-not-real');
    expect(seen[0].headers['anthropic-beta']).toContain('server-side-fallback-2026-07-01');
    expect(body).toMatchObject({ model: 'claude-opus-5-5', stream: true, max_tokens: 500, fallbacks: 'default', output_config: { effort: 'low' }, system: [{ type: 'text', text: 'SYSTEM', cache_control: { type: 'ephemeral' } }], messages: [{ role: 'user', content: 'PROMPT' }] });
    expect(body).not.toHaveProperty('temperature');
  });

  it('leaves out options a smaller model does not accept', async () => {
    respond = (res) => sse(res, claudeReply('end_turn'));
    await collect(make('claude-haiku-4-5'));
    const body = JSON.parse(seen[0].body);
    expect(body).not.toHaveProperty('output_config');
    expect(body).not.toHaveProperty('fallbacks');
  });

  it('reports a refusal', async () => {
    respond = (res) => sse(res, claudeReply('refusal'));
    await expect(collect(make())).rejects.toMatchObject({ kind: 'refusal' });
  });

  it.each([[401, 'auth'], [429, 'rate_limited'], [400, 'bad_request'], [529, 'unavailable']])('maps HTTP %i to %s', async (status, kind) => {
    respond = (res) => { res.writeHead(status, { 'content-type': 'application/json', 'retry-after-ms': '1' }); res.end(JSON.stringify({ type: 'error', error: { type: 'x', message: 'nope' } })); };
    const failure = await collect(make()).catch((e) => e);
    expect(failure).toBeInstanceOf(AIError);
    expect(failure.kind).toBe(kind);
  });
});

describe('OpenAI compatible adapter', () => {
  const make = () => new OpenAICompatibleProvider('some-model', { baseURL: `${base}/v1`, apiKey: 'test-key-not-real' });

  it('reads a server sent event stream', async () => {
    respond = (res) => sse(res, [[null, { choices: [{ delta: { content: 'Hel' } }] }], [null, { choices: [{ delta: { content: 'lo' } }] }], [null, { choices: [], usage: { prompt_tokens: 9, completion_tokens: 2 } }], [null, '[DONE]']]);
    const chunks = await collect(make());
    expect(textOf(chunks)).toBe('Hello');
    expect(chunks.at(-1)).toEqual({ type: 'usage', inputTokens: 9, outputTokens: 2 });
    expect(seen[0].url).toBe('/v1/chat/completions');
    expect(seen[0].headers.authorization).toBe('Bearer test-key-not-real');
  });

  it('maps errors and unreachable servers', async () => {
    respond = (res) => { res.writeHead(429); res.end(); };
    await expect(collect(make())).rejects.toMatchObject({ kind: 'rate_limited' });
    await expect(collect(new OpenAICompatibleProvider('m', { baseURL: 'http://127.0.0.1:1' }))).rejects.toMatchObject({ kind: 'unavailable' });
  });
});

describe('server voice adapters', () => {
  const stt = () => ({ provider: 'openai-compatible' as const, baseURL: `${base}/v1`, apiKey: 'k', model: 'stt-model' });

  it('uploads audio for transcription', async () => {
    respond = (res) => { res.writeHead(200, { 'content-type': 'application/json' }); res.end(JSON.stringify({ text: '  why does ice melt  ' })); };
    expect(await transcribe(stt(), new Blob(['abc'], { type: 'audio/webm' }), 'ta', new AbortController().signal)).toBe('why does ice melt');
    expect(seen[0].body).toContain('name="language"\r\n\r\nta');
    expect(seen[0].url).toBe('/v1/audio/transcriptions');
    expect(seen[0].body).toContain('name="model"');
    expect(seen[0].body).toContain('filename="question.webm"');
  });

  it('requests speech and passes audio through', async () => {
    respond = (res) => { res.writeHead(200, { 'content-type': 'audio/wav' }); res.end('RIFF'); };
    const audio = await synthesise({ ...stt(), voice: 'v1' }, 'Hello', 0.9, 'en', new AbortController().signal);
    expect(audio.contentType).toBe('audio/wav');
    expect(JSON.parse(seen[0].body)).toEqual({ model: 'stt-model', voice: 'v1', input: 'Hello', speed: 0.9, response_format: 'wav' });
  });

  it('fails loudly on a bad response', async () => {
    respond = (res) => { res.writeHead(500); res.end(); };
    await expect(transcribe(stt(), new Blob(['a'], { type: 'audio/webm' }), 'en', new AbortController().signal)).rejects.toThrow('500');
  });
});
