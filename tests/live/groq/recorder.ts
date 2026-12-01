/**
 * Watches the live test's requests to Groq: timing, the usage Groq reports and
 * its limit headers. It also caps how many requests a run may make, and can
 * answer one request itself to stage a failure (marked "injected", never sent).
 * Keys, headers that identify the account, and audio are not recorded.
 */
export interface Usage {
  prompt_tokens?: number;
  completion_tokens?: number;
  prompt_tokens_details?: { cached_tokens?: number } | null;
  completion_tokens_details?: { reasoning_tokens?: number } | null;
}

export interface Call {
  path: string;
  model: string;
  injected: boolean;
  status?: number;
  /** Milliseconds from sending: until Groq answered, the first words, and the end. */
  headersMs?: number;
  firstTextMs?: number;
  totalMs?: number;
  textChunks: number;
  /** True only once the whole reply has been read. */
  complete: boolean;
  usage?: Usage;
  finish?: string;
  audioSeconds?: number;
  limits: Record<string, string>;
  error?: string;
}

export interface Injected { status: number; headers?: Record<string, string>; message: string }

const LIMIT_HEADERS = ['x-ratelimit-limit-requests', 'x-ratelimit-limit-tokens', 'x-ratelimit-remaining-requests', 'x-ratelimit-remaining-tokens', 'x-ratelimit-reset-requests', 'x-ratelimit-reset-tokens', 'retry-after'];

export function installRecorder(baseURL: string, secret: string, maxRequests: number) {
  const real = globalThis.fetch;
  const calls: Call[] = [];
  const injections: Injected[] = [];
  let sent = 0;
  let onAnswer: ((call: Call) => void) | null = null;
  const safe = (text: string) => text.replaceAll(secret, '[key]').slice(0, 300);

  globalThis.fetch = (async (input: Parameters<typeof fetch>[0], init?: RequestInit) => {
    const url = String(input instanceof Request ? input.url : input);
    if (!url.startsWith(baseURL)) return real(input, init);
    const path = new URL(url).pathname.replace(new URL(baseURL).pathname.replace(/\/$/, ''), '');
    const body = init?.body;
    const model = typeof body === 'string' ? String((JSON.parse(body) as { model?: string }).model ?? '') : body instanceof FormData ? String(body.get('model') ?? '') : '';
    const call: Call = { path, model, injected: false, textChunks: 0, complete: false, limits: {} };
    calls.push(call);

    const staged = path === '/chat/completions' ? injections.shift() : undefined;
    if (staged) {
      Object.assign(call, { injected: true, status: staged.status, complete: true, totalMs: 0 });
      return new Response(JSON.stringify({ error: { message: staged.message } }), { status: staged.status, headers: staged.headers });
    }
    if (++sent > maxRequests) throw new Error(`The live test stopped itself: more than ${maxRequests} requests.`);

    const started = Date.now();
    const since = () => Date.now() - started;
    let response: Response;
    try {
      response = await real(input, init);
    } catch (error) {
      Object.assign(call, { totalMs: since(), error: safe((error as Error).name) });
      throw error;
    }
    call.status = response.status;
    call.headersMs = since();
    for (const name of LIMIT_HEADERS) { const value = response.headers.get(name); if (value !== null) call.limits[name] = value; }
    onAnswer?.(call);

    if (!response.ok) {
      const failure = (await response.clone().json().catch(() => null)) as { error?: { message?: string; code?: string } } | null;
      Object.assign(call, { totalMs: since(), complete: true, error: safe(`${failure?.error?.code ?? ''} ${failure?.error?.message ?? ''}`.trim()) });
      return response;
    }
    if (path !== '/chat/completions' || !response.body) {
      if (path === '/audio/transcriptions') call.audioSeconds = ((await response.clone().json().catch(() => null)) as { duration?: number } | null)?.duration;
      Object.assign(call, { totalMs: since(), complete: true });
      return response;
    }

    const decoder = new TextDecoder();
    let pending = '';
    const watched = response.body.pipeThrough(new TransformStream<Uint8Array, Uint8Array>({
      transform(bytes, controller) {
        pending += decoder.decode(bytes, { stream: true });
        const lines = pending.split('\n');
        pending = lines.pop() ?? '';
        for (const line of lines) {
          const data = line.startsWith('data:') ? line.slice(5).trim() : '';
          if (!data || data === '[DONE]') continue;
          try {
            const chunk = JSON.parse(data) as { usage?: Usage; x_groq?: { usage?: Usage }; choices?: { delta?: { content?: string }; finish_reason?: string }[] };
            const choice = chunk.choices?.[0];
            if (choice?.delta?.content) { call.firstTextMs ??= since(); call.textChunks++; }
            if (choice?.finish_reason) call.finish = choice.finish_reason;
            call.usage = chunk.usage ?? chunk.x_groq?.usage ?? call.usage;
          } catch { /* a keep-alive or a partial line */ }
        }
        call.totalMs = since();
        controller.enqueue(bytes);
      },
      flush() { call.complete = true; call.totalMs = since(); },
    }));
    return new Response(watched, { status: response.status, headers: response.headers });
  }) as typeof fetch;

  return {
    calls,
    /** The next teaching request is answered here with this failure, and not sent. */
    inject: (failure: Injected) => { injections.push(failure); },
    /** Told as soon as Groq has answered a request, before the reply is read. */
    whenAnswered: (listener: ((call: Call) => void) | null) => { onAnswer = listener; },
    sent: () => sent,
    restore: () => { globalThis.fetch = real; },
  };
}

/** Groq writes waits as "7.66s", "2m59.56s" or "120ms". */
export function waitMs(value: string | undefined): number {
  if (!value) return 0;
  const units: Record<string, number> = { h: 3_600_000, m: 60_000, s: 1_000, ms: 1 };
  return [...value.matchAll(/([\d.]+)(ms|h|m|s)/g)].reduce((sum, [, n, unit]) => sum + Number(n) * units[unit], 0);
}
