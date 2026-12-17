import { OpenAICompatibleProvider } from './openai-compatible';
import { AIError } from './types';

export const OPENROUTER_URL = 'https://openrouter.ai/api/v1';

/**
 * OpenRouter over its OpenAI compatible interface. One account allowance (20 requests a minute and
 * 50 a day on free models) is shared by every ":free" model, so a daily limit and a minute limit are
 * told apart here: the first means "use another provider today", the second "try again shortly".
 * https://openrouter.ai/docs/api-reference/limits
 */
export class OpenRouterProvider extends OpenAICompatibleProvider {
  constructor(model: string, options: { apiKey: string; baseURL?: string; referer?: string; title?: string }) {
    super(model, {
      baseURL: options.baseURL ?? OPENROUTER_URL, apiKey: options.apiKey, id: 'openrouter',
      // Optional: they only name this app on OpenRouter's rankings.
      headers: { ...(options.referer ? { 'HTTP-Referer': options.referer } : {}), ...(options.title ? { 'X-Title': options.title } : {}) },
    });
  }

  protected override async failure(response: Response): Promise<AIError> {
    let message = '';
    let flagged = false;
    try {
      const body = (await response.json()) as { error?: { message?: unknown; metadata?: { reasons?: unknown } } };
      message = typeof body.error?.message === 'string' ? body.error.message : '';
      flagged = Array.isArray(body.error?.metadata?.reasons);
    } catch { /* an error answer with no readable body */ }
    const { status } = response;
    if (status === 401) return new AIError('auth', 'The OpenRouter key was rejected.');
    if (status === 403) return flagged ? new AIError('refusal', 'OpenRouter declined this question.') : new AIError('auth', 'The OpenRouter key was rejected.');
    // No credit left: nothing can be sent today.
    if (status === 402) return new AIError('quota_exhausted', 'OpenRouter has no credit left for this model.');
    if (status === 429) {
      const reset = Number(response.headers.get('x-ratelimit-reset'));
      const seconds = Number(response.headers.get('retry-after'));
      if (/per-day|per day|daily/i.test(message)) {
        const wait = Number.isFinite(reset) && reset > Date.now() ? reset - Date.now() : undefined;
        return new AIError('quota_exhausted', 'OpenRouter’s free allowance for today is used up.', { retryAfterMs: wait });
      }
      return new AIError('rate_limited', 'OpenRouter is busy.', { retryAfterMs: Number.isFinite(seconds) && seconds > 0 ? seconds * 1000 : undefined });
    }
    if (status === 404) return new AIError('model_unavailable', 'OpenRouter has no provider for this model right now.');
    if (status === 400) return new AIError('bad_request', 'OpenRouter rejected the request (400).');
    if (status === 408) return new AIError('timeout', 'OpenRouter timed out.');
    return new AIError('unavailable', `OpenRouter returned an error (${status}).`);
  }
}
