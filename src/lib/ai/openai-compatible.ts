import { AIError, type AIChunk, type AIProvider, type AIRequest } from './types';

/**
 * Adapter for any server that implements the OpenAI chat completions streaming
 * API, including self-hosted models. Used for non-Claude providers.
 */
export class OpenAICompatibleProvider implements AIProvider {
  readonly id = 'openai-compatible' as const;

  constructor(readonly model: string, private readonly options: { baseURL: string; apiKey?: string }) {}

  async *stream({ system, prompt, maxTokens, signal }: AIRequest): AsyncIterable<AIChunk> {
    let response: Response;
    try {
      response = await fetch(`${this.options.baseURL.replace(/\/$/, '')}/chat/completions`, {
        method: 'POST',
        signal,
        headers: {
          'content-type': 'application/json',
          ...(this.options.apiKey ? { authorization: `Bearer ${this.options.apiKey}` } : {}),
        },
        body: JSON.stringify({
          model: this.model,
          max_tokens: maxTokens,
          stream: true,
          stream_options: { include_usage: true },
          messages: [{ role: 'system', content: system }, { role: 'user', content: prompt }],
        }),
      });
    } catch (error) {
      if (signal.aborted) throw error;
      throw new AIError('unavailable', 'Could not reach the AI service.');
    }
    if (!response.ok || !response.body) {
      if (response.status === 401 || response.status === 403) throw new AIError('auth', 'The AI key was rejected.');
      if (response.status === 429) throw new AIError('rate_limited', 'The AI service is busy.');
      if (response.status === 400 || response.status === 404) throw new AIError('bad_request', `The AI request was rejected (${response.status}).`);
      throw new AIError('unavailable', `The AI service returned an error (${response.status}).`);
    }
    const decoder = new TextDecoder();
    let pending = '';
    for await (const bytes of response.body as unknown as AsyncIterable<Uint8Array>) {
      pending += decoder.decode(bytes, { stream: true });
      const lines = pending.split('\n');
      pending = lines.pop() ?? '';
      for (const line of lines) {
        if (!line.startsWith('data:')) continue;
        const data = line.slice(5).trim();
        if (!data || data === '[DONE]') continue;
        let parsed: { choices?: { delta?: { content?: string }; finish_reason?: string }[]; usage?: { prompt_tokens: number; completion_tokens: number } };
        try { parsed = JSON.parse(data); } catch { continue; }
        const text = parsed.choices?.[0]?.delta?.content;
        if (text) yield { type: 'text', text };
        if (parsed.choices?.[0]?.finish_reason === 'content_filter') throw new AIError('refusal', 'The model declined to answer.');
        if (parsed.usage) yield { type: 'usage', inputTokens: parsed.usage.prompt_tokens, outputTokens: parsed.usage.completion_tokens };
      }
    }
  }
}
