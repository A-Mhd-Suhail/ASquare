export interface AIRequest {
  system: string;
  prompt: string;
  maxTokens: number;
  signal: AbortSignal;
  /** More thought for work where a wrong answer matters. The provider's own setting when absent. */
  effort?: 'medium';
}

export type AIChunk =
  | { type: 'text'; text: string }
  | { type: 'usage'; inputTokens: number; outputTokens: number };

/** What the service itself says is left of the account's allowance. */
export interface Allowance { requestsPerDay: number; requestsLeft: number; tokensPerMinute: number; tokensLeft: number }

export type AIErrorKind =
  | 'auth' | 'bad_request' | 'model_unavailable' | 'refusal' | 'timeout' | 'unavailable'
  /** Too many requests in a short time. Worth trying again shortly. */
  | 'rate_limited'
  /** The day's allowance is used up. Trying again soon cannot help. */
  | 'quota_exhausted';

export class AIError extends Error {
  /** How long the service asked us to wait. */
  readonly retryAfterMs?: number;
  /** Raised by this app's own call caps, not by the provider. */
  readonly local: boolean;

  constructor(readonly kind: AIErrorKind, message: string, options: { retryAfterMs?: number; local?: boolean } = {}) {
    super(message);
    this.name = 'AIError';
    this.retryAfterMs = options.retryAfterMs;
    this.local = options.local ?? false;
  }
}

export type ProviderId = 'groq' | 'gemini' | 'openrouter' | 'anthropic' | 'openai-compatible' | 'local-qwen' | 'mock';

/** Replaceable AI vendor adapter. The rest of the app only knows this interface. */
export interface AIProvider {
  readonly id: ProviderId;
  readonly model: string;
  /** Instructions this model needs beyond the app's own for its replies to arrive. */
  readonly replyRules?: string;
  /** Filled from the last answer, where the service reports it. */
  readonly allowance?: Allowance;
  /** Makes at most one request to the service per call. Retrying is the engine's decision. */
  stream(request: AIRequest): AsyncIterable<AIChunk>;
  /** Confirms the key and model without generating anything, where the service allows it. */
  check?(signal?: AbortSignal): Promise<{ ok: boolean; message: string }>;
}
