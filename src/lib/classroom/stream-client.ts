import { TeachEventSchema, type TeachEvent, type TeachRequestInput } from '../teaching/protocol';

/** Reads the newline delimited event stream from the server, validating each line. */
export function createTeachStream(options: { url?: string; headers?: () => Promise<Record<string, string>>; fetcher?: typeof fetch } = {}) {
  return async function* stream(request: TeachRequestInput, signal: AbortSignal): AsyncIterable<TeachEvent> {
    const fetcher = options.fetcher ?? fetch;
    const response = await fetcher(options.url ?? '/api/teach', {
      method: 'POST',
      headers: { 'content-type': 'application/json', ...(await options.headers?.()) },
      body: JSON.stringify(request),
      signal,
    });
    if (!response.ok || !response.body) {
      const tooMany = response.status === 429;
      yield {
        type: 'error',
        code: tooMany ? 'rate_limited' : response.status < 500 ? 'bad_request' : 'internal',
        message: tooMany ? 'Too many questions at once. Wait a moment.' : 'The teacher could not take that question. Please try again.',
        retryable: response.status >= 500 || tooMany,
      };
      return;
    }
    const reader = response.body.getReader();
    const decoder = new TextDecoder();
    let pending = '';
    try {
      for (;;) {
        const { value, done } = await reader.read();
        pending += done ? decoder.decode() : decoder.decode(value, { stream: true });
        const lines = pending.split('\n');
        pending = done ? '' : lines.pop() ?? '';
        for (const line of lines) {
          if (!line.trim()) continue;
          let parsed: ReturnType<typeof TeachEventSchema.safeParse>;
          try { parsed = TeachEventSchema.safeParse(JSON.parse(line)); } catch { continue; }
          if (parsed.success) yield parsed.data;
        }
        if (done) return;
      }
    } finally {
      reader.cancel().catch(() => undefined);
    }
  };
}
