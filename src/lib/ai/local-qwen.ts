import { AIError, type AIChunk, type AIProvider, type AIRequest } from './types';

/**
 * The owner's own Qwen model on their Mac (Qwen2.5-0.5B-Instruct, run by ~/Desktop/Rosatom/start.sh with
 * FastAPI at http://127.0.0.1:8000). It answers POST /api/chat { message, mode, temperature, max_tokens }
 * with { answer }. It is free and nothing leaves the computer. That server keeps its own short system
 * prompt, so this app's instructions go at the top of the message.
 */
export class LocalQwenProvider implements AIProvider {
  readonly id = 'local-qwen' as const;
  readonly model = 'qwen2.5-0.5b-instruct (local)';

  constructor(private readonly baseURL: string, private readonly fetcher: typeof fetch = fetch) {}

  async *stream({ system, prompt, maxTokens, signal }: AIRequest): AsyncIterable<AIChunk> {
    const message = `${system}\n\n${prompt}`.slice(0, 6000);
    let response: Response;
    try {
      response = await this.fetcher(`${this.baseURL.replace(/\/$/, '')}/api/chat`, {
        method: 'POST',
        signal,
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ message, mode: 'education', temperature: 0.3, max_tokens: Math.max(32, Math.min(1024, maxTokens)) }),
      });
    } catch (error) {
      if (signal.aborted) throw error;
      throw new AIError('unavailable', 'The local Qwen model is not running.');
    }
    if (response.status === 503) throw new AIError('unavailable', 'The local Qwen model is still loading.');
    if (!response.ok) throw new AIError('unavailable', `The local Qwen model returned an error (${response.status}).`);
    const body = await response.json().catch(() => null) as { answer?: unknown } | null;
    const text = typeof body?.answer === 'string' ? body.answer.trim() : '';
    if (!text) throw new AIError('unavailable', 'The local Qwen model gave an empty answer.');
    yield { type: 'text', text };
  }

  async check(signal?: AbortSignal) {
    try {
      const response = await this.fetcher(`${this.baseURL.replace(/\/$/, '')}/health`, { signal });
      const body = await response.json().catch(() => null) as { ready?: boolean } | null;
      return body?.ready ? { ok: true, message: 'The local Qwen model is ready.' } : { ok: false, message: 'The local Qwen model is still loading.' };
    } catch {
      return { ok: false, message: 'The local Qwen model is not running. Start it with ~/Desktop/Rosatom/start.sh.' };
    }
  }
}
