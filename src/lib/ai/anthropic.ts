import Anthropic from '@anthropic-ai/sdk';
import { AIError, type AIChunk, type AIProvider, type AIRequest } from './types';

export type Effort = 'low' | 'medium' | 'high';

/** Models that accept server-side refusal fallbacks. */
const FALLBACK_MODELS = /^claude-(opus-5|opus-5-5|sonnet-5-5|fable-5-1|fable-5-2)$/;
const NO_EFFORT = /^claude-(haiku-4-5|sonnet-4-5|opus-4-1|3)/;

export class AnthropicProvider implements AIProvider {
  readonly id = 'anthropic' as const;
  private readonly client: Anthropic;

  constructor(readonly model: string, private readonly options: { apiKey: string; baseURL?: string; effort: Effort }) {
    this.client = new Anthropic({ apiKey: options.apiKey, baseURL: options.baseURL, maxRetries: 1 });
  }

  async *stream({ system, prompt, maxTokens, signal }: AIRequest): AsyncIterable<AIChunk> {
    try {
      const stream = this.client.beta.messages.stream(
        {
          model: this.model,
          max_tokens: maxTokens,
          system: [{ type: 'text', text: system, cache_control: { type: 'ephemeral' } }],
          messages: [{ role: 'user', content: prompt }],
          // Low effort keeps the wait for the first teaching step short.
          ...(NO_EFFORT.test(this.model) ? {} : { output_config: { effort: this.options.effort } }),
          ...(FALLBACK_MODELS.test(this.model)
            ? { betas: ['server-side-fallback-2026-07-01'], fallbacks: 'default' as const }
            : {}),
        },
        { signal },
      );
      let inputTokens = 0;
      for await (const event of stream) {
        if (event.type === 'message_start') {
          const usage = event.message.usage;
          inputTokens = usage.input_tokens + (usage.cache_read_input_tokens ?? 0) + (usage.cache_creation_input_tokens ?? 0);
          yield { type: 'usage', inputTokens, outputTokens: 0 };
        } else if (event.type === 'content_block_delta' && event.delta.type === 'text_delta') {
          yield { type: 'text', text: event.delta.text };
        }
      }
      const final = await stream.finalMessage();
      yield { type: 'usage', inputTokens, outputTokens: final.usage.output_tokens };
      if (final.stop_reason === 'refusal') throw new AIError('refusal', 'The model declined to answer.');
    } catch (error) {
      throw toAIError(error, signal);
    }
  }
}

function toAIError(error: unknown, signal: AbortSignal): unknown {
  if (signal.aborted || error instanceof AIError) return error;
  if (error instanceof Anthropic.AuthenticationError || error instanceof Anthropic.PermissionDeniedError) return new AIError('auth', 'The AI key was rejected.');
  if (error instanceof Anthropic.RateLimitError) return new AIError('rate_limited', 'The AI service is busy.');
  if (error instanceof Anthropic.NotFoundError || error instanceof Anthropic.BadRequestError) return new AIError('bad_request', `The AI request was rejected: ${error.message}`);
  if (error instanceof Anthropic.APIError) return new AIError('unavailable', `The AI service returned an error${error.status ? ` (${error.status})` : ''}.`);
  return new AIError('unavailable', 'Could not reach the AI service.');
}
