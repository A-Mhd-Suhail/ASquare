import { GoogleGenAI } from '@google/genai';
import { AIError, type AIChunk, type AIProvider, type AIRequest } from './types';

export type ThinkingLevel = 'low' | 'medium' | 'high';

/** Google leaves these filters off by default; a children's lesson needs them strict. */
const SAFETY = (['hate_speech', 'dangerous_content', 'harassment', 'sexually_explicit'] as const)
  .map((type) => ({ type, threshold: 'block_low_and_above' as const }));

const BLOCKED = new Set(['safety', 'prohibited_content', 'jailbreak', 'blocklist', 'recitation', 'spii', 'language', 'image_safety']);

/**
 * Google Gemini through the official SDK's Interactions API. Responses are not
 * stored by Google (`store: false`) and the SDK's own retries are turned off.
 */
export class GeminiProvider implements AIProvider {
  readonly id = 'gemini' as const;
  private readonly client: GoogleGenAI;

  constructor(readonly model: string, private readonly options: { apiKey: string; baseURL?: string; thinkingLevel: ThinkingLevel }) {
    this.client = new GoogleGenAI({
      vertexai: false,
      // The version Google's Interactions documentation uses.
      apiVersion: 'v1beta',
      apiKey: options.apiKey,
      ...(options.baseURL ? { httpOptions: { baseUrl: options.baseURL } } : {}),
    });
  }

  async *stream({ system, prompt, maxTokens, signal }: AIRequest): AsyncIterable<AIChunk> {
    let completed = false;
    try {
      const events = await this.client.interactions.create(
        {
          model: this.model,
          input: prompt,
          system_instruction: system,
          stream: true,
          store: false,
          generation_config: { thinking_level: this.options.thinkingLevel, max_output_tokens: maxTokens },
          safety_settings: SAFETY,
        },
        { signal, retries: { strategy: 'none' } },
      );
      for await (const event of events) {
        if (event.event_type === 'step.delta') {
          if (event.delta.type === 'text') yield { type: 'text', text: event.delta.text };
        } else if (event.event_type === 'error') {
          throw this.failure(undefined, event.error?.code, event.error?.message);
        } else if (event.event_type === 'interaction.completed') {
          const { status, usage } = event.interaction;
          // Thinking is billed as output, so it counts as output here.
          if (usage) yield { type: 'usage', inputTokens: usage.total_input_tokens ?? 0, outputTokens: (usage.total_output_tokens ?? 0) + (usage.total_thought_tokens ?? 0) };
          if (status === 'failed' || status === 'cancelled') throw new AIError('unavailable', 'Gemini could not finish the answer.');
          if (status === 'budget_exceeded') throw new AIError('quota_exhausted', 'Gemini reports that the budget for this project is used up.');
          completed = true;
        }
      }
    } catch (error) {
      if (signal.aborted || error instanceof AIError) throw error;
      throw this.fromThrown(error);
    }
    if (!completed && !signal.aborted) throw new AIError('unavailable', 'The connection to Gemini ended early.');
  }

  async check(signal?: AbortSignal) {
    try {
      await this.client.models.get({ model: this.model, config: { abortSignal: signal ?? AbortSignal.timeout(15_000) } });
      return { ok: true, message: `The key works and ${this.model} is available to it.` };
    } catch (error) {
      return { ok: false, message: this.fromThrown(error).message };
    }
  }

  /** Reads the status, error code and wait time from whatever the SDK threw. */
  private fromThrown(error: unknown): AIError {
    const thrown = error as { status?: number; error?: unknown; body?: unknown; headers?: Headers; message?: string };
    const details = errorBody(thrown?.body) ?? errorBody(thrown?.error) ?? errorBody(thrown?.message) ?? {};
    const header = Number(thrown?.headers?.get?.('retry-after'));
    const extra = details.details ?? [];
    const asked = Number.parseFloat(extra.find((d) => d.retryDelay)?.retryDelay ?? '');
    const waitSeconds = header > 0 ? header : asked > 0 ? asked : undefined;
    // Newer responses carry the reason in `code`; older ones in `status` and `details`.
    const code = typeof details.code === 'string' ? details.code : undefined;
    const reasons = [details.status, ...extra.map((d) => d.reason), ...extra.flatMap((d) => d.violations ?? []).flatMap((v) => [v.quotaId, v.quotaMetric, v.quotaValue ? `limit ${v.quotaValue}` : undefined])].filter(Boolean).join(' ');
    return this.failure(thrown?.status, code, `${details.message ?? thrown?.message ?? ''} ${reasons}`.trim(), waitSeconds === undefined ? undefined : waitSeconds * 1000);
  }

  /**
   * Messages are written here. The service's own words are copied only for a
   * rejected request, where they are needed to fix it, and with the key removed.
   */
  private failure(status?: number, code?: string, detail = '', retryAfterMs?: number): AIError {
    const label = code ?? (status ? `HTTP ${status}` : 'no response');
    if (code === 'quota_exceeded' || status === 402 || (status === 429 && /per ?day|daily/i.test(detail))) {
      // Which quota it was (metric, id, limit) is kept in the server log so the cause can be read later. Never the key.
      const which = detail.replaceAll(this.options.apiKey, '[key]').replace(/\s+/g, ' ').slice(0, 300);
      return new AIError('quota_exhausted', `Gemini's daily quota for this project is used up (${label}). ${which}`.trim());
    }
    if (status === 429 || code === 'rate_limit_exceeded' || code === 'too_many_requests') {
      return new AIError('rate_limited', `Gemini is limiting requests (${label}). ${detail.replaceAll(this.options.apiKey, '[key]').replace(/\s+/g, ' ').slice(0, 300)}`.trim(), { retryAfterMs });
    }
    if (code && BLOCKED.has(code)) return new AIError('refusal', `Gemini's safety filter blocked this (${code}).`);
    if (status === 404 || code === 'model_not_found' || code === 'not_found') {
      return new AIError('model_unavailable', `The Gemini model "${this.model}" is not available to this Google AI Studio project (${label}). Set GEMINI_MODEL to a model the project lists.`);
    }
    if (status === 401 || status === 403 || code === 'permission_denied' || code === 'failed_precondition' || /api.?key|API_KEY_|PERMISSION_DENIED/i.test(detail)) {
      return new AIError('auth', `Google rejected the API key or project (${label}). Check GEMINI_API_KEY in Google AI Studio.`);
    }
    if (status === 400 || code === 'invalid_request' || code === 'parameter_unknown') {
      const reason = detail.replaceAll(this.options.apiKey, '[key]').replace(/\s+/g, ' ').slice(0, 200);
      return new AIError('bad_request', `Gemini did not accept the request for "${this.model}" (${label}): ${reason}`);
    }
    return new AIError('unavailable', `Gemini is not reachable right now (${label}).`);
  }
}

interface ErrorBody {
  code?: unknown;
  status?: string;
  message?: string;
  details?: { reason?: string; retryDelay?: string; violations?: { quotaId?: string; quotaMetric?: string; quotaValue?: string }[] }[];
}

/** Finds the `error` object in a response body, given as text or already parsed, alone or in a list. */
function errorBody(raw: unknown): ErrorBody | undefined {
  let value = raw;
  if (typeof value === 'string') {
    const start = value.search(/[[{]/);
    if (start < 0) return undefined;
    try { value = JSON.parse(value.slice(start)); } catch { return undefined; }
  }
  if (Array.isArray(value)) value = value[0];
  const error = (value as { error?: unknown } | undefined)?.error;
  return error && typeof error === 'object' ? (error as ErrorBody) : undefined;
}
