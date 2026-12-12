import type { PollReply, Signal } from './protocol';

export class ApiError extends Error {
  constructor(readonly status: number, message: string) { super(message); }
}

/** Talks to the pairing service. Secrets go in the body, never in an address. */
export async function api<T>(body: Record<string, unknown>, signal?: AbortSignal): Promise<T> {
  let response: Response;
  try {
    response = await fetch('/api/phone-camera', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body), signal, cache: 'no-store' });
  } catch (error) {
    if ((error as Error).name === 'AbortError') throw error;
    throw new ApiError(0, 'No internet connection.');
  }
  const data = (await response.json().catch(() => ({}))) as T & { error?: string };
  if (!response.ok) throw new ApiError(response.status, data.error ?? 'Something went wrong.');
  return data;
}

/**
 * Resolves once the browser has listed its network addresses (or after `ms`), so that they all travel inside
 * the one offer or answer. Sent one by one they overtake each other on a server with a shared database.
 */
export function gathered(pc: RTCPeerConnection, ms = 3000): Promise<void> {
  return new Promise((resolve) => {
    const done = () => { clearTimeout(timer); pc.removeEventListener('icegatheringstatechange', check); resolve(); };
    const check = () => { if (pc.iceGatheringState === 'complete') done(); };
    const timer = setTimeout(done, ms);
    pc.addEventListener('icegatheringstatechange', check);
    check();
  });
}

export const send = (id: string, secret: string, type: Signal['type'], data = '') => api<{ ok: true }>({ op: 'send', id, secret, type, data });

/**
 * Asks for news again and again until stopped. A network blip is retried; a refusal (the session is
 * over, or the secret is wrong) ends it. `onReply` sees every answer, in order.
 */
export function listen(id: string, secret: string, onReply: (reply: PollReply) => void | Promise<void>, onLost: (reason: 'ended' | 'offline') => void, wait: () => number) {
  let stopped = false;
  let after = 0;
  let misses = 0;
  const controller = new AbortController();
  const loop = async () => {
    while (!stopped) {
      try {
        const reply = await api<PollReply>({ op: 'poll', id, secret, after }, controller.signal);
        misses = 0;
        for (const signal of reply.signals) after = Math.max(after, signal.n);
        await onReply(reply);
        if (reply.state === 'closed' || reply.state === 'expired') { stopped = true; return onLost('ended'); }
      } catch (error) {
        if (stopped) return;
        if (error instanceof ApiError && error.status >= 400 && error.status < 500 && error.status !== 429) { stopped = true; return onLost('ended'); }
        if (++misses >= 8) { stopped = true; return onLost('offline'); }
      }
      await new Promise((resolve) => setTimeout(resolve, wait()));
    }
  };
  void loop();
  return () => { stopped = true; controller.abort(); };
}
