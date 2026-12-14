import { AIError, type AIChunk, type AIProvider, type AIRequest, type Allowance } from './types';

/** Groq's own count: requests are per day, tokens per minute. https://console.groq.com/docs/rate-limits */
function readAllowance(headers: Headers): Allowance | undefined {
  const read = (name: string) => { const raw = headers.get(`x-ratelimit-${name}`); return raw === null ? NaN : Number(raw); };
  const allowance = { requestsPerDay: read('limit-requests'), requestsLeft: read('remaining-requests'), tokensPerMinute: read('limit-tokens'), tokensLeft: read('remaining-tokens') };
  return Object.values(allowance).every(Number.isFinite) ? allowance : undefined;
}

export type ReasoningEffort = 'low' | 'medium' | 'high';

interface Options {
  apiKey: string;
  baseURL: string;
  reasoningEffort: ReasoningEffort;
  /** The most the model may write, reasoning included. */
  maxCompletionTokens: number;
  /** Sent in free-tier-only mode, so that a paid tier is never asked for. */
  serviceTier?: 'on_demand';
}

interface Usage { prompt_tokens?: number; completion_tokens?: number }
interface Chunk {
  choices?: { delta?: { content?: string | null; refusal?: string | null }; finish_reason?: string | null }[];
  usage?: Usage | null;
  x_groq?: { usage?: Usage | null; error?: string | null } | null;
  error?: { message?: string; type?: string };
}

/** Low enough for dependable sums and facts, high enough to teach in a natural way. */
const TEMPERATURE = 0.5;

/**
 * Groq takes many gpt-oss replies that begin with "{" for tool calls, and returns
 * nothing or only the first line. Opening with a plain word avoids that: seen live
 * on 1 December 2026. The app ignores text outside the JSON objects.
 */
const GPT_OSS_RULES = `# Sending the reply
You have no tools or functions, so never call one. Your whole reply, from the first line to the last, is one plain text reply.
Begin with a line holding only the word LESSON. Then write the JSON objects described above, one per line.
Every rule above still applies. For anything that is not school learning in an approved subject, the only object after that word is {"offTopic":true}, not a decline in your own words.`;

/**
 * Groq chat completions over its OpenAI compatible interface. One request per
 * call, no retries of its own, and the connection is closed as soon as nobody
 * is listening.
 * https://console.groq.com/docs/api-reference
 * https://console.groq.com/docs/reasoning
 */
export class GroqProvider implements AIProvider {
  readonly id = 'groq' as const;

  readonly replyRules?: string;

  allowance?: Allowance;

  constructor(readonly model: string, private readonly options: Options) {
    if (model.startsWith('openai/gpt-oss')) this.replyRules = GPT_OSS_RULES;
  }

  private url(path: string) { return `${this.options.baseURL.replace(/\/$/, '')}${path}`; }

  async *stream({ system, prompt, maxTokens, signal, effort }: AIRequest): AsyncIterable<AIChunk> {
    // Closes the connection if the reader stops before the end, not only when the child interrupts.
    const done = new AbortController();
    try {
      let response: Response;
      try {
        response = await fetch(this.url('/chat/completions'), {
          method: 'POST',
          signal: AbortSignal.any([signal, done.signal]),
          headers: { 'content-type': 'application/json', authorization: `Bearer ${this.options.apiKey}` },
          body: JSON.stringify({
            model: this.model,
            stream: true,
            max_completion_tokens: Math.min(maxTokens, this.options.maxCompletionTokens),
            temperature: TEMPERATURE,
            ...(this.options.serviceTier ? { service_tier: this.options.serviceTier } : {}),
            // Only these models take the settings. Their private reasoning is not wanted back.
            // "There are no tools" must be said: otherwise Groq often takes a reply written as
            // JSON lines for a tool call and returns nothing (seen live, 1 December 2026).
            ...(this.model.startsWith('openai/gpt-oss') ? { reasoning_effort: effort ?? this.options.reasoningEffort, include_reasoning: false, tool_choice: 'none' } : {}),
            messages: [{ role: 'system', content: system }, { role: 'user', content: prompt }],
          }),
        });
      } catch (error) {
        if (signal.aborted) throw error;
        throw new AIError('unavailable', 'Groq could not be reached.');
      }
      this.allowance = readAllowance(response.headers) ?? this.allowance;
      if (!response.ok) throw await this.failure(response);
      if (!response.body) throw new AIError('unavailable', 'Groq sent no answer.');

      const decoder = new TextDecoder();
      let pending = '';
      let finished = false;
      try {
        for await (const bytes of response.body as unknown as AsyncIterable<Uint8Array>) {
          pending += decoder.decode(bytes, { stream: true });
          const lines = pending.split('\n');
          pending = lines.pop() ?? '';
          for (const line of lines) {
            if (!line.startsWith('data:')) continue;
            const data = line.slice(5).trim();
            if (data === '[DONE]') continue;
            let chunk: Chunk;
            try { chunk = JSON.parse(data) as Chunk; } catch { continue; }
            if (chunk.error || chunk.x_groq?.error) throw new AIError('unavailable', 'Groq stopped the answer early.');
            const choice = chunk.choices?.[0];
            if (choice?.delta?.refusal) throw new AIError('refusal', 'The model declined to answer.');
            if (choice?.delta?.content) yield { type: 'text', text: choice.delta.content };
            if (choice?.finish_reason) finished = true;
            const usage = chunk.usage ?? chunk.x_groq?.usage;
            if (usage) yield { type: 'usage', inputTokens: usage.prompt_tokens ?? 0, outputTokens: usage.completion_tokens ?? 0 };
          }
        }
      } catch (error) {
        if (signal.aborted || error instanceof AIError) throw error;
        throw new AIError('unavailable', 'The connection to Groq was lost.');
      }
      if (!finished && !signal.aborted) throw new AIError('unavailable', 'The connection to Groq ended early.');
    } finally {
      done.abort();
    }
  }

  /** Confirms the key and model from the model list. Nothing is generated. */
  async check(signal?: AbortSignal) {
    try {
      const response = await fetch(this.url('/models'), { headers: { authorization: `Bearer ${this.options.apiKey}` }, signal: signal ?? AbortSignal.timeout(15_000) });
      if (!response.ok) return { ok: false, message: (await this.failure(response)).message };
      const list = (await response.json()) as { data?: { id?: string }[] };
      return list.data?.some((m) => m.id === this.model)
        ? { ok: true, message: `The key works and ${this.model} is listed for it.` }
        : { ok: false, message: `The Groq model "${this.model}" is not listed for this key. Set GROQ_CHAT_MODEL to a listed model.` };
    } catch {
      return { ok: false, message: 'Groq could not be reached.' };
    }
  }

  /**
   * Messages are written here. Groq's own words are used only to tell a day's
   * limit from a short one, and to explain a rejected request, with the key removed.
   */
  private async failure(response: Response): Promise<AIError> {
    const body = (await response.json().catch(() => null)) as { error?: { message?: string; type?: string; code?: string } } | null;
    const detail = body?.error?.message ?? '';
    const { status } = response;
    const wait = Number(response.headers.get('retry-after'));
    const retryAfterMs = wait > 0 ? wait * 1000 : undefined;
    const label = `HTTP ${status}`;
    if (status === 429) {
      const daily = /per day|\((RPD|TPD|ASD)\)/i.test(detail) || response.headers.get('x-ratelimit-remaining-requests') === '0' || wait > 3600;
      return daily
        ? new AIError('quota_exhausted', `Groq's daily limit for this account is used up (${label}).`, { retryAfterMs })
        : new AIError('rate_limited', `Groq is limiting requests (${label}).`, { retryAfterMs });
    }
    if (status === 498) return new AIError('rate_limited', `Groq has no capacity right now (${label}).`, { retryAfterMs });
    if (status === 402) return new AIError('quota_exhausted', `Groq reports that payment or credit is needed (${label}).`);
    if (status === 401 || status === 403) return new AIError('auth', `Groq rejected the API key (${label}). Check GROQ_API_KEY in the Groq console.`);
    if (status === 404 || /decommissioned|does not exist/i.test(detail)) {
      return new AIError('model_unavailable', `The Groq model "${this.model}" is not available to this account (${label}). Set GROQ_CHAT_MODEL to a listed model.`);
    }
    if (status === 413) return new AIError('bad_request', `Groq says the request is too large for "${this.model}" on this account (${label}). Check the token limits in the Groq console, or lower GROQ_MAX_COMPLETION_TOKENS.`);
    if (status === 400 || status === 422) {
      const reason = detail.replaceAll(this.options.apiKey, '[key]').replace(/\s+/g, ' ').slice(0, 200);
      return new AIError('bad_request', `Groq did not accept the request for "${this.model}" (${label}): ${reason}`);
    }
    return new AIError('unavailable', `Groq is not reachable right now (${label}).`);
  }
}
