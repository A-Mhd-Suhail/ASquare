/** The owner's local Qwen model: private addresses only, off on a live site unless named, and a quiet fallback. */
import { describe, expect, it } from 'vitest';
import { LocalQwenProvider } from '@/lib/ai/local-qwen';
import { askLocal, localAIUrl } from '@/lib/server/local-ai';

describe('local Qwen provider', () => {
  it('is on by itself only while developing, and only at a private address', () => {
    expect(localAIUrl({ NODE_ENV: 'development' })).toBe('http://127.0.0.1:8000');
    expect(localAIUrl({ NODE_ENV: 'production' })).toBeNull();
    expect(localAIUrl({ NODE_ENV: 'production', LOCAL_AI_URL: 'http://192.168.1.20:8000' })).toBe('http://192.168.1.20:8000');
    expect(localAIUrl({ NODE_ENV: 'development', LOCAL_AI_URL: 'https://api.example.com' })).toBeNull();
    expect(localAIUrl({ NODE_ENV: 'development', LOCAL_AI_ENABLED: 'false' })).toBeNull();
  });

  it('sends the instructions and question to /api/chat and reads the answer', async () => {
    let sent: { url: string; body: Record<string, unknown> } | null = null;
    const fetcher = (async (url: string, init: RequestInit) => { sent = { url, body: JSON.parse(String(init.body)) }; return Response.json({ answer: ' Notes here ' }); }) as unknown as typeof fetch;
    const text = await askLocal('Write notes.', 'Board: 1/2', 200, { env: { NODE_ENV: 'development' }, fetcher });
    expect(text).toBe('Notes here');
    expect(sent!.url).toBe('http://127.0.0.1:8000/api/chat');
    expect(sent!.body).toMatchObject({ mode: 'education', max_tokens: 200 });
    expect(String(sent!.body.message)).toContain('Write notes.\n\nBoard: 1/2');
  });

  it('gives null when the model is not running or still loading, so the app uses its own rules', async () => {
    const down = (async () => { throw new TypeError('fetch failed'); }) as unknown as typeof fetch;
    expect(await askLocal('a', 'b', 100, { env: { NODE_ENV: 'development' }, fetcher: down })).toBeNull();
    const loading = (async () => new Response('{}', { status: 503 })) as unknown as typeof fetch;
    expect(await askLocal('a', 'b', 100, { env: { NODE_ENV: 'development' }, fetcher: loading })).toBeNull();
    expect(await askLocal('a', 'b', 100, { env: { NODE_ENV: 'production' }, fetcher: loading })).toBeNull();
    expect((await new LocalQwenProvider('http://127.0.0.1:1', down).check()).ok).toBe(false);
  });
});
